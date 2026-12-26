// Huishoudelijke apparaten (Miele-wasmachine, Siemens-vaatwasser en -kookplaat): alle gegevens die Home Assistant ervan heeft, in gewoon Nederlands, en de beurten uit de geschiedenis. Alleen uitlezen.
import { session, entities, linkOf } from './store.js';
import { APPLIANCES } from './plan.js';

const MIN = 6e4, HOUR = 36e5, DAY = 24 * HOUR;
const STATUS = { off: 'Uit', on: 'Aan', in_use: 'Draait', pause: 'Gepauzeerd', program_ended: 'Klaar', program_interrupted: 'Onderbroken', programmed: 'Ingesteld', waiting_to_start: 'Wacht op de start', rinse_hold: 'Wacht met water in de trommel', failure: 'Storing', not_connected: 'Geen verbinding', unavailable: 'Geen verbinding', idle: 'Niet actief', service: 'Onderhoud', autocleaning: 'Maakt zichzelf schoon', reserved: 'Gereserveerd' };
const PROGRAM = { no_program: 'Geen programma ingesteld', automatic_plus: 'Automatic Plus', baby_clothes: 'Babykleding', bed_linen: 'Beddengoed', clean_machine: 'Machine reinigen', cool_air: 'Koude lucht', cottonrepair: 'CottonRepair', cottons: 'Katoen', cottons_eco: 'Katoen eco', cottons_hygiene: 'Katoen hygiëne', curtains: 'Gordijnen', dark_garments: 'Donkere was', dark_jeans: 'Donkere was en jeans', delicates: 'Fijne was', denim: 'Jeans', down_duvets: 'Donzen dekbedden', down_filled_items: 'Dons', drain_spin: 'Pompen en centrifugeren', easy_care: 'Kreukherstellend', eco_40_60: 'ECO 40-60', express: 'Express', express_20: 'Express 20', first_wash: 'Eerste keer wassen', freshen_up: 'Opfrissen', game_pieces: 'Speelgoed', hand_wash: 'Handwas', minimum_iron: 'Strijkvrij', normal: 'Normaal', outdoor_garments: 'Outdoor', outerwear: 'Jassen', pillows: 'Kussens', powerfresh: 'PowerFresh', pre_ironing: 'Voorstrijken', proofing: 'Impregneren', quick_intense: 'Kort en intensief', quick_power_wash: 'QuickPowerWash', rinse: 'Spoelen', rinse_out_lint: 'Pluizen uitspoelen', separate_rinse_starch: 'Apart spoelen en stijven', shirts: 'Overhemden', silks: 'Zijde', smartmatic: 'SmartMatic', sportswear: 'Sportkleding', starch: 'Stijven', steam_care: 'SteamCare', stuffed_toys: 'Knuffels', table_linen: 'Tafellinnen', towels: 'Handdoeken', trainers: 'Sportschoenen', trainers_refresh: 'Sportschoenen opfrissen', warm_air: 'Warme lucht', whites: 'Witte was', woollens: 'Wol' };
const PHASE = { not_running: 'Niet actief', anti_crease: 'Kreukbescherming', automatic_start: 'Automatische start', cancelled: 'Geannuleerd', cleaning: 'Reinigen', cooling_down: 'Afkoelen', disinfecting: 'Desinfecteren', drain: 'Afpompen', drying: 'Drogen', finished: 'Klaar', flex_load_active: 'FlexLoad actief', freshen_up_and_moisten: 'Opfrissen en bevochtigen', hygiene: 'Hygiëne', main_wash: 'Hoofdwas', paused: 'Gepauzeerd', pre_wash: 'Voorwas', rinse: 'Spoelen', rinse_hold: 'Stop na het spoelen', soak: 'Inweken', spin: 'Centrifugeren', starch_stop: 'Stop voor het stijven', steam_smoothing: 'Gladmaken met stoom', venting: 'Ventileren' };
const TYPE = { normal_operation_mode: 'Normale werking', own_program: 'Eigen programma', automatic_program: 'Automatisch programma', maintenance_program: 'Onderhoudsprogramma' };

