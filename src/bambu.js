// De 3D-printer van Bambu Lab (zolder): printopdracht, temperaturen, camera en het filament in de AMS. Alleen uitlezen.
// De app herkent alles aan de vaste sleutels van de koppeling bambu_lab, dus kiezen hoeft niet.
import { session, entities, linkOf, notify } from './store.js';
import { lastKnown, stamp, brisk } from './lastknown.js';
import { meters, amounts, used as split, cost, euro, POWER } from './tariffs.js';

export const PLUG = 'sensor.stekker_printer', TOTAL = 'sensor.stekker_printer_energie';
const KEYS = { status: 'print_status', stage: 'stage', progress: 'print_progress', left: 'remaining_time', start: 'start_time', end: 'end_time', name: 'subtask_name', fault: 'print_error', hms: 'hms_errors', // deze staan ook op het hoofdscherm
  layer: 'current_layer', layers: 'total_layers', nozzle: 'nozzle_temp', nozzleGoal: 'target_nozzle_temp', bed: 'bed_temp', bedGoal: 'target_bed_temp', tray: 'active_tray', speed: 'speed_profile', weight: 'print_weight', length: 'print_length', hours: 'total_usage_hours', camera: 'camera' };
const MAIN = ['status', 'stage', 'progress', 'left', 'start', 'end', 'name', 'fault', 'hms'];
const STATUS = { running: 'Bezig', finish: 'Klaar', idle: 'Inactief', pause: 'Gepauzeerd', failed: 'Mislukt', prepare: 'Voorbereiden', slicing: 'Bestand voorbereiden', init: 'Start op', offline: 'Uit of offline' };
const STAGE = { printing: 'Aan het printen', auto_bed_leveling: 'Printbed waterpas stellen', bed_level_phase_1: 'Printbed waterpas stellen', bed_level_phase_2: 'Printbed waterpas stellen', heatbed_preheating: 'Printbed opwarmen', waiting_for_heatbed_temperature: 'Printbed opwarmen', heating_hotend: 'Nozzle opwarmen', changing_filament: 'Filament wisselen', filament_loading: 'Filament laden', filament_unloading: 'Filament terughalen', cleaning_nozzle_tip: 'Nozzle schoonmaken', homing_toolhead: 'Printkop naar beginpunt', inspecting_first_layer: 'Eerste laag controleren', scanning_bed_surface: 'Printbed scannen', calibrating_extrusion: 'Kalibreren', calibrating_extrusion_flow: 'Kalibreren', sweeping_xy_mech_mode: 'Kalibreren', calibrating_motor_noise: 'Kalibreren', paused_filament_runout: 'Filament is op', paused_nozzle_clog: 'Nozzle verstopt', paused_user: 'Gepauzeerd', paused_front_cover_falling: 'Voorkapje van de printkop is los' };
const SPEED = { silent: 'Stil', standard: 'Standaard', sport: 'Sport', ludicrous: 'Zeer snel' }, MINUTES = { d: 1440, h: 60, min: 1, s: 1 / 60 };
const nl = (v, n = 0) => Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });

// list = antwoord van config/entity_registry/list_for_display, devices = lijst van apparaten (voor de naam van elke AMS).
export function findBambu(list, devices = []) {
  const own = (list ?? []).filter((e) => e.pl === 'bambu_lab' && /^(sensor|binary_sensor|camera)\./.test(e.ei)), printer = own.find((e) => e.tk === KEYS.status)?.di; if (!printer) return null;
  const get = (di, tk, kind) => own.find((e) => e.di === di && e.tk === tk && (!kind || e.ei.startsWith(`${kind}.`)))?.ei, ids = {};
  for (const [k, tk] of Object.entries(KEYS)) { const id = get(printer, tk, k === 'camera' ? 'camera' : ''); if (id) ids[k] = id; }
  const by = Object.fromEntries((devices ?? []).map((d) => [d.id, d])), boxes = [...new Set(own.filter((e) => e.tk === 'tray').map((e) => e.di))].filter((di) => !by[di]?.via_device_id || by[di].via_device_id === printer);
  const ams = boxes.map((di) => ({ name: by[di]?.model || 'AMS', temp: get(di, 'ams_temp'), humidity: get(di, 'humidity'), trays: own.filter((e) => e.di === di && e.tk === 'tray').map((e) => e.ei).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) }));
  return { ids, ams: ams.sort((a, b) => a.trays[0].localeCompare(b.trays[0], 'en', { numeric: true })) };
}
// main: wat op het hoofdscherm staat. Temperaturen veranderen elke seconde en verversen daarom alleen het venster.
export const bambuIds = (main) => { const b = session.bambu; return !b ? [] : main ? MAIN.map((k) => b.ids[k]) : [...Object.values(b.ids), ...b.ams.flatMap((a) => [a.temp, a.humidity, ...a.trays])]; };

