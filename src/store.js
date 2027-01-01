// Alle apparaten, in dezelfde vorm als Home Assistant ({state, attributes}).
// Zonder koppeling gevuld met NEPDATA. Met koppeling (ha.js) staan hier alleen echte waarden:
// wat niet gekoppeld of onbereikbaar is, ontbreekt, en wordt nooit met nepdata aangevuld.
import { LAMPS, ROOMS, CAMERAS, PLUGS, APPLIANCES, DOORS } from './plan.js';
import { FAVORITES, known } from './favorites.js';
import { SLOTS } from './slots.js';

const listeners = new Set();
export const entities = {};
// live: gekoppeld. link: demo | bezig | ok | weg. map: plek in huis -> apparaat in HA. control: bedienen toegestaan. away: buitenshuis geopend, dan nooit bedienen.
// version loopt op als er plekken bijkomen of verdwijnen, dan bouwt het scherm zich opnieuw op.
export const session = { live: false, link: 'demo', map: {}, raw: {}, control: false, away: false, version: 0, tesla: {}, gadgets: {}, kin: {}, wallbox: {}, earlier: {}, guards: {}, bambu: null, send: null, ask: null, follow: null, base: '' };
export const hooks = { toast: () => {}, carCharging: () => null, carPlugged: () => null, printer: () => {}, printerIds: () => [] }; // carCharging: laadvermogen volgens de Tesla zelf, carPlugged: hangt hij thuis aan de lader (tesla.js)

const add = (id, state, attributes = {}) => { entities[id] = { state, attributes }; };

