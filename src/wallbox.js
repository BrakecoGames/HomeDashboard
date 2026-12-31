// De laadpaal (koppeling Tesla Wall Connector in Home Assistant): alle gegevens, grafieken en kosten. Alleen uitlezen.
// Herkend aan de vaste sleutels van die koppeling. Is er een ander merk gekoppeld, dan tellen de plekken uit de instellingen.
import { session, entities, charger, knownCar, meterOf } from './store.js';
import { cost, metered, meters, amounts, tariffs, euro, POWER } from './tariffs.js';

const KEYS = {
  power: 'sensor.total_power_w', status: 'sensor.status', session: 'sensor.session_energy_wh', total: 'sensor.energy_kwh', car: 'binary_sensor.vehicle_connected', relay: 'binary_sensor.contactor_closed',
  amps: 'sensor.vehicle_current_a', volt: 'sensor.grid_v', hz: 'sensor.grid_hz', ia: 'sensor.current_a_a', ib: 'sensor.current_b_a', ic: 'sensor.current_c_a', va: 'sensor.voltage_a_v', vb: 'sensor.voltage_b_v', vc: 'sensor.voltage_c_v',
  handle: 'sensor.handle_temp_c', board: 'sensor.pcba_temp_c', chip: 'sensor.mcu_temp_c', wifi: 'sensor.wifi_rssi',
};
const SLOT = { power: 'sensor.laadpaal', status: 'sensor.laadpaal_status', session: 'sensor.laadpaal_sessie' };
const DEMO = { car: 'on', relay: 'on', amps: 10.7, volt: 231.4, hz: 50.01, ia: 10.7, ib: 10.6, ic: 10.7, va: 231.4, vb: 230.8, vc: 232.1, handle: 19.4, board: 31.2, chip: 38.6, wifi: -61 };
const FIVE = 3e5, DAY = 864e5, GONE = ['unknown', 'unavailable', ''];

// list = antwoord van config/entity_registry/list_for_display.
export function findWallbox(list) {
  const all = {}; for (const e of list ?? []) if (e.pl === 'tesla_wall_connector' && e.tk) (all[e.di] ??= {})[`${e.ei.split('.')[0]}.${e.tk}`] = e.ei;
  const one = Object.values(all).find((x) => x[KEYS.power] || x[KEYS.total]); if (!one) return {};
  return Object.fromEntries(Object.entries(KEYS).filter(([, k]) => one[k]).map(([n, k]) => [n, one[k]]));
}
// Vóór de Wall Connector hing er een losse kWh-meter (HomeWizard) aan de laadpaal. Die geeft de grafieken hun geschiedenis van daarvoor.
// Herkend aan de naam van het apparaat. Geeft { meter van nu: meter van vroeger }.
export function findEarlier(list, devices, wall) {
  const old = (devices ?? []).filter((d) => /tesla|laadpaal|lader|charger|wall/i.test(d.name_by_user ?? d.name ?? '')).map((d) => (list ?? []).filter((e) => e.pl === 'homewizard' && e.di === d.id && e.ei.startsWith('sensor.'))).find((l) => l.some((e) => e.tk === 'total_energy_import_kwh')); if (!old) return {};
  const pair = { total: old.find((e) => e.tk === 'total_energy_import_kwh').ei, power: old.map((e) => e.ei).filter((id) => /_(vermogen|power)$/.test(id) && !/schijnbaar|reactief|apparent|reactive|productie|production/.test(id)).sort((a, b) => a.length - b.length)[0] };
  return Object.fromEntries(Object.entries(pair).filter(([k, id]) => id && wall[k] && wall[k] !== id).map(([k, id]) => [wall[k], id]));
}
const idOf = (k) => session.wallbox[k] ?? session.map[SLOT[k]] ?? (k === 'total' && session.map[SLOT.power] ? meterOf(session.map[SLOT.power]).energy : undefined);
const text = (k) => { if (!session.live) return DEMO[k] === undefined ? null : String(DEMO[k]); const s = session.raw[idOf(k)]?.state; return s == null || GONE.includes(s) ? null : s; };
const num = (k) => { const s = text(k); return s === null || !Number.isFinite(+s) ? null : +s; };
const nl = (v, n = 0) => v.toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });
const amount = (k, unit, n = 0) => { const v = num(k); return v === null ? null : `${nl(v, n)} ${unit}`; };
const kwh = (k) => { // tellers staan in kWh of Wh
  if (!session.live) return entities[k === 'total' ? 'sensor.laadpaal_energie' : SLOT.session]?.state ?? null;
  const v = num(k); return v === null ? null : v * ({ Wh: 1e-3, MWh: 1e3 }[session.raw[idOf(k)].attributes.unit_of_measurement] ?? 1);
};