// Siemens (Home Connect)
const HC_STATUS = { inactive: 'Niet actief', ready: 'Klaar voor gebruik', delayedstart: 'Start later', run: 'Draait', pause: 'Gepauzeerd', actionrequired: 'Vraagt om aandacht', finished: 'Klaar', error: 'Storing', aborting: 'Wordt afgebroken', unavailable: 'Geen verbinding' };
const DISHES = { intensiv_70: 'Intensief 70 °C', intensiv_45: 'Intensief 45 °C', auto_2: 'Auto 45-65 °C', eco_50: 'Eco 50 °C', quick_45: 'Snel 45 °C', pre_rinse: 'Voorspoelen', night_wash: 'Stil 50 °C', kurz_60: 'Kort 60 °C', machine_care: 'Machineonderhoud' };
const dish = (s) => { const k = s.replace(/^dishcare_dishwasher_program_/, ''); return DISHES[k] ?? word({})(k); };
const alarm = (s) => ({ off: 'OK', present: 'Ja', confirmed: 'Ja, al gezien' })[s] ?? s;

const nl = (v, n = 0) => Number(v).toLocaleString('nl-NL', { maximumFractionDigits: n });
const word = (list) => (s) => list[s] ?? (s.charAt(0).toUpperCase() + s.slice(1)).replace(/_/g, ' ');
const pair = (on, off) => (s) => ({ on, off })[s] ?? s;
const unit = (u, n = 0) => (s, own) => `${nl(s, n)}${(own ?? u) === '%' ? '' : ' '}${own ?? u}`;
export const lasting = (ms) => { const m = Math.max(0, Math.round(ms / MIN)), h = Math.floor(m / 60); return [h && `${h} uur`, (m % 60 || !h) && `${m % 60} min`].filter(Boolean).join(' '); };
const length = (u) => (s, own) => lasting(+s * ({ s: 1000, min: MIN, h: HOUR, d: DAY }[own ?? u] ?? MIN));
export function moment(t) {
  const d = new Date(t), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY), hm = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
  return `${{ '-1': 'gisteren', 0: 'vandaag', 1: 'morgen' }[days] ?? d.toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' })} ${hm}`;
}