const on = ['light.tractor', 'light.tuinspots', 'light.vitrinekast', 'light.vakkenkast', 'light.wolk', 'light.lichtpanelen', 'light.ledstrip', 'light.zolder', 'light.wasruimte', 'light.kerstboom', 'light.kerstboom_slaapkamer2', 'light.kerstboom_zolderkamer', 'light.woonkamer', 'light.eettafel', 'light.keuken', 'light.hal', 'light.slaapkamer', 'light.overloop', 'light.badkamer', 'light.slaapkamer_2', 'light.inloopkast', 'light.zolderkamer', 'light.voordeur'];
for (const id of Object.keys(LAMPS)) add(id, on.includes(id) ? 'on' : 'off', { brightness: on.includes(id) ? 200 : 180, ...(LAMPS[id].plug && { dim: false, brightness: 255 }), ...(LAMPS[id].colors && { colorful: true, temps: true }), ...(FAVORITES[id] && { effects: known(id, FAVORITES[id].map((f) => f.name)) }) });
const climate = { woonkamer: [20.8, 47, 21], keuken: [21.2, 49], hal: [18.9, 51], slaapkamer1: [18.2, 53, 18], slaapkamer2: [18.6, 52, 18.5], badkamer: [21.4, 61, 21], zolderkamer: [19.5, 48], zolder: [18.8, 50], gameroom: [20.1, 46], kast: [22.3, 41] };
for (const [room, [t, h, set]] of Object.entries(climate)) {
  add(`sensor.${room}_temperatuur`, t);
  add(`sensor.${room}_vocht`, h);
  if (set) add(`climate.${room}`, 'heat', { temperature: set, current_temperature: t, hvac_modes: ['off', 'heat'], hvac_action: t < set ? 'heating' : 'idle', min_temp: 4, max_temp: 35 });
}
add('switch.kinderslot_slaapkamer2', 'off');
for (const [room, state] of [['woonkamer', 'off'], ['slaapkamer1', 'off'], ['zolderkamer', 'heat']]) add(`climate.airco_${room}`, state, { temperature: 20, current_temperature: climate[room][0], min_temp: 10, max_temp: 31, target_temp_step: 0.5, hvac_modes: ['off', 'heat', 'dry', 'cool', 'fan_only', 'heat_cool'], fan_modes: ['auto', '1', '2', '3', '4'], fan_mode: 'auto', swing_modes: ['auto', '1_up', '2', '3', '4', '5_down', 'swing'], swing_mode: 'auto', swing_horizontal_modes: ['auto', '1_left', '2', '3', '4', '5_right', 'split', 'swing'], swing_horizontal_mode: 'auto' });
for (const room of ['slaapkamer2', 'zolderkamer']) add(`cover.${room}`, 'open', { current_position: 100 });
add('lock.voordeur', 'locked');
for (const id of Object.keys(CAMERAS)) add(id, 'idle');
add('binary_sensor.deurbel', 'off');
add('sensor.zon', 0.42); add('sensor.water', 4.2); add('sensor.water_totaal', 612345);
add('sensor.net', 7.84);
add('sensor.laadpaal', 7.4);
add('sensor.laadpaal_status', 'charging');
add('sensor.laadpaal_sessie', 12.6); add('sensor.laadpaal_energie', 3184.2);
add('sensor.tesla_accu', 64);
add('sensor.cupra_accu', 48);
add('sensor.stekker_gamepc', 212); add('sensor.stekker_printer', 96); add('sensor.stekker_printer_energie', 58.3); add('sensor.stekker_droger', 1.4); add('sensor.stekker_ventilator', 38); add('sensor.stekker_server', 9.5); add('sensor.stekker_server_energie', 74.5); add('sensor.server_temperatuur', 25.9); add('sensor.server_vocht', 45);
add('sensor.stekker_compressor', 0); add('sensor.stekker_compressor_energie', 1.2); add('sensor.stekker_filterpomp', 124); add('sensor.stekker_filterpomp_energie', 41.8); add('sensor.stekker_warmtepomp', 860); add('sensor.stekker_warmtepomp_energie', 96.4); add('sensor.stekker_fietsladers', 142); add('sensor.stekker_fietsladers_energie', 12.6); add('switch.stekker_fietsladers', 'on');
for (const [k, w, kwh] of [['voeten', 0, 18.4], ['vloerpomp', 34, 9.7], ['slinger', 6.2, 1.9]]) if (PLUGS[`sensor.stekker_${k}`]) { add(`sensor.stekker_${k}`, w, k === 'voeten' ? { on: 62 } : {}); add(`sensor.stekker_${k}_energie`, kwh); }
add('switch.stekker_voeten', 'off');
add('sensor.stekker_gamepc_energie', 214.6); add('sensor.stekker_droger_energie', 21.3); add('sensor.stekker_ventilator_energie', 131.2);
for (const [k, w, kwh] of [['kerstboom', 23, 61.8], ['kerstboom_slaapkamer2', 4.2, 11.6], ['kerstboom_zolderkamer', 7.5, 20.3]]) if (LAMPS[`light.${k}`]) { add(`sensor.stekker_${k}`, w, { on: w }); add(`sensor.stekker_${k}_energie`, kwh); } // stekker van een kerstboom
add('sensor.buitenunit_links_temperatuur', 6.5); add('sensor.buitenunit_links_energie', 842.6); add('sensor.buitenunit_rechts_temperatuur', 6); add('sensor.buitenunit_rechts_energie', 517.3);
for (const [k, v] of Object.entries({ temperatuur: 8.4, luchtvochtigheid: 91, windsnelheid: 14, windvlaag: 27, windrichting: 'ZW', regen_vandaag: 2.4, regen_dit_jaar: 812 })) add(`sensor.weerstation_buren_${k}`, v);
add('sensor.wasmachine', 'in_use'); add('sensor.vaatwasser', 'run'); add('sensor.kookplaat', 'inactive');
add('weather.thuis', 'cloudy', { temperature: 6, wind: 14, unit: 'km/u' });