// ---------------------------------------------------------------- kosten van deze laadbeurt
// De laadpaal zegt hoeveel kWh deze beurt telt, niet wanneer die begon. Daarom tellen we in de totaalteller terug tot die kWh op zijn:
// zo weten we van elk stukje of het in normaal of dal viel.
let turn = { t: 0, rows: [], key: '' }, grid = null, busy = false;
async function measure(used) {
  if (busy || !session.live || session.link !== 'ok' || !tariffs.list.length || !idOf('total') || Date.now() - turn.t < 6e4) return; busy = true;
  try {
    const id = idOf('total'), to = Date.now(); let points = [], from;
    for (const days of [1, 7]) { // meestal is een dag genoeg
      from = to - days * DAY; const got = await session.ask({ type: 'recorder/statistics_during_period', start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), statistic_ids: [id], period: '5minute', types: ['change'], units: { energy: 'kWh' } });
      let left = used; points = []; for (const x of (got?.[id] ?? []).filter((p) => p.change > 0).reverse()) { if (left <= 1e-6) break; const v = Math.min(left, x.change); points.unshift({ t: +new Date(x.start), v }); left -= v; }
      if (left < used * 0.02) break;
    }
    if (!grid || to - grid.t > 36e5) grid = { t: to, m: await meters() };
    const lines = points.length ? await amounts(grid.m, [points[0].t - 36e5, to], '5minute', POWER) : []; turn = { t: to, rows: metered(points, FIVE, lines, FIVE) };
  } catch { turn = { ...turn, t: Date.now() - 45e3 }; /* zo nog eens proberen */ } finally { busy = false; }
}
function turnCost(used) { // euro, of null als het nog niet bekend is
  if (!tariffs.list.length || !used) return null; const rows = session.live ? turn.rows : [{ part: 'normal', t: Date.now(), v: used }]; if (!rows.length) return null;
  const sum = rows.reduce((n, r) => n + r.v, 0), last = rows.at(-1); if (sum > used * 1.02 + 0.05) { turn.t = 0; return null; } // er is een nieuwe beurt begonnen
  return cost([...rows, { ...last, t: Date.now(), v: Math.max(0, used - sum) }]).total; // het laatste stukje is nog niet in de statistiek
}