// Elk gegeven: [soort, einde van de naam in Home Assistant, naam in beeld, tekst van een waarde, getal, in de lijst Activiteit].
const WASH = {
  status: ['sensor', '', 'Wasmachine', word(STATUS), false, true],
  program: ['sensor', '_programma', 'Programma', word(PROGRAM), false, true], phase: ['sensor', '_programmafase', 'Programmafase', word(PHASE), false, true], type: ['sensor', '_programmatype', 'Programmatype', word(TYPE), false, true],
  temp: ['sensor', '_doeltemperatuur', 'Doeltemperatuur', unit('°C'), true, true], spin: ['sensor', '_centrifugetoerental', 'Centrifugetoerental', (s) => `${nl(s)} toeren`, true, true],
  start: ['sensor', '_starttijd', 'Starttijd', moment], end: ['sensor', '_eindtijd', 'Eindtijd', moment], left: ['sensor', '_resterende_tijd', 'Resterende tijd', length('min'), true], passed: ['sensor', '_verstreken_tijd', 'Verstreken tijd', length('min'), true], wait: ['sensor', '_start_over', 'Start over', length('h'), true],
  energy: ['sensor', '_energieverbruik', 'Energieverbruik', unit('kWh', 2), true], water: ['sensor', '_waterverbruik', 'Waterverbruik', (s, own) => `${nl(s, 1)} ${own && own !== 'L' ? own : 'liter'}`, true],
  energyPlan: ['sensor', '_voorspeld_energieverbruik', 'Voorspeld energieverbruik', unit('%'), true], waterPlan: ['sensor', '_voorspeld_waterverbruik', 'Voorspeld waterverbruik', unit('%'), true],
  dos1: ['sensor', '_niveau_twindos_1', 'Niveau TwinDos 1', unit('%'), true, true], dos2: ['sensor', '_niveau_twindos_2', 'Niveau TwinDos 2', unit('%'), true, true],
  power: ['switch', '_aan_uit', 'Aan/uit', pair('Aan', 'Uit'), false, true], door: ['binary_sensor', '_deur', 'Deur', pair('Open', 'Dicht'), false, true],
  problem: ['binary_sensor', '_probleem', 'Probleem', pair('Ja, kijk op de machine', 'OK'), false, true], notice: ['binary_sensor', '_notificatie_actief', 'Notificatie', pair('Ja, kijk op de machine', 'OK'), false, true],
  remote: ['binary_sensor', '_bediening_op_afstand', 'Bediening op afstand', pair('Aan', 'Uit'), false, true], mobile: ['binary_sensor', '_start_op_afstand', 'Start op afstand', pair('Aan', 'Uit'), false, true], grid: ['binary_sensor', '_smart_grid', 'Smart grid', pair('Aan', 'Uit'), false, true],
};
// ' ?' achter de naam: staat in Home Assistant nog uit, en komt pas in beeld als je hem daar aanzet.
const seconds = (s, own) => (+s === 0 ? 'Niet ingesteld' : +s < 60 && (own ?? 's') === 's' ? `${nl(s)} sec` : length('s')(s, own)), onOff = pair('Aan', 'Uit'), linked = ['binary_sensor', '_connectiviteit', 'Verbinding', pair('Verbonden', 'Geen verbinding'), false, true];
const note = (end, name) => ['sensor', end, name, alarm, false, true, true];
const DISH = {
  status: ['sensor', '_status', 'Status', word(HC_STATUS), false, true], program: ['select', '_actief_programma', 'Actief programma', dish, false, true], chosen: ['select', '_geselecteerd_programma', 'Gekozen programma', dish, false, true],
  progress: ['sensor', '_voortgang_programma', 'Voortgang', unit('%'), true], end: ['sensor', '_eindtijd_programma', 'Eindtijd', moment], wait: ['number', '_relatieve_starttijd', 'Uitgestelde start', seconds, true],
  zone: ['switch', '_intensieve_zone', 'Intensieve zone', onOff, false, true], dry: ['switch', '_brilliance_dry', 'Brilliance dry', onOff, false, true], speed: ['switch', '_vario_speed', 'Vario speed +', onOff, false, true],
  power: ['switch', '_aan_uit', 'Aan/uit', onOff, false, true], door: ['sensor', '_deur', 'Deur', word({ open: 'Open', closed: 'Dicht', locked: 'Vergrendeld' }), false, true], light: ['binary_sensor', '_binnenverlichting_actief', 'Binnenverlichting', onOff, false, true], remote: ['binary_sensor', '_afstandsbediening', 'Bediening op afstand', onOff, false, true], mobile: ['binary_sensor', '_start_op_afstand', 'Start op afstand', onOff, false, true], online: linked,
  salt: note('_zouttekort', 'Zout op'), saltLow: note('_zout_bijna_op', 'Zout bijna op'), rinse: note('_glansmiddeltekort', 'Glansspoelmiddel op'), rinseLow: note('_glansspoelmiddel_bijna_op', 'Glansspoelmiddel bijna op'), blocked: note('_programma_geblokkeerd_zouttekort', 'Geblokkeerd door zouttekort'), done: note('_programma_voltooid', 'Programma voltooid'), aborted: note('_programma_afgebroken', 'Programma afgebroken'),
  care: note('_herinnering_machineonderhoud', 'Machineonderhoud nodig'), careFilter: note('_herinnering_machineonderhoud_en_filterreiniging', 'Onderhoud en filter reinigen'), careLow: note('_herinnering_machineonderhoud_en_reiniging_onderhoudsarm_filter', 'Onderhoud en onderhoudsarm filter'), filter: note('_herinnering_reiniging_slim_filter', 'Slim filter reinigen'),
};
const HOB = {
  status: ['sensor', '_status', 'Status', word({ ...HC_STATUS, run: 'In gebruik' }), false, true], power: ['switch', '_aan_uit', 'Aan/uit', onOff, false, true], alarm: ['number', '_wekker', 'Wekker', seconds, true, true], lock: ['switch', '_kinderslot', 'Kinderslot', onOff, false, true],
  remote: ['binary_sensor', '_afstandsbediening', 'Bediening op afstand', onOff, false, true], local: ['binary_sensor', '_lokale_bediening', 'Bediening op de kookplaat', word({ on: 'Nu bezig', off: 'Nee' }), false, true], online: linked,
  rang: note('_wekker_afgelopen', 'Wekker afgelopen'), heated: note('_voorverwarming_voltooid', 'Voorverwarmen klaar'), favShort: note('_favoriet_kort_indrukken', 'Favoriet kort ingedrukt'), favLong: note('_favoriet_lang_indrukken', 'Favoriet lang ingedrukt'),
};
const WASH_GROUPS = [['Programma', ['program', 'phase', 'type', 'temp', 'spin']], ['Tijd', ['start', 'end', 'left', 'passed', 'wait']], ['Verbruik en wasmiddel', ['energy', 'water', 'energyPlan', 'waterPlan', 'dos1', 'dos2']], ['Machine', ['power', 'door', 'problem', 'notice', 'remote', 'mobile', 'grid']]];
// off = deze stand is gewoon 'uit' als de aan/uit-schakelaar uit staat.
const KINDS = {
  wasmachine: { F: WASH, groups: WASH_GROUPS, runs: ['Wasbeurten', 'wasbeurt', 'wasbeurten'], tail: '', bad: 'failure', none: 'no_program', hint: 'Een streepje betekent dat de Miele dit nu niet doorgeeft. Veel waarden komen pas als er een programma draait.' },
  vaatwasser: { F: DISH, groups: [['Programma', ['status', 'program', 'chosen', 'progress', 'end', 'wait']], ['Extra opties', ['zone', 'dry', 'speed']], ['Machine', ['power', 'door', 'light', 'remote', 'mobile', 'online']], ['Zout, glans en onderhoud', ['salt', 'saltLow', 'rinse', 'rinseLow', 'blocked', 'done', 'aborted', 'care', 'careFilter', 'careLow', 'filter']]], runs: ['Vaatwasbeurten', 'vaatwasbeurt', 'vaatwasbeurten'], bad: 'error', off: ['ready', 'inactive'], hint: 'Een streepje betekent dat de vaatwasser dit nu niet doorgeeft. Programma, voortgang en eindtijd komen pas als hij draait.' },
  kookplaat: { F: HOB, groups: [['Kookplaat', ['status', 'power', 'alarm', 'lock', 'remote', 'local', 'online']], ['Meldingen', ['rang', 'heated', 'favShort', 'favLong']]], runs: ['Keren gekookt', 'keer gekookt', 'keer gekookt'], busy: 'In gebruik', bad: 'error', off: ['ready', 'inactive'], hint: 'Een streepje betekent dat de kookplaat dit nu niet doorgeeft.' },
};
export const kindOf = (app) => KINDS[app];
export const nameOf = (app, key) => (key === 'status' ? APPLIANCES[app].name : KINDS[app].F[key][2]);
export const labelOf = (app, key) => KINDS[app].F[key][2];
const known = (app, key, s) => s != null && !['unknown', 'unavailable', ''].includes(s) && (!KINDS[app].F[key][4] || Number.isFinite(+s));
export const textOf = (app, key, s, own) => (known(app, key, s) ? KINDS[app].F[key][3](s, own) : null);

