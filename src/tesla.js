// De eigen Tesla, via de koppeling Tesla Fleet in Home Assistant. Alleen uitlezen: slot, ramen en verwarming bedien je hier niet.
// De app herkent de gegevens aan hun vaste sleutel in Home Assistant, dus een andere naam geven mag gewoon.
import { session, entities, hooks } from './store.js';
import { lasting } from './appliances.js';

const KEYS = {
  level: 'sensor.charge_state_battery_level', range: 'sensor.charge_state_battery_range', inside: 'sensor.climate_state_inside_temp', outside: 'sensor.climate_state_outside_temp',
  power: 'sensor.charge_state_charger_power', full: 'sensor.charge_state_minutes_to_full_charge', update: 'update.vehicle_state_software_update_status',
  charging: 'sensor.charge_state_charging_state', cable: 'binary_sensor.charge_state_conn_charge_cable', limit: 'number.charge_state_charge_limit_soc', added: 'sensor.charge_state_charge_energy_added', rate: 'sensor.charge_state_charge_rate', amps: 'sensor.charge_state_charger_actual_current',
  place: 'device_tracker.location', // alleen om te weten of hij thuis laadt; komt nergens in beeld
  online: 'binary_sensor.state', lock: 'lock.vehicle_state_locked', sentry: 'switch.vehicle_state_sentry_mode',
  df: 'binary_sensor.vehicle_state_df', dr: 'binary_sensor.vehicle_state_dr', pf: 'binary_sensor.vehicle_state_pf', pr: 'binary_sensor.vehicle_state_pr', ft: 'cover.vehicle_state_ft', rt: 'cover.vehicle_state_rt',
  wdf: 'binary_sensor.vehicle_state_fd_window', wdr: 'binary_sensor.vehicle_state_rd_window', wpf: 'binary_sensor.vehicle_state_fp_window', wpr: 'binary_sensor.vehicle_state_rp_window',
};
const DOORS = { df: 'bestuurdersdeur', pf: 'passagiersdeur', dr: 'deur linksachter', pr: 'deur rechtsachter', ft: 'frunk', rt: 'kofferbak' }, WINDOWS = { wdf: 'linksvoor', wpf: 'rechtsvoor', wdr: 'linksachter', wpr: 'rechtsachter' };
const CHARGING = { starting: 'Laden start', charging: 'Laadt', stopped: 'Laden gestopt', complete: 'Klaar met laden', disconnected: 'Niet aan de lader', no_power: 'Lader geeft geen stroom', calibrating: 'Kalibreert' };

// list = antwoord van config/entity_registry/list_for_display. Geeft per gegeven de naam in Home Assistant.
export function findTesla(list) {
  const cars = {}; for (const e of list ?? []) if (e.pl === 'tesla_fleet' && e.tk) (cars[e.di] ??= {})[`${e.ei.split('.')[0]}.${e.tk}`] = e.ei;
  const car = Object.values(cars).find((c) => c[KEYS.level]); if (!car) return {};
  return Object.fromEntries(Object.entries(KEYS).filter(([, k]) => car[k]).map(([n, k]) => [n, car[k]]));
}

const DEMO_FULL = new Date(Date.now() + 190 * 6e4).toISOString();
const DEMO = { range: ['252', 'km'], inside: ['13.5', '°C'], outside: ['6.5', '°C'], power: ['7', 'kW'], full: [DEMO_FULL], update: ['on'], charging: ['charging'], cable: ['on'], place: ['home'], limit: ['80', '%'], added: ['12.6', 'kWh'], rate: ['39', 'km/h'], amps: ['11', 'A'], online: ['on'], lock: ['locked'], sentry: ['off'], df: ['off'], dr: ['off'], pf: ['off'], pr: ['off'], ft: ['closed'], rt: ['closed'], wdf: ['off'], wdr: ['off'], wpf: ['off'], wpr: ['off'] };
const raw = (k) => {
  if (session.live) return session.raw[session.tesla[k]];
  const [state, unit] = k === 'level' ? [String(entities['sensor.tesla_accu'].state), '%'] : DEMO[k]; return { state, attributes: { unit_of_measurement: unit, ...(k === 'update' && { latest_version: '2026.44.3' }) } };
};
const text = (k) => { const s = raw(k)?.state; return s == null || ['unknown', 'unavailable', ''].includes(s) ? null : s; };
const num = (k) => { const s = text(k); return s === null || !Number.isFinite(+s) ? null : +s; };
const nl = (v, n = 0) => v.toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });
const unit = (k) => (raw(k)?.attributes.unit_of_measurement ?? '').replace('km/h', 'km/u');
const amount = (k, n = 0) => { const v = num(k); return v === null ? null : `${nl(v, n)}${/^[%°]/.test(unit(k)) ? '' : ' '}${unit(k)}`; };
const clock = (t) => { const d = new Date(t), hm = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? hm : `${d.toLocaleDateString('nl-NL', { weekday: 'short' })} ${hm}`; };

