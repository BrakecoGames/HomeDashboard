// De HP-printer (slaapkamer) en de Withings-weegschaal (inloopkast). Alleen uitlezen. De app herkent de gegevens aan hun
// vaste sleutel in Home Assistant, dus kiezen hoeft niet en een andere naam geven mag gewoon.
import { session } from './store.js';
import { lastKnown, stamp } from './lastknown.js';

const STATUS = { ready: 'Klaar voor gebruik', processing: 'Drukt af', copying: 'Kopieert', scan_processing: 'Scant', in_power_save: 'Slaapstand', initializing: 'Start op', shutting_down: 'Sluit af', cancel_job: 'Opdracht wordt geannuleerd', off: 'Uit', tray_empty: 'Papier is op', close_door_or_cover: 'Klep staat open' };
const BATTERY = { high: 'Vol', medium: 'Half vol', low: 'Bijna leeg' }, WARN = ['tray_empty', 'close_door_or_cover'], LOW = 15;
const nl = (v, n = 0) => Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });
const count = (s) => nl(s), kilo = (s, u) => `${nl(s, 1)} ${u || 'kg'}`, part = (s) => `${nl(s)}%`, yes = (on, off) => (s) => ({ on, off })[s] ?? s, years = (s) => `${nl(s)} jaar`;

// Per gegeven: [sleutel in Home Assistant, naam in beeld, tekst van een waarde, voorbeeld voor de demo]. Zonder voorbeeld: staat in Home Assistant standaard uit, dus alleen tonen als het er is.
export const GADGETS = {
  printer: {
    source: 'hp_printer', main: 'status', name: 'Printer', long: 'HP-printer', brand: 'Slaapkamer', room: 'slaapkamer1', x: 0.4, d: 8.22, h: 0.75,
    F: {
      status: ['status', 'Status', (s) => STATUS[s] ?? s.replace(/_/g, ' '), 'ready'], black: ['black_level', 'Zwart', part, '62'], color: ['tri_color_level', 'Kleur', part, '48'],
      total: ['total_pages', 'Afgedrukt', count, '1284'], mono: ['monochrome_pages', 'Waarvan zwart-wit', count, '803'], tint: ['color_pages', 'Waarvan in kleur', count, '481'], scans: ['scanned_pages', 'Gescand', count, '212'], copies: ['copied_pages', 'Gekopieerd', count, '97'],
      single: ['simplex_sheets', 'Enkelzijdige vellen', count], double: ['duplex_sheets', 'Dubbelzijdige vellen', count],
      jams: ['jams', 'Papierstoringen', count, '3'], misses: ['mispicks', 'Mislukte papierinvoer', count], wifi: ['wifi', 'Wifi', yes('Verbonden', 'Geen verbinding'), 'on'], cloud: ['cloud_services', 'Clouddiensten', yes('Aan', 'Uit'), 'on'], registered: ['cloud_registered', 'Geregistreerd bij HP', yes('Ja', 'Nee'), 'on'],
    },
    groups: [['Inkt', ['black', 'color']], ["Pagina's in totaal", ['total', 'mono', 'tint', 'scans', 'copies', 'single', 'double']], ['Printer', ['jams', 'misses', 'wifi', 'cloud', 'registered']]],
    hint: 'Een streepje betekent dat de printer dit nu niet doorgeeft. Staat hij uit, dan komen de waarden terug zodra hij weer aan is.',
  },
  scale: {
    source: 'withings', main: 'weight', name: 'Weegschaal', long: 'Weegschaal', brand: 'Withings · Inloopkast', room: 'inloopkast', x: 4.98, d: 4.78, h: 0.1,
    F: {
      weight: [null, 'Gewicht', kilo, '75.0'], goal: ['weight_goal', 'Doelgewicht', kilo, '74.0'],
      fat: ['fat_ratio', 'Vetpercentage', (s) => `${nl(s, 1)}%`, '20.0'], fatMass: ['fat_mass', 'Vetmassa', kilo, '15.0'], lean: ['fat_free_mass', 'Vetvrije massa', kilo, '60.0'], muscle: ['muscle_mass', 'Spiermassa', kilo, '57.0'], bone: ['bone_mass', 'Botmassa', kilo, '3.0'], water: ['hydration', 'Vocht', kilo], belly: ['visceral_fat_index', 'Vetindex rond de organen', (s) => nl(s, 1)],
      heart: ['heart_pulse', 'Hartslag', (s) => `${nl(s)} per minuut`, '60'], wave: ['pulse_wave_velocity', 'Polsgolfsnelheid', (s) => `${nl(s, 1)} m/s`, '7.0'], vessels: ['vascular_age', 'Leeftijd van de vaten', years], metabolic: ['metabolic_age', 'Metabole leeftijd', years], rest: ['basal_metabolic_rate', 'Verbruik in rust', (s) => `${nl(s)} kcal per dag`],
      battery: ['battery', 'Batterij van de weegschaal', (s) => BATTERY[s] ?? s, 'high'],
    },
    groups: [['Lichaamssamenstelling', ['fat', 'fatMass', 'lean', 'muscle', 'bone', 'water', 'belly']], ['Hart en bloedvaten', ['heart', 'wave', 'vessels', 'metabolic', 'rest']], ['Apparaat', ['battery']]],
    hint: 'Een streepje betekent dat Withings dit nu niet doorgeeft. De waarden zijn van de laatste meting.',
  },
};