// Naam in Home Assistant. Standaard uitgeschakelde gegevens missen daar soms het voorvoegsel van de kamer.
function idOf(app, key) {
  const [kind, end] = KINDS[app].F[key]; if (!session.live) return `demo.${app}_${key}`;
  const link = linkOf(APPLIANCES[app].slot); if (!link) return null; const tail = APPLIANCES[app].tail, full = link.split('.')[1], base = tail && full.endsWith(tail) ? full.slice(0, -tail.length) : full;
  const id = `${kind}.${base}${end}`, bare = `${kind}.${app}${end}`; return key === 'status' ? link : !session.raw[id] && session.raw[bare] ? bare : id;
}
const DEMO = {
  wasmachine: { program: 'eco_40_60', phase: 'main_wash', type: 'normal_operation_mode', temp: '40', spin: '1400', left: '48', passed: '71', energy: '0.52', water: '31', energyPlan: '40', waterPlan: '30', dos1: '68', dos2: '41', power: 'on', door: 'off', problem: 'off', notice: 'off', remote: 'on', mobile: 'on', grid: 'off' },
  vaatwasser: { program: 'eco_50', chosen: 'eco_50', progress: '62', wait: '0', zone: 'off', dry: 'on', speed: 'off', power: 'on', door: 'closed', light: 'off', remote: 'on', mobile: 'on', online: 'on', saltLow: 'off', rinseLow: 'present' },
  kookplaat: { power: 'off', alarm: '0', lock: 'off', remote: 'on', local: 'off', online: 'on' },
};
const LEFT = { wasmachine: 48, vaatwasser: 74 };
const raw = (app, key) => {
  if (!KINDS[app].F[key]) return undefined; // dit soort apparaat kent het niet
  if (session.live) return session.raw[idOf(app, key)];
  const s = key === 'status' ? entities[APPLIANCES[app].slot].state : key === 'start' ? new Date(Date.now() - 71 * MIN).toISOString() : key === 'end' ? new Date(Date.now() + LEFT[app] * MIN).toISOString() : DEMO[app][key];
  return s == null && KINDS[app].F[key][6] ? undefined : { attributes: {}, state: s };
};
export const has = (app) => !!entities[APPLIANCES[app].slot];
export const exists = (app, key) => !KINDS[app].F[key][6] || !!raw(app, key); // uitgeschakeld in Home Assistant = niet tonen
export const value = (app, key) => { const s = raw(app, key); return s ? textOf(app, key, s.state, s.attributes.unit_of_measurement) : null; };
export const RUNS = new Set(['in_use', 'pause', 'rinse_hold', 'program_interrupted', 'autocleaning', 'run', 'actionrequired', 'aborting']); // er is een beurt bezig
export function now(app) { // { state, text, running, left, part } voor het label en bovenin het venster
  const K = KINDS[app], state = entities[APPLIANCES[app].slot]?.state ?? 'unavailable', running = RUNS.has(state), num = (k) => { const s = K.F[k] && raw(app, k), u = s?.attributes.unit_of_measurement; return s && known(app, k, s.state) ? +s.state * (u === 'h' ? 60 : u === 's' ? 1 / 60 : 1) : null; };
  const ends = running && K.F.end ? Date.parse(raw(app, 'end')?.state) : NaN, left = !running ? null : num('left') ?? (ends > Date.now() ? Math.round((ends - Date.now()) / MIN) : null), passed = running ? num('passed') : null, done = running ? num('progress') : null;
  const off = K.off?.includes(state) && raw(app, 'power')?.state === 'off';
  return { state, running, left, text: off ? 'Uit' : textOf(app, 'status', state) ?? 'Geen verbinding', alarm: state === K.bad || raw(app, 'problem')?.state === 'on', part: done != null ? done / 100 : left != null && passed != null && left + passed > 0 ? passed / (left + passed) : null };
}
export const short = (app) => { const n = now(app); return n.left ? `${n.text} · nog ${lasting(n.left * MIN)}` : n.text; };