export const hasTesla = () => (session.live ? !!session.tesla.level : !!entities['sensor.tesla_accu']);
export function tesla() {
  const state = text('charging'), watt = unit('power') === 'W' ? 1e-3 : 1, kw = num('power') === null ? null : num('power') * watt, busy = state ? state === 'charging' : kw > 0;
  const ends = busy ? Date.parse(text('full')) : NaN, full = ends > Date.now() ? ends : null, u = raw('update'), v = u?.attributes ?? {};
  return {
    level: num('level'), range: amount('range'), inside: amount('inside', 1), outside: amount('outside', 1), kw, busy, full, state: state && (CHARGING[state] ?? state),
    asleep: text('online') === 'off', update: text('update') === null ? null : v.in_progress ? 'busy' : u.state === 'on' ? 'ready' : 'none', version: v.latest_version ?? null,
  };
}
// Voor als de laadpaal niets doorgeeft. Niet als de auto ergens anders staat; is dat onbekend, dan alleen bij een vermogen dat thuis kan (een snellader geeft meer).
hooks.carCharging = () => {
  if (!hasTesla()) return null; const t = tesla(), place = text('place'); if (!t.busy || t.asleep) return null;
  return (place ? place === 'home' : t.kw !== null && t.kw <= 11.5) ? { kw: t.kw } : null;
};
// Hangt de Tesla thuis aan de lader? true, false, of null als dat niet te zeggen is.
hooks.carPlugged = () => {
  if (!hasTesla()) return null; const state = text('charging'), cable = text('cable'), place = text('place');
  if ((place && place !== 'home') || state === 'disconnected' || (!state && cable === 'off')) return false;
  return state || cable === 'on' ? true : null;
};
// Korte regels voor de kaart en het label.
export function chargeLine() {
  const t = tesla(); if (!t.busy) return t.state; const kw = t.kw === null ? '' : ` ${nl(t.kw, t.kw % 1 ? 1 : 0)} kW`; return `Laadt${kw}${t.full ? `, vol om ${clock(t.full)}` : ''}`;
}
export const tempLines = () => { const t = tesla(); return [t.inside && `Binnen ${t.inside.replace('C', '').replace(' ', '')}`, t.outside && `Buiten ${t.outside.replace('C', '').replace(' ', '')}`].filter(Boolean); };
export const updateLine = () => ({ ready: 'Update beschikbaar', busy: 'Update wordt geïnstalleerd' })[tesla().update] ?? null;
export function teslaLabel() { const t = tesla(); return t.level === null ? 'Geen verbinding' : [`${nl(t.level)}%`, t.busy && t.kw !== null ? `laadt ${nl(t.kw)} kW` : t.range].filter(Boolean).join(' · '); }

const open = (names, none) => { const k = Object.keys(names).filter((n) => text(n) !== null); if (!k.length) return null; const l = k.filter((n) => ['on', 'open', 'opening'].includes(text(n))).map((n) => names[n]); return l.length ? `Open: ${l.join(', ')}` : none; };
const word = (k, list) => { const s = text(k); return s === null ? null : list[s] ?? s; };
export function details() { // [titel, [naam, tekst, valt op]]
  const t = tesla();
  return [
    ['Belangrijkste', [
      ['Batterij', t.level === null ? null : `${nl(t.level)}%`], ['Bereik', t.range], ['Binnentemperatuur', amount('inside', 1)], ['Buitentemperatuur', amount('outside', 1)],
      ['Laadvermogen', t.kw === null ? null : `${nl(t.kw, 1)} kW`], ['Tijd tot vol', t.full ? `${lasting(t.full - Date.now())} (${clock(t.full)})` : t.busy ? null : text('charging') === 'complete' ? 'Klaar met laden' : t.state ? 'Laadt niet' : null],
      ['Software', { ready: `Update beschikbaar${t.version ? `: ${t.version}` : ''}`, busy: 'Update wordt geïnstalleerd', none: 'Geen update' }[t.update] ?? null, t.update === 'ready'],
    ]],
    ['Opladen', [['Status', t.state], ['Laadkabel', word('cable', { on: 'Aangesloten', off: 'Niet aangesloten' })], ['Laadlimiet', amount('limit')], ['Geladen deze beurt', amount('added', 1)], ['Laadsnelheid', amount('rate')], ['Laadstroom', amount('amps')]]],
    ['Auto', [['Slot', word('lock', { locked: 'Op slot', unlocked: 'Van slot' }), text('lock') === 'unlocked'], ['Deuren en kleppen', open(DOORS, 'Alles dicht'), /^Open/.test(open(DOORS))], ['Ramen', open(WINDOWS, 'Alles dicht'), /^Open/.test(open(WINDOWS))], ['Sentry-modus', word('sentry', { on: 'Aan', off: 'Uit' })], ['Verbinding', word('online', { on: 'Verbonden', off: 'Slaapt of geen bereik' })]]],
  ];
}
export function teslaCharts() {
  const id = (k) => (session.live ? session.tesla[k] : `demo.tesla_${k}`), card = (title, u, rows, more) => { const r = rows.filter(([k]) => id(k)).map(([k, name, color]) => ({ id: id(k), name, color, unit: u })); return r.length && { head: null, title, free: true, stats: false, hours: 24, period: 'hour', types: [], bars: false, rows: r, ...more }; };
  return { title: 'Tesla', span: 'week', cards: [
    card('Batterij', '%', [['level', 'Batterij', '#199e70']], { zero: true }), card('Laadvermogen', 'kW', [['power', 'Laadvermogen', '#c98500']], { zero: true }),
    card('Temperatuur', '°C', [['inside', 'Binnen', '#e76624'], ['outside', 'Buiten', '#338ced']]), card('Bereik', 'km', [['range', 'Bereik', '#9085e9']], { zero: true }),
  ].filter(Boolean) };
}