// ---------------------------------------------------------------- venster
export function goneSince({ since }) { // 'Geeft niets door sinds 09:12'
  if (!since) return 'Geeft nu niets door'; const d = new Date(since), hm = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  return `Geeft niets door sinds ${d.toDateString() === new Date().toDateString() ? '' : `${d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })} `}${hm}`;
}
function headline() {
  const ev = charger(), used = kwh('session'), eur = turnCost(used); if (!ev) return 'De laadpaal geeft nu niets door.';
  if (ev.gone) return `${goneSince(ev)}. De grafieken laten zien wat eerder is gemeten.`;
  if (ev.byCar) return `Laadt met ${nl(ev.kw, 1)} kW. Gemeten door de Tesla, de laadpaal geeft niets door.`;
  return [ev.busy && ev.kw != null ? `Laadt met ${nl(ev.kw, 1)} kW` : ev.text, used ? `${nl(used, 1)} kWh deze beurt${eur == null ? '' : `, ${euro(eur)}`}` : null].filter(Boolean).join(' · ');
}
function facts() {
  const ev = charger(), used = kwh('session'), eur = turnCost(used), total = kwh('total'), wifi = num('wifi'); if (used) measure(used);
  const phase = (n) => { const v = num(`v${n}`), a = num(`i${n}`); return v === null && a === null ? null : [v !== null && `${nl(v)} V`, a !== null && `${nl(a, 1)} A`].filter(Boolean).join(' · '); }, yes = (k, on, off) => ({ on, off })[text(k)] ?? null;
  return [
    ['Laden', [['Status', ev?.text ?? null, ev?.error || ev?.gone], ['Auto aangesloten', yes('car', 'Ja', 'Nee')], ['Welke auto laadt', !ev?.busy ? null : { tesla: 'Tesla', cupra: 'Cupra' }[knownCar()] ?? 'Niet bekend'], ['Vermogen nu', ev?.kw == null ? null : `${nl(ev.kw, 1)} kW`], ['Geladen deze beurt', used === null ? null : `${nl(used, 1)} kWh`], ['Kosten deze beurt', !used ? null : !tariffs.list.length ? 'Geen prijs ingevuld' : eur == null ? null : euro(eur)], ['Geladen in totaal', total === null ? null : `${nl(total)} kWh`]]],
    ['Stroom', [['Laadstroom', amount('amps', 'A', 1)], ['Fase 1', phase('a')], ['Fase 2', phase('b')], ['Fase 3', phase('c')], ['Netspanning', amount('volt', 'V')], ['Netfrequentie', amount('hz', 'Hz', 2)]]],
    ['Laadpaal', [['Stroom naar de auto', yes('relay', 'Ingeschakeld', 'Uitgeschakeld')], ['Temperatuur stekker', amount('handle', '°C', 1)], ['Temperatuur printplaat', amount('board', '°C', 1)], ['Temperatuur processor', amount('chip', '°C', 1)], ['Wifi-signaal', wifi === null ? null : `${wifi >= -60 ? 'Goed' : wifi >= -70 ? 'Matig' : 'Zwak'} (${nl(wifi)} dBm)`]]],
  ];
}
export function wallboxCharts() {
  turn.t = 0; const id = (k) => (session.live ? idOf(k) : { power: SLOT.power, total: 'sensor.laadpaal_energie' }[k] ?? `demo.paal_${k}`), base = { head: null, hours: 24, period: 'hour' }, power = id('power'), total = id('total');
  const lines = (title, unit, rows, more) => { const r = rows.filter(([k]) => id(k)).map(([k, name, color]) => ({ id: id(k), name, color, unit })); return r.length && { ...base, title, free: true, stats: false, types: [], bars: false, rows: r, ...more }; };
  return { title: 'Laadpaal', span: '24u', about: headline, facts, cards: [
    total && { ...base, title: 'Geladen', price: true, stats: true, types: ['change'], bars: true, rows: [{ id: total, name: 'Geladen', color: '#199e70' }] },
    power && { ...base, title: 'Laadvermogen', price: !total, stats: false, types: [], bars: false, rows: [{ id: power, name: 'Laadvermogen', color: '#c98500' }] },
    lines('Stroom per fase', 'A', [['ia', 'Fase 1', '#3987e5'], ['ib', 'Fase 2', '#199e70'], ['ic', 'Fase 3', '#c98500']], { zero: true }),
    lines('Spanning per fase', 'V', [['va', 'Fase 1', '#3987e5'], ['vb', 'Fase 2', '#199e70'], ['vc', 'Fase 3', '#c98500']]),
    lines('Temperatuur', '°C', [['handle', 'Stekker', '#e66767'], ['board', 'Printplaat', '#c98500'], ['chip', 'Processor', '#9085e9']]),
  ].filter(Boolean) };
}