// list = antwoord van config/entity_registry/list_for_display. Geeft per apparaat { gegeven: naam in Home Assistant }.
export function findGadgets(list) {
  const out = {};
  for (const [key, g] of Object.entries(GADGETS)) {
    const own = (list ?? []).filter((e) => e.pl === g.source && /^(binary_)?sensor\./.test(e.ei)), at = {}; for (const e of own) (at[e.di] ??= []).push(e);
    const has = (l, tk) => l.find((e) => (tk ? e.tk === tk : !e.tk && e.ei.startsWith('sensor.'))), base = Object.values(at).find((l) => has(l, g.F[g.main][0])); if (!base) continue;
    const ids = {}; for (const [k, [tk]] of Object.entries(g.F)) {
      // De batterij hoort in Home Assistant bij de weegschaal, de metingen bij de persoon. Zijn er meer apparaten, dan die met Body in de naam.
      const e = has(base, tk) ?? (k === 'battery' ? own.find((x) => x.tk === tk && /body/i.test(`${x.ei} ${x.en ?? ''}`)) ?? own.find((x) => x.tk === tk) : null); if (e) ids[k] = e.ei;
    }
    out[key] = ids;
  }
  return out;
}

const idOf = (g, k) => (session.live ? session.gadgets[g]?.[k] : GADGETS[g].F[k][3] == null ? undefined : `demo.${g}_${k}`);
// Staat de printer uit, dan tellen de laatst bekende waarden. De wifi niet: die is dan echt weg.
const last = (g) => { const ids = g === 'printer' && session.live && session.gadgets[g]; return ids ? lastKnown('hp', ids.status, Object.keys(ids).filter((k) => k !== 'wifi').map((k) => ids[k]), ['off']) : null; };
const raw = (g, k) => (session.live ? last(g)?.by[idOf(g, k)] ?? session.raw[idOf(g, k)] : { state: GADGETS[g].F[k][3], attributes: {} });
const text = (g, k) => { const s = raw(g, k)?.state; return s == null || ['unknown', 'unavailable', ''].includes(s) ? null : s; };
export const hasGadget = (g) => !session.live || !!session.gadgets[g];
export const known = (g, k) => !!idOf(g, k);
export const read = (g, k) => { const s = text(g, k); return s == null ? null : GADGETS[g].F[k][2](s, raw(g, k).attributes.unit_of_measurement); };
const lowInk = () => [['black', 'zwart'], ['color', 'kleur']].filter(([k]) => { const s = text('printer', k); return s != null && +s <= LOW; }).map(([, n]) => n);

// { big, sub, warn } voor bovenin het venster.
export function head(g) {
  if (g === 'scale') { const goal = read(g, 'goal'); return { big: read(g, 'weight') ?? 'Nog geen meting', sub: goal ? `Doel ${goal}` : '', warn: false }; }
  const s = text(g, 'status'), low = lowInk(), off = last(g), ink = low.length ? `Bijna op: ${low.join(' en ')}` : '';
  if (off) return { big: 'Offline', sub: [`Laatste update: ${stamp(off.t)}`, ink].filter(Boolean).join('. '), warn: false };
  return { big: read(g, 'status') ?? 'Geen verbinding', sub: ink, warn: WARN.includes(s) || low.length > 0 };
}
// Kort, voor het label in huis en het kamerpaneel. Gewicht is privé en staat daarom alleen in het venster.
export function brief(g) {
  if (g === 'scale') return 'Bekijk metingen'; const s = text(g, 'status'), low = lowInk(); if (s == null) return 'Geen verbinding'; const inks = [['black', 'zwart'], ['color', 'kleur']].map(([k, n]) => read(g, k) && `${n} ${read(g, k)}`).filter(Boolean);
  if (last(g)) return ['Offline', ...inks].join(' · ');
  if (low.length && !WARN.includes(s)) return `${low.join(' en ')} bijna op`.replace(/^./, (c) => c.toUpperCase()); if (!['ready', 'in_power_save'].includes(s)) return read(g, 'status');
  return inks.join(' · ').replace(/^./, (c) => c.toUpperCase()) || read(g, 'status');
}
export function gadgetCharts(g) {
  const base = { head: null, hours: 24, period: 'hour' }, lines = (title, unit, rows, more) => { const r = rows.filter(([k]) => idOf(g, k)).map(([k, name, color]) => ({ id: idOf(g, k), name, color, unit })); return r.length && { ...base, title, free: true, stats: false, types: [], bars: false, rows: r, ...more }; };
  const sum = (k, title, color) => idOf(g, k) && { ...base, title, stats: true, types: ['change'], bars: true, rows: [{ id: idOf(g, k), name: title, color }] };
  return { title: GADGETS[g].long, span: 'month', cards: (g === 'printer'
    ? [lines('Inkt', '%', [['black', 'Zwart', '#8a857c'], ['color', 'Kleur', '#d55181']], { zero: true }), sum('total', "Afgedrukte pagina's", '#3987e5'), sum('scans', "Gescande pagina's", '#199e70'), sum('copies', "Gekopieerde pagina's", '#c98500')]
    : [lines('Gewicht', 'kg', [['weight', 'Gewicht', '#3987e5']]), lines('Vetpercentage', '%', [['fat', 'Vetpercentage', '#c98500']]), lines('Spiermassa', 'kg', [['muscle', 'Spiermassa', '#199e70']]), lines('Hartslag', 'per minuut', [['heart', 'Hartslag', '#e66767']])]).filter(Boolean) };
}