// ---------------------------------------------------------------- geschiedenis
// { from, to, rows: { gegeven: [{ t, s }] } }. s null = niet bekend op dat moment.
export async function past(app, hours) {
  const { F } = KINDS[app];
  const to = Date.now(), from = to - hours * HOUR, keys = Object.keys(F).filter((k) => F[k][5] || k === 'energy' || k === 'water').filter((k) => exists(app, k));
  if (!session.live) return { from, to, rows: (app === 'wasmachine' ? demoPast : demoKitchen)(from, to, app), fake: true };
  const ids = Object.fromEntries(keys.map((k) => [k, idOf(app, k)]).filter(([, id]) => id && session.raw[id]));
  const got = await session.ask({ type: 'history/history_during_period', start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), entity_ids: Object.values(ids), minimal_response: true, no_attributes: true, significant_changes_only: false });
  return { from, to, rows: Object.fromEntries(Object.entries(ids).map(([k, id]) => [k, (got?.[id] ?? []).map((x) => ({ t: Math.max(from, (x.lc ?? x.lu) * 1000), s: known(app, k, x.s) ? x.s : null }))])) };
}
// Stukken met dezelfde stand, voor de balk.
export function stretches({ rows, to }) {
  const out = []; for (const r of rows.status ?? []) { const last = out.at(-1); if (last && last.s === r.s) continue; if (last) last.to = r.t; out.push({ s: r.s, from: r.t, to }); } return out;
}
// Beurten. Een korte onderbreking van de verbinding maakt van één beurt geen twee.
export function turns(app, { rows, from, to }) {
  const list = []; let open = null;
  for (const r of rows.status ?? []) {
    if (r.s == null) continue;
    if (RUNS.has(r.s)) open ??= { from: r.t, cut: r.t <= from + 1000 }; else if (open) { list.push({ ...open, to: r.t }); open = null; }
  }
  if (open) list.push({ ...open, to, busy: true });
  return list.map((w, i) => {
    const until = Math.min(w.to + 10 * MIN, list[i + 1]?.from ?? Infinity), during = (k) => { const l = rows[k] ?? [], first = l.findLast((r) => r.t <= w.from); return [first, ...l.filter((r) => r.t > w.from && r.t <= until)].filter((r) => r?.s != null).map((r) => r.s); };
    const most = (k) => { const l = (rows[k] ?? []).filter((r) => r.t >= w.from && r.t <= until && r.s != null).map((r) => +r.s); return l.length ? Math.max(...l) : null; }, last = (k) => during(k).at(-1) ?? null;
    return { ...w, program: during('program').filter((s) => s !== KINDS[app].none).at(-1) ?? last('chosen'), temp: last('temp'), spin: most('spin') || null, energy: most('energy'), water: most('water') };
  }).reverse();
}
export function activity(app, { rows }) {
  const { F } = KINDS[app]; // alle veranderingen, nieuwste eerst
  const list = []; for (const [k, l] of Object.entries(rows)) if (F[k][5]) { let was = null; for (const r of l) { if (r.s == null || r.s === was) continue; if (was != null) list.push({ t: r.t, key: k, s: r.s }); was = r.s; } } return list.sort((a, b) => b.t - a.t);
}
function demoPast(from, to) {
  const rows = { status: [{ t: from, s: 'off' }], door: [{ t: from, s: 'on' }], program: [{ t: from, s: 'no_program' }], phase: [{ t: from, s: 'not_running' }], energy: [], water: [], temp: [], spin: [] }, put = (k, t, s) => { if (t >= from && t <= to) rows[k].push({ t, s: s == null ? null : String(s) }); };
  const KIND = [['eco_40_60', 40, 1400, 0.62, 48, 119], ['cottons', 60, 1600, 1.04, 55, 134], ['express_20', 30, 1200, 0.27, 34, 20], ['delicates', 30, 600, 0.34, 58, 61]], start = to - 71 * MIN;
  for (let i = Math.min(150, Math.ceil((to - from) / (1.6 * DAY))); i >= 0; i--) {
    const [p, temp, spin, kwh, l, mins] = KIND[i % 4], t = start - i * 1.6 * DAY, end = t + mins * MIN;
    put('door', t - 6 * MIN, 'off'); put('status', t - 4 * MIN, 'on'); put('program', t - 3 * MIN, p); put('temp', t - 3 * MIN, temp); put('spin', t - 3 * MIN, spin); put('status', t, 'in_use'); put('phase', t, 'main_wash'); put('energy', t + mins * MIN * 0.5, (kwh * 0.84).toFixed(2)); put('water', t + mins * MIN * 0.5, Math.round(l * 0.65));
    put('phase', t + mins * MIN * 0.7, 'rinse'); put('phase', end - 9 * MIN, 'spin'); put('energy', end - MIN, kwh); put('water', end - MIN, l); put('status', end, 'program_ended'); put('phase', end, 'finished'); put('door', end + 14 * MIN, 'on'); put('status', end + 15 * MIN, 'off'); put('program', end + 15 * MIN, 'no_program'); put('phase', end + 15 * MIN, 'not_running');
  }
  return rows;
}
// Grafieken in het gewone grafiekvenster: die gaan jaren terug, want de tellers bewaart Home Assistant altijd.
function demoKitchen(from, to, app) { // vaatwasser elke avond, kookplaat rond etenstijd
  const rows = { status: [{ t: from, s: 'inactive' }] }, hob = app === 'kookplaat'; if (!hob) Object.assign(rows, { program: [], door: [{ t: from, s: 'open' }] });
  const put = (k, t, s) => { if (t >= from && t <= to) rows[k].push({ t, s }); };
  for (let i = Math.min(200, Math.ceil((to - from) / DAY)); i >= 0; i--) {
    const d = new Date(to); d.setDate(d.getDate() - i); d.setHours(hob ? 17 : 20, (i * 17) % 50, 0, 0); let t = +d; const end = t + (hob ? 25 + (i * 7) % 20 : i % 3 ? 235 : 89) * MIN;
    if (hob) { put('status', t, 'run'); put('status', end, 'inactive'); } else if (i) { put('door', t - 2 * MIN, 'closed'); put('program', t, i % 3 ? 'eco_50' : 'kurz_60'); put('status', t, 'run'); put('status', end, 'finished'); put('door', end + 40 * MIN, 'open'); put('status', end + 41 * MIN, 'inactive'); }
    else { t = to - 121 * MIN; put('door', t - 2 * MIN, 'closed'); put('program', t, 'eco_50'); put('status', t, 'run'); }
  }
  for (const l of Object.values(rows)) l.sort((a, b) => a.t - b.t); return rows;
}
export function charts(app) {
  if (app !== 'wasmachine') return null; // de Siemens-apparaten hebben geen tellers
  const has = (k) => !session.live || session.raw[idOf(app, k)], sum = (k, title, color, last) => has(k) && { head: null, title, total: last, stats: true, hours: 24, period: 'hour', types: ['change'], bars: true, rows: [{ id: idOf(app, k), name: title, color }] };
  const lines = (title, u, rows) => rows.length && { head: null, title, free: true, stats: false, hours: 24, period: 'hour', types: [], bars: false, rows: rows.map(([k, name, color]) => ({ id: idOf(app, k), name, color, unit: u })) };
  return { title: 'Wasmachine', span: 'week', cards: [sum('energy', 'Stroomverbruik', '#c98500', 'Laatste was'), sum('water', 'Waterverbruik', '#3987e5'), lines('Doeltemperatuur', '°C', [['temp', 'Doeltemperatuur', '#e66767']].filter(([k]) => has(k))), lines('Wasmiddel in TwinDos', '%', [['dos1', 'TwinDos 1', '#199e70'], ['dos2', 'TwinDos 2', '#9085e9']].filter(([k]) => has(k)))].filter(Boolean) };
}