export const isOn = (id) => entities[id]?.state === 'on';
export const lampIds = () => Object.keys(LAMPS).filter((id) => entities[id]);
// Laadpaal: tekst en of er geladen wordt. Het gemeten vermogen telt zwaarder dan de status.
const PLUG = { booting: 'Start op', not_connected: 'Geen auto aangesloten', connected: 'Auto aangesloten', ready: 'Klaar om te laden', negotiating: 'Maakt contact met de auto', error: 'Storing', charging_finished: 'Klaar met laden', waiting_car: 'Wacht op de auto', charging_reduced: 'Laadt op lager vermogen', charging: 'Laadt' };
export function charger() {
  const p = entities['sensor.laadpaal'], s = entities['sensor.laadpaal_status'];
  if (!p && !s) { // de laadpaal geeft niets door: laadt de Tesla thuis, dan telt wat de auto zelf meet
    const real = session.live && (linkOf('sensor.laadpaal') ?? linkOf('sensor.laadpaal_status')); if (!real) return null;
    const own = hooks.carCharging(); if (own) return { kw: own.kw, busy: true, text: 'Laadt', error: false, byCar: true };
    return { kw: null, busy: false, text: 'Geen verbinding', error: false, gone: true, since: Date.parse(session.raw[real]?.last_changed) || null }; // blijft in beeld, zodat je de geschiedenis kunt bekijken
  }
  const busy = p ? p.state > 0.1 : ['charging', 'charging_reduced'].includes(s.state);
  let text = s ? PLUG[s.state] ?? s.state : null;
  if (busy && s?.state !== 'charging_reduced') text = 'Laadt'; else if (!busy && (!s || ['charging', 'charging_reduced', 'laadt niet'].includes(s.state))) text = 'Laadt niet';
  return { kw: p?.state ?? null, busy, text, error: s?.state === 'error' };
}
// Welke auto laadt er? Een gekoppelde sensor gaat voor. Anders zegt de Tesla zelf of hij hier aan de lader hangt; zo niet, dan is het de Cupra.
export function knownCar() {
  if (charger()?.byCar) return 'tesla'; const told = entities['sensor.laadpaal_auto']?.state ?? '';
  return /cupra|raval/i.test(told) ? 'cupra' : /tesla/i.test(told) ? 'tesla' : { true: 'tesla', false: 'cupra' }[hooks.carPlugged()] ?? null;
}
export const chargingCar = () => knownCar() ?? 'tesla'; // niet bekend: de Tesla
// Zonnepanelen: het gekoppelde apparaat, of anders het vermogen dat SolarEdge zelf aan Home Assistant geeft.
export function solarId() {
  if (session.map['sensor.zon']) return session.map['sensor.zon'];
  return Object.keys(session.raw).find((id) => /^sensor\..*solar_?edge.*((current|ac|solar|pv)_power|(?<!dc|schijnbaar|reactief)_vermogen)$/.test(id) && session.raw[id].attributes.device_class === 'power');
}
export function solarNow() {
  if (!session.live) return entities['sensor.zon']?.state ?? null;
  const e = convert('sensor.zon', session.raw[solarId()]); return e ? Math.max(0, e.state) : null;
}
// Watermeter: de gekoppelde meters, of anders de enige watermeter die Home Assistant kent.
const only = (test) => { const l = Object.keys(session.raw).filter((id) => id.startsWith('sensor.') && test(session.raw[id].attributes)); return l.length === 1 ? l[0] : undefined; };
export const waterIds = () => ({
  flow: session.map['sensor.water'] || only((a) => a.device_class === 'volume_flow_rate' && a.unit_of_measurement in FLOW),
  total: session.map['sensor.water_totaal'] || only((a) => a.device_class === 'water' && a.state_class === 'total_increasing' && a.unit_of_measurement in LITER),
});
export function waterNow() { // { flow: liter per minuut, total: liter }, of null
  const ids = waterIds(), get = (slot, id) => (session.live ? convert(slot, session.raw[id]) : entities[slot])?.state ?? null, flow = get('sensor.water', ids.flow), total = get('sensor.water_totaal', ids.total);
  return flow == null && total == null ? null : { flow: flow == null ? null : Math.max(0, flow), total };
}
export const subscribe = (fn) => { listeners.add(fn); };
export const notify = () => listeners.forEach((fn) => fn());

function change(id, state, attributes) {
  const e = entities[id];
  entities[id] = { state: state ?? e.state, attributes: { ...e.attributes, ...attributes } };
}