// ---------------------------------------------------------------- demo
const t0 = Date.now(), spool = (name, color, remain, active = false) => ({ state: name, attributes: { name, color, remain, remain_enabled: true, active, empty: false } }), none = { state: 'Empty', attributes: { empty: true } };
const DEMO = { status: 'running', stage: 'printing', progress: '39', left: '25', start: new Date(t0 - 16 * 6e4).toISOString(), end: new Date(t0 + 25 * 6e4).toISOString(), name: 'Skadis_Thermometer_Holder', fault: 'off', hms: 'off', layer: '24', layers: '149', nozzle: '220', nozzleGoal: '220', bed: '55', bedGoal: '55', tray: 'Bambu PLA Basic', speed: 'standard', weight: '18.4', length: '6.1', hours: '412' };
const DEMO_AMS = [{ name: 'AMS 2 Pro', temp: '24', humidity: '20', trays: [none, none, none, none] }, { name: 'AMS', temp: '28', humidity: '33', trays: [spool('Bambu PLA Sparkle', '#7D2431FF', 95), spool('Bambu PLA Basic', '#FFFFFFFF', 70, true), spool('Bambu PLA Sparkle', '#3F5443FF', 100), spool('Bambu PLA Basic', '#847D48FF', 91)] }];

// ---------------------------------------------------------------- uitlezen
const ok = (s) => (s && !['unknown', 'unavailable', ''].includes(s.state) ? s : null);
// Is de printer offline, dan tellen de laatst bekende waarden. De camera niet: daar is geen oud beeld van.
const last = () => (session.live && session.bambu ? lastKnown('bambu', session.bambu.ids.status, bambuIds(false).filter((id) => id !== session.bambu.ids.camera), ['offline']) : null);
const of = (id) => last()?.by[id] ?? session.raw[id];
const raw = (k) => (session.live ? of(session.bambu?.ids[k]) : DEMO[k] == null ? undefined : { state: DEMO[k], attributes: k === 'left' ? { unit_of_measurement: 'min' } : {} });
const text = (k) => ok(raw(k))?.state ?? null, num = (k) => { const s = text(k), n = Number(s); return s == null || !Number.isFinite(n) ? null : n; }, date = (k) => { const d = new Date(text(k) ?? NaN); return Number.isNaN(+d) ? null : d; };
export const hasBambu = () => !session.live || !!session.bambu;
export const span = (m) => { m = Math.max(0, Math.round(m)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} u${m % 60 ? ` ${m % 60} min` : ''}`; };
export const at = (d) => { const time = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('nl-NL', { weekday: 'long' })} ${time}`; };

export function job() {
  const off = last()?.t ?? null; // tijd van de laatste gegevens, alleen als de printer offline is
  const status = text('status'), stage = text('stage'), active = ['running', 'pause', 'prepare', 'slicing'].includes(status), left = num('left'), unit = raw('left')?.attributes?.unit_of_measurement, start = date('start'), end = date('end');
  const bad = !off && ['fault', 'hms'].some((k) => text(k) === 'on'), took = start && end && end > start ? (end - start) / 6e4 : null;
  return { status, active, bad, start, end, off, was: STATUS[status] ?? status, text: off ? 'Offline' : status == null || status === 'unknown' ? 'Geen verbinding' : STATUS[status] ?? status, stage: !active ? null : STAGE[stage] ?? (/^paused_/.test(stage ?? '') ? 'Gepauzeerd' : STATUS[status]),
    warn: bad || !off && ['failed', 'pause'].includes(status), progress: num('progress'), layer: num('layer'), layers: num('layers'), left: active && left != null ? left * (MINUTES[unit] ?? 1) : null, spent: active && start ? Math.max(0, ((off ?? Date.now()) - start) / 6e4) : null, took: active ? null : took, name: text('name')?.replace(/_/g, ' ') ?? null };
}
const degree = (k, goal) => { const v = num(k), g = num(goal); return v == null ? null : `${nl(v)} °C${g && Math.abs(g - v) >= 2 ? ` naar ${nl(g)}` : ''}`; };
export const tiles = () => { const j = job(), tray = text('tray'); return { nozzle: degree('nozzle', 'nozzleGoal'), bed: degree('bed', 'bedGoal'), layer: !j.active || j.layer == null ? null : `${nl(j.layer)}${j.layers ? ` van ${nl(j.layers)}` : ''}`, tray: tray === 'none' ? 'Geen' : tray }; };
const HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
export function boxes() { // elke AMS met temperatuur, vocht en vier plekken voor filament
  const get = (x) => (session.live ? ok(of(x)) : typeof x === 'object' ? x : { state: x });
  return (session.live ? session.bambu?.ams ?? [] : DEMO_AMS).map((a) => ({ name: a.name, temp: get(a.temp)?.state ?? null, humidity: get(a.humidity)?.state ?? null, trays: a.trays.map((t) => {
    const s = get(t), x = s?.attributes ?? {}; if (!s) return { gone: true }; if (x.empty) return { empty: true };
    const colors = [x.color, ...(x.cols ?? [])].filter((c, i, l) => HEX.test(c ?? '') && l.indexOf(c) === i).map((c) => c.slice(0, 7)); return { name: x.name || s.state, active: !!x.active, colors, remain: x.remain_enabled !== false && x.remain >= 0 ? Math.min(100, x.remain) : null };
  }) }));
}
export const cameraId = () => (session.live ? session.bambu?.ids.camera : null);