// ---------------------------------------------------------------- gegevens uit Home Assistant
// Weer van HA -> [beeld, tekst]
const SKY = {
  sunny: ['sunny', 'Zonnig'], 'clear-night': ['sunny', 'Helder'], partlycloudy: ['cloudy', 'Half bewolkt'], cloudy: ['cloudy', 'Bewolkt'], fog: ['foggy', 'Mist'],
  rainy: ['rainy', 'Regen'], pouring: ['rainy', 'Zware regen'], lightning: ['cloudy', 'Onweer'], 'lightning-rainy': ['rainy', 'Onweer met regen'], hail: ['rainy', 'Hagel'],
  snowy: ['snowy', 'Sneeuw'], 'snowy-rainy': ['snowy', 'Natte sneeuw'], windy: ['cloudy', 'Winderig'], 'windy-variant': ['cloudy', 'Winderig en bewolkt'], exceptional: ['cloudy', 'Bijzonder weer'],
};
const KW = { mW: 1e-6, W: 1e-3, kW: 1, MW: 1e3 };
const FLOW = { 'L/min': 1, 'L/h': 1 / 60, 'L/s': 60, 'm³/h': 1000 / 60 }; // naar liter per minuut
const LITER = { L: 1, 'm³': 1000 };
const KWH = { Wh: 1e-3, kWh: 1, MWh: 1e3 };
const COLOR_MODES = ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'];

function convert(slot, s) {
  const kind = slot.split('.')[0], gone = !s || s.state === 'unavailable' || s.state === 'unknown';
  if (kind === 'light') { // een onbereikbare lamp blijft zichtbaar, maar brandt niet
    if (gone) return { state: 'unavailable', attributes: { dim: false } };
    const a = s.attributes, modes = a.supported_color_modes ?? [], dim = modes.some((m) => m !== 'onoff');
    return { state: s.state === 'on' ? 'on' : 'off', attributes: { brightness: a.brightness ?? 255, dim, color: COLOR_MODES.includes(a.color_mode) ? a.rgb_color : undefined, white: a.rgb_color ?? undefined, colorful: modes.some((m) => COLOR_MODES.includes(m)), temps: modes.includes('color_temp'), kelvin: a.color_mode === 'color_temp' ? a.color_temp_kelvin : undefined, range: [a.min_color_temp_kelvin ?? 2000, a.max_color_temp_kelvin ?? 6500], ...(FAVORITES[slot] && { effects: known(slot, a.effect_list ?? []), effect: a.effect || undefined }) } };
  }
  if (kind === 'camera') return { state: gone ? 'unavailable' : s.state, attributes: {} };
  if (kind === 'switch') return { state: gone ? 'unavailable' : s.state, attributes: {} };
  if (gone) return undefined;
  if (slot === 'sensor.laadpaal_status') { // tekst van de laadpaal, of een aan/uit-melding
    const c = s.attributes.device_class; if (s.state !== 'on' && s.state !== 'off') return { state: s.state, attributes: {} };
    return { state: c === 'plug' ? (s.state === 'on' ? 'connected' : 'not_connected') : s.state === 'on' ? 'charging' : 'laadt niet', attributes: {} };
  }
  if (applianceAt(slot) || slot === 'sensor.laadpaal_auto') return { state: s.state, attributes: {} };
  if (kind === 'sensor') {
    const n = Number(s.state); if (s.state === '' || !Number.isFinite(n)) return undefined;
    if (slot === 'sensor.laadpaal_sessie' || slot === 'sensor.zon_totaal' || /(buitenunit|stekker).*_energie$/.test(slot)) return { state: n * (KWH[s.attributes.unit_of_measurement] ?? 1), attributes: {} };
    if (slot === 'sensor.water') return { state: n * (FLOW[s.attributes.unit_of_measurement] ?? 1), attributes: {} };
    if (slot === 'sensor.water_totaal') return { state: n * (LITER[s.attributes.unit_of_measurement] ?? 1), attributes: {} };
    if (slot.startsWith('sensor.stekker')) return { state: n * (KW[s.attributes.unit_of_measurement] ?? 1e-3) * 1000, attributes: {} }; // in watt
    return { state: slot === 'sensor.laadpaal' || slot.startsWith('sensor.zon') || slot.startsWith('sensor.net') ? n * (KW[s.attributes.unit_of_measurement] ?? 1) : n, attributes: {} };
  }
  if (kind === 'weather') {
    const a = s.attributes, [state, label] = SKY[s.state] ?? ['cloudy', s.state];
    return { state, attributes: { label, temperature: a.temperature, wind: a.wind_speed, unit: a.wind_speed_unit === 'km/h' ? 'km/u' : a.wind_speed_unit ?? '' } };
  }
  if (kind === 'cover') return { state: s.state, attributes: { ...s.attributes, current_position: s.attributes.current_position ?? (s.state === 'closed' ? 0 : 100) } };
  return { state: s.state, attributes: { ...s.attributes } };
}

// Kinderslot van een thermostaat: hoort bij hetzelfde apparaat in Home Assistant (session.guards), dus nooit een andere schakelaar.
export const guardOf = (id) => id.replace(/^climate\./, 'switch.kinderslot_');
const applianceAt = (slot) => Object.entries(APPLIANCES).find(([, a]) => a.slot === slot);
// Welk apparaat hoort bij een plek: zelf gekozen, of vanzelf gevonden als er precies één past.
const WALL = { 'sensor.laadpaal': 'power', 'sensor.laadpaal_status': 'status', 'sensor.laadpaal_sessie': 'session' }, silent = (id) => !session.raw[id] || ['unavailable', 'unknown'].includes(session.raw[id].state);
export function linkOf(slot) {
  const wall = session.map['sensor.laadpaal'] && session.wallbox[WALL[slot]]; // staat er nog een oude meter ingesteld die niets meer doorgeeft, neem dan de laadpaal zelf
  if (wall && (!session.map[slot] || (silent(session.map[slot]) && !silent(wall)))) return wall;
  if (session.map[slot]) return session.map[slot];
  if (slot.startsWith('switch.kinderslot_')) return session.guards[session.map[slot.replace('switch.kinderslot_', 'climate.')]];
  if (slot === 'sensor.tesla_accu') return session.tesla.level; // komt vanzelf mee met de koppeling van Tesla
  const own = applianceAt(slot); if (own) { const [word, { tail, mark }] = own, like = new RegExp(`^sensor\\.(\\w+_)?${word}${tail}$`), l = Object.keys(session.raw).filter((id) => like.test(id) && session.raw[id].attributes.options?.includes(mark)); return l.length === 1 ? l[0] : undefined; }
  const flip = Object.values(PLUGS).find((x) => x.toggle === slot); if (flip) return session.raw[flip.real] ? flip.real : undefined;
  const near = Object.values(PLUGS).find((x) => x.temp && [x.temp, x.damp].includes(slot)); if (near) { const l = Object.keys(session.raw).filter((id) => id.startsWith(near.auto) && session.raw[id].attributes.device_class === (slot === near.temp ? 'temperature' : 'humidity')); return l.length === 1 ? l[0] : undefined; }
  if (LAMPS[slot]?.auto) { const l = Object.keys(session.raw).filter((id) => id.startsWith('light.') && id.includes(LAMPS[slot].auto)); return l.length === 1 ? l[0] : undefined; }
  if (DOORS[slot]) { const w = DOORS[slot].auto, like = new RegExp(`[._]((${w})_deur|deur_(${w}))$`), l = w ? Object.keys(session.raw).filter((id) => id.startsWith('binary_sensor.') && like.test(id) && session.raw[id].attributes.device_class === 'door') : []; return l.length === 1 ? l[0] : undefined; }
  const p = Object.entries(PLUGS).find(([id, x]) => (x.auto && id === slot) || x.total === slot); if (!p) return undefined;
  if (!p[1].auto || (p[0] !== slot && session.map[p[0]])) { const now = p[0] !== slot && linkOf(p[0]), own = now ? meterOf(now).energy : undefined; if (own || !p[1].auto) return own; } // de teller hoort bij de gekozen stekker
  const kind = p[0] === slot ? 'power' : 'energy', hit = Object.keys(session.raw).filter((id) => id.startsWith(p[1].auto) && session.raw[id].attributes.device_class === kind && (kind === 'power' || !p[1].tail || id.endsWith(p[1].tail)));
  return hit.length === 1 ? hit[0] : undefined;
}
// Meters die in dezelfde stekker zitten: vermogen nu en de teller in kWh. session.kin: per apparaat in HA de metingen van datzelfde kastje.
export function meterOf(id) {
  const all = (cls) => (session.kin[id] ?? []).filter((x) => session.raw[x]?.attributes.device_class === cls && !/export|producti|terug|_(fase|phase)_/.test(x)), short = (l) => l.sort((a, b) => a.length - b.length)[0];
  const sums = all('energy').filter((x) => /^total/.test(session.raw[x].attributes.state_class ?? '')), day = /_(day|dag|today|vandaag)$/, month = /_(month|maand)$/;
  return { power: short(all('power')), energy: short(sums.filter((x) => !day.test(x) && !month.test(x))) ?? short(sums.filter((x) => month.test(x))) ?? short(sums) };
}
// Lamp of kerstboom aan een stekker die stroom meet. null = geen meter: dan is het gewoon een schakelaar.
export function lampMeter(slot) {
  if (!entities[slot]) return null;
  if (!session.live) { const id = `sensor.stekker_${slot.slice(6)}`; return entities[id] ? { power: id, energy: `${id}_energie` } : null; }
  const real = linkOf(slot); if (!real?.startsWith('switch.')) return null; const m = meterOf(real); return m.power || m.energy ? m : null;
}
export function wattOf(id) { // vermogen in watt, null als de stekker niets meldt
  if (!session.live) return entities[id]?.state ?? null;
  const s = session.raw[id], n = Number(s?.state); return !s || s.state === '' || !Number.isFinite(n) ? null : n * (KW[s.attributes.unit_of_measurement] ?? 1e-3) * 1000;
}
// Kerstbomen en de trapslinger: is hun stekker offline, dan zijn ze opgeruimd en verdwijnen ze uit het huis. Niet gekoppeld telt niet als offline.
export const FESTIVE = [...Object.keys(LAMPS).filter((id) => ['tree', 'string'].includes(LAMPS[id].kind)), 'sensor.stekker_slinger'].filter((id) => LAMPS[id] || PLUGS[id]);
export function unplugged(slot) {
  if (!session.live || !Object.keys(session.raw).length) return false; // nog niets ontvangen
  const id = linkOf(slot) ?? linkOf(PLUGS[slot]?.total ?? ''); return !!id && silent(id);
}
const hold = {}; // plekken die je net bedient: even niet overschrijven met tussenstanden uit HA
let shape = null, again;
export function rebuild() {
  if (!session.live) return;
  const now = Date.now(); let wait = 0;
  for (const id of Object.keys(entities)) if (id.startsWith('sensor.') || !linkOf(id)) delete entities[id];
  for (const { id } of SLOTS) {
    const real = linkOf(id); if (!real) continue;
    if (hold[id] > now && entities[id]) { wait = Math.max(wait, hold[id] - now); continue; }
    const e = convert(id, session.raw[real]) ?? (PLUGS[id]?.stay || applianceAt(id) ? { state: 'unavailable', attributes: {} } : null);
    if (e) entities[id] = e; else delete entities[id];
  }
  for (const id of Object.keys(entities).filter((x) => x.startsWith('climate.')).map(guardOf)) {
    const s = session.raw[linkOf(id)]; if (!s) continue; if (hold[id] > now && entities[id]) { wait = Math.max(wait, hold[id] - now); continue; }
    entities[id] = { state: s.state, attributes: {} };
  }
  for (const id of FESTIVE) if (unplugged(id)) { delete entities[id]; delete entities[PLUGS[id]?.total]; }
  // Geen losse meter in de kamer, of geeft die niets door? Dan de meting van de thermostaat of airco.
  for (const room of Object.keys(ROOMS)) for (const src of [`climate.${room}`, `climate.airco_${room}`]) {
    const a = entities[src]?.attributes; if (!a) continue;
    if (!entities[`sensor.${room}_temperatuur`] && Number.isFinite(a.current_temperature)) add(`sensor.${room}_temperatuur`, a.current_temperature);
    if (!entities[`sensor.${room}_vocht`] && Number.isFinite(a.current_humidity)) add(`sensor.${room}_vocht`, a.current_humidity);
  }
  if (wait) { clearTimeout(again); again = setTimeout(rebuild, wait + 20); }
  const key = `${Object.keys(entities).sort().join()} ${charger()?.byCar ? 'auto' : ''}`; if (key !== shape) { shape = key; session.version++; }
  notify();
}