// ---------------------------------------------------------------- stroom
export const power = () => { const v = entities[PLUG]?.state; return Number.isFinite(v) ? v : null; };
// Verbruik van deze print: de meterstand bij het begin wordt één keer opgezocht, daarna telt de stekker zelf door.
// Per stukje tijd wordt gekeken of toen normaal of dal gold (parts). Tijdens een print elke tien minuten opnieuw, voor als het tarief wisselt.
let base = { key: '', at: 0, stand: null, used: null, parts: [] }, busy = false;
async function look(id, key, from, to) {
  busy = true; const until = to ?? new Date(), period = Date.now() - from > 9 * 864e5 ? 'hour' : '5minute', step = period === 'hour' ? 36e5 : 3e5;
  try {
    const got = (await session.ask({ type: 'recorder/statistics_during_period', start_time: from.toISOString(), end_time: until.toISOString(), statistic_ids: [id], period, types: ['change', 'state'], units: { energy: 'kWh' } }))[id] ?? [];
    const used = got.reduce((n, x) => n + Math.max(0, x.change ?? 0), 0), last = got.at(-1)?.state, grid = await meters().then((m) => amounts(m, [+from - 36e5, +until], period, POWER)).catch(() => []); // zonder de slimme meter: alles normaal tarief
    const parts = split(got.map((x) => ({ t: +new Date(x.start), v: Math.max(0, x.change ?? 0) * 36e5 / step })), { step, unit: 'kW', to: Infinity }, grid, step);
    base = { key, at: Date.now(), parts, used: got.length ? used : null, stand: !to && Number.isFinite(last) ? last - used : null };
  } catch { base = base.key === key ? { ...base, at: Date.now() } : { key, at: Date.now(), stand: null, used: null, parts: [] }; }
  busy = false; notify();
}
export function printEnergy() { // kWh, of null als het niet bekend is
  if (!session.live) return 0.07; const { active, start, end, off } = job(), id = linkOf(TOTAL), to = !active ? end : off ? new Date(off) : null; if (!id || !start || (!active && !(end > start && end <= Date.now()))) return null;
  const key = `${id} ${+start} ${+to}`; if (!busy && session.link === 'ok' && (base.key !== key || Date.now() - base.at > (base.used == null ? 6e4 : to ? Infinity : 6e5))) look(id, key, start, to);
  if (base.key !== key) return null; const now = entities[TOTAL]?.state; return base.stand != null && Number.isFinite(now) ? Math.max(0, now - base.stand) : base.used;
}
export function printCost() { // euro voor deze print, of null zonder prijs of verbruik
  const kwh = printEnergy(); if (kwh == null) return null; const parts = session.live ? base.parts : [], last = parts.at(-1), rest = kwh - parts.reduce((n, r) => n + r.v, 0);
  return cost([...parts, { part: last?.part ?? 'normal', t: last?.t ?? Date.now(), v: Math.max(0, rest) }]).total; // wat de stekker na de laatste meting telde, tegen het laatste tarief
}
export const watt = (v) => (Math.abs(v) >= 1000 ? `${nl(v / 1000, 2)} kW` : `${nl(v, v % 1 && Math.abs(v) < 10 ? 1 : 0)} W`);