// Nieuwe stand van alle HA-apparaten; alleen iets doen als een gekoppeld apparaat veranderde.
export function feed(raw) {
  const old = session.raw; session.raw = raw;
  const heads = Object.entries(APPLIANCES).flatMap(([word, a]) => { const l = linkOf(a.slot)?.split('.')[1]; return l ? [a.tail && l.endsWith(a.tail) ? l.slice(0, -a.tail.length) : l, word] : []; }), washing = heads.length ? Object.keys(raw).filter((id) => { const n = id.split('.')[1]; return heads.some((h) => n.startsWith(h)); }) : [];
  const auto = [...Object.values(session.guards), ...Object.keys(raw).filter((id) => id.startsWith('sensor.weerstation_buren_')), ...washing, ...['power', 'status', 'session', 'car'].map((k) => session.wallbox[k]), ...Object.values(session.tesla), ...Object.values(session.gadgets).flatMap((g) => Object.values(g)), ...hooks.printerIds(true), solarId(), ...Object.values(waterIds()), ...Object.entries(PLUGS).filter(([, p]) => p.auto).flatMap(([id, p]) => [linkOf(id), linkOf(p.total), p.toggle && linkOf(p.toggle), p.temp && linkOf(p.temp), p.damp && linkOf(p.damp)]), ...Object.values(PLUGS).filter((p) => !p.auto && p.total).map((p) => linkOf(p.total)), ...lampIds().map((id) => lampMeter(id)?.power), ...Object.keys(DOORS).map(linkOf), linkOf('light.trapkast')];
  if (Object.values(session.map).some((id) => raw[id] !== old[id]) || auto.some((id) => id && raw[id] !== old[id])) rebuild();
  else if (hooks.printerIds().some((id) => id && raw[id] !== old[id])) hooks.printer(); // temperaturen van de 3D-printer: alleen het venster bijwerken
}

// Adres van één stilstaand beeld van een camera. De sleutel daarin wisselt vanzelf, dus steeds opnieuw opvragen.
export const snapshot = (slot) => (entities[slot]?.state === 'unavailable' ? null : still(session.map[slot]));
export function still(id) {
  const s = session.raw[id], token = s?.attributes.access_token;
  if (!session.live || session.link !== 'ok' || !token || s.state === 'unavailable') return null;
  return `${session.base}/api/camera_proxy/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}&t=${Date.now()}`;
}

// ---------------------------------------------------------------- bedienen
function local(service, i, data) {
  if (service === 'turn_on' && data.rgb_color) change(i, 'on', { color: data.rgb_color, kelvin: undefined, effect: undefined });
  else if (service === 'turn_on' && data.color_temp_kelvin) change(i, 'on', { color: undefined, white: undefined, kelvin: data.color_temp_kelvin, effect: undefined });
  else if (service === 'turn_on') change(i, i.startsWith('climate.') ? 'cool' : 'on', data);
  else if (service === 'turn_off') change(i, 'off');
  else if (service === 'set_hvac_mode') change(i, data.hvac_mode, { hvac_action: undefined });
  else if (['set_temperature', 'set_fan_mode', 'set_swing_mode', 'set_swing_horizontal_mode', 'set_preset_mode'].includes(service)) change(i, null, data);
  else if (service === 'set_cover_position') change(i, data.position > 0 ? 'open' : 'closed', { current_position: data.position });
  else if (service === 'lock' || service === 'unlock') change(i, service === 'lock' ? 'locked' : 'unlocked');
}