// ---------------------------------------------------------------- teksten
export function brief() { // label in huis en rij in het kamerpaneel
  const j = job(), w = power(); return [j.bad ? 'Melding' : !j.off && j.status === 'running' && j.left != null ? `Nog ${span(j.left)}` : j.text, w != null && watt(w)].filter(Boolean).join(' · ');
}
export function card() { // kaart op het hoofdscherm
  const j = job(), w = power(), used = printEnergy(), run = !j.off && j.status === 'running' && j.left != null, lines = [];
  if (j.off) lines.push(`Laatste update ${brisk(j.off)}`);
  if (j.bad) lines.push('Kijk op de printer: er is een melding'); if (j.active) lines.push([j.progress != null && `${j.off ? "Print was op " : ""}${nl(j.progress)}%`, !j.off && j.end && j.status !== 'pause' && `klaar om ${at(j.end)}`].filter(Boolean).join(', ')); else if (j.took) lines.push(`Laatste print ${span(j.took)}`);
  if (w != null) lines.push(`${watt(w)} nu`); if (used != null) lines.push(`${nl(used, 2)} kWh ${j.active && !j.off ? 'deze' : 'laatste'} print`);
  return { big: run ? span(j.left) : j.text, small: run ? 'nog' : '', time: run, warn: j.warn, progress: j.active && !j.off ? Math.max(0, Math.min(100, j.progress ?? 0)) : null, lines: lines.filter(Boolean) };
}
export const since = (j) => (j.off ? `Laatste update: ${stamp(j.off)}. Stand toen: ${j.was}` : '');
export function details() {
  const j = job(), w = power(), used = printEnergy(), eur = printCost(), v = (k, name, f) => { const n = num(k); return n ? [[name, f(n)]] : []; }; // 0 betekent dat de printer het niet doorgeeft
  return [['Tijd en stroom', [j.active ? [j.off ? 'Was bezig' : 'Al bezig', j.spent == null ? null : span(j.spent)] : ['Laatste print duurde', j.took == null ? null : span(j.took)], ['Stroomverbruik nu', w == null ? null : watt(w)], [j.active ? 'Stroom voor deze print' : 'Stroom voor de laatste print', used == null ? null : `${nl(used, 2)} kWh`], [j.active ? 'Kosten van deze print' : 'Kosten van de laatste print', used == null ? null : eur == null ? 'Geen prijs ingevuld' : euro(eur)], ...v('hours', 'Geprint in totaal', (n) => `${nl(n)} uur`)]],
    ['Instellingen van de print', [['Snelheid', SPEED[text('speed')] ?? text('speed')], ...v('weight', 'Gewicht', (n) => `${nl(n, 1)} gram`), ...v('length', 'Lengte filament', (n) => `${nl(n, 1)} meter`)]]];
}
export function bambuCharts() {
  const base = { head: null, hours: 24, period: 'hour' }, real = (slot) => (session.live ? linkOf(slot) : entities[slot] && slot), now = real(PLUG), total = real(TOTAL), id = (k) => (session.live ? session.bambu?.ids[k] : `demo.bambu_${k}`);
  const lines = (title, unit, rows) => { const r = rows.filter(([x]) => x).map(([x, name, color]) => ({ id: x, name, color, unit })); return r.length && { ...base, title, free: true, stats: false, types: [], bars: false, zero: true, rows: r }; }, ams = session.live ? session.bambu?.ams ?? [] : DEMO_AMS.map((a, i) => ({ name: a.name, humidity: `demo.bambu_vocht${i}` })), TONE = ['#3987e5', '#199e70', '#c98500', '#d55181'];
  return { title: '3D-printer', span: '24u', cards: [now && { ...base, title: 'Vermogen', stats: false, types: [], bars: false, rows: [{ id: now, name: '3D-printer', color: '#c98500' }] }, total && { ...base, title: 'Stroomverbruik', price: true, stats: true, types: ['change'], bars: true, rows: [{ id: total, name: 'Stroomverbruik', color: '#c98500' }] },
    lines('Temperatuur', '°C', [[id('nozzle'), 'Nozzle', '#e66767'], [id('bed'), 'Printbed', '#c98500']]), lines('Vocht in de AMS', '%', ams.map((a, i) => [a.humidity, a.name, TONE[i % 4]]))].filter(Boolean) };
}