const timers = {};
function remote(service, slot, data) {
  const id = linkOf(slot), e = entities[slot], domain = id.split('.')[0];
  if (e.state === 'unavailable') { hooks.toast('Dit apparaat is nu niet bereikbaar.'); return; }
  if (domain === 'switch' || !e.attributes.dim) { if (service === 'turn_on') data = {}; }
  // Het slot toont alleen wat Home Assistant zelf meldt, nooit een verwachting.
  if (domain !== 'lock') { local(service, slot, data); hold[slot] = Date.now() + (domain === 'climate' ? 5000 : 1500); } // een airco antwoordt via internet, dus trager
  if (service === 'set_cover_position' && !(e.attributes.supported_features & 4)) { service = data.position > 0 ? 'open_cover' : 'close_cover'; data = {}; }
  const key = domain === 'climate' ? `${slot} ${service}` : data.rgb_color || data.color_temp_kelvin || data.effect ? `${slot} kleur` : slot; // temperatuur en modus, en kleur of scène en helderheid, zijn losse opdrachten
  if (service === 'turn_off') { clearTimeout(timers[`${slot} kleur`]); }
  clearTimeout(timers[key]);
  // Schuiven en meerdere keren tikken: alleen de laatste stand versturen.
  timers[key] = setTimeout(async () => {
    try { await session.send(domain, service, data, id); }
    catch (err) { hold[slot] = 0; hooks.toast(`Dat lukte niet. ${session.link === 'ok' ? err?.message ?? '' : 'Er is geen verbinding met Home Assistant.'}`); }
    rebuild();
  }, Object.keys(data).length ? 250 : 0);
}

// Zelfde opzet als een Home Assistant service call.
export function call(service, id, data = {}) {
  if (session.live) {
    const stop = session.link !== 'ok' ? 'Er is geen verbinding met Home Assistant.' : session.away ? 'Buitenshuis kun je alleen kijken.' : !session.control ? 'Alleen kijken staat aan. Zet bedienen aan bij Home Assistant, rechtsboven.' : null;
    if (stop) { hooks.toast(stop); notify(); return; }
  }
  for (const i of Array.isArray(id) ? id : [id]) {
    if (!entities[i]) continue;
    const s = service === 'toggle' ? (entities[i].state === 'off' || entities[i].state === 'unavailable' ? 'turn_on' : 'turn_off') : service;
    if (session.live) remote(s, i, data); else { local(s, i, data); const w = entities[`sensor.stekker_${i.replace(/^(light\.|switch\.stekker_)/, '')}`]; if (w?.attributes.on) w.state = isOn(i) ? w.attributes.on : 0; }
  }
  notify();
}

export const SCENES = {
  thuis: { name: 'Thuis', color: '#ffc37a', lights: { 'light.kerstboom': 200, 'light.woonkamer': 200, 'light.eettafel': 200, 'light.keuken': 220, 'light.hal': 180, 'light.vitrinekast': 200, 'light.vakkenkast': 200, 'light.voordeur': 200 } },
  koken: { name: 'Koken', color: '#f4efe6', lights: { 'light.keuken': 255, 'light.eettafel': 255, 'light.woonkamer': 110 } },
  film: { name: 'Film', color: '#7d8cff', lights: { 'light.kerstboom': 200, 'light.woonkamer': 35 } },
  slapen: { name: 'Slapen', color: '#5a6a8c', lights: { 'light.slaapkamer': 50, 'light.overloop': 40, 'light.voordeur': 90 } },
  uit: { name: 'Alles uit', color: '#3a3d42', lights: {} },
};
export function applyScene(key) {
  const { lights } = SCENES[key], ids = lampIds().filter((id) => entities[id].state !== 'unavailable');
  const off = ids.filter((id) => !(id in lights) && isOn(id)), lit = ids.filter((id) => id in lights);
  if (session.live && (session.link !== 'ok' || !session.control)) return call('turn_off', []);
  if (off.length) call('turn_off', off);
  for (const id of lit) call('turn_on', id, { brightness: lights[id] });
}

// Van nepdata naar echt: eerst alles leeg, zodat er nooit nepwaarden tussen staan.
export function goLive() {
  for (const id of Object.keys(entities)) delete entities[id];
  Object.assign(session, { live: true, link: 'bezig', raw: {} }); session.version++; shape = '';
  notify();
}
