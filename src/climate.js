// Airco en radiator: namen, kleuren en de geschiedenis uit Home Assistant.
import { entities, session } from './store.js';
import { ROOMS } from './plan.js';
import { stretch, oldest } from './energy.js';

const HOUR = 36e5;
export const MODE = {
  off: ['Uit', '#9b9a97', 'power'], heat: ['Verwarmen', '#ff7a2f', 'flame'], cool: ['Koelen', '#3f9df5', 'snow'], dry: ['Drogen', '#d9a514', 'drop'],
  fan_only: ['Ventileren', '#2fb8b0', 'fan'], heat_cool: ['Automatisch', '#57b368', 'auto'], auto: ['Automatisch', '#57b368', 'auto'],
};
const ACTION = { heating: 'Verwarmen', preheating: 'Voorverwarmen', cooling: 'Koelen', drying: 'Drogen', fan: 'Ventileren', idle: 'Inactief', defrosting: 'Ontdooien', off: 'Uit' };
const DOES = { heating: 'heat', preheating: 'heat', cooling: 'cool', drying: 'dry', fan: 'fan_only' };
export const modeName = (m) => MODE[m]?.[0] ?? m;
export const roomOf = (id) => id.replace(/^climate\.(airco_)?/, '');
export const titleOf = (id) => (id.startsWith('climate.airco_') ? 'Airco' : roomOf(id) === 'slaapkamer2' ? 'Radiator' : 'Verwarming');
export const roomName = (id) => ROOMS[roomOf(id)]?.name ?? '';

// Wat het apparaat nu doet, als tekst. Meldt het dat niet zelf, dan de gekozen stand.
export const doing = (e) => (e.state === 'off' ? 'Uit' : ACTION[e.attributes.hvac_action] ?? modeName(e.state));
// Kleur van wat er echt gebeurt (voor de geschiedenis), of null als het apparaat stil staat.
export const busy = (mode, action) => { const m = action ? DOES[action] : mode; return m && m !== 'off' ? m : null; };

const WORD = { auto: 'Automatisch', off: 'Uit', on: 'Aan', low: 'Laag', medium: 'Midden', mid: 'Midden', high: 'Hoog', quiet: 'Stil', silent: 'Stil', turbo: 'Turbo', swing: 'Zwenken', split: 'Verdeeld', vertical: 'Verticaal', horizontal: 'Horizontaal', both: 'Beide kanten', '1_up': '1, boven', '5_down': '5, onder', '1_left': '1, links', '5_right': '5, rechts', none: 'Geen', eco: 'Zuinig', away: 'Afwezig', boost: 'Extra', sleep: 'Slapen', comfort: 'Comfort', home: 'Thuis' };
export const word = (v) => WORD[String(v).toLowerCase()] ?? (/^\d+$/.test(v) ? `Stand ${v}` : String(v));

// Alle keuzes van dit apparaat. bit = het kan dit volgens Home Assistant, ook als er (nog) geen standen gemeld zijn.
export const CHOICES = [
  { key: 'hvac_mode', list: 'hvac_modes', name: 'Modus', service: 'set_hvac_mode', icon: 'power', bit: 0, text: modeName },
  { key: 'fan_mode', list: 'fan_modes', name: 'Ventilator', service: 'set_fan_mode', icon: 'fan', bit: 8, text: word },
  { key: 'swing_mode', list: 'swing_modes', name: 'Zwenken', service: 'set_swing_mode', icon: 'updown', bit: 32, text: word },
  { key: 'swing_horizontal_mode', list: 'swing_horizontal_modes', name: 'Horizontaal zwenken', service: 'set_swing_horizontal_mode', icon: 'sides', bit: 512, text: word },
  { key: 'preset_mode', list: 'preset_modes', name: 'Voorkeuze', service: 'set_preset_mode', icon: 'star', bit: 16, text: word },
];
export const choicesOf = (a) => CHOICES.filter((c) => a[c.list]?.length || (c.bit && a.supported_features & c.bit));

export function limits(a) {
  const min = Number.isFinite(a.min_temp) ? a.min_temp : 5, max = Number.isFinite(a.max_temp) && a.max_temp > min ? a.max_temp : Math.max(30, min + 1);
  return { min, max, step: a.target_temp_step > 0 ? a.target_temp_step : 0.5 };
}

// Langer dan een week bewaart Home Assistant het apparaat zelf niet, een temperatuurmeter wel: die van het apparaat, of anders die van de kamer.
export async function longHistory(id, hours) {
  if (!session.live) { const g = stretch(hours, Date.now() - 300 * 864e5, false), rows = []; for (let t = g.from; t < g.to; t += g.step) rows.push({ t, temp: Math.round(((entities[id].attributes.current_temperature ?? 20) + Math.sin(t / 9e8) + 0.5 * Math.sin(t / 1.7e8)) * 10) / 10, set: null }); return { from: g.from, to: g.to, step: g.step, rows, long: true, fake: true }; }
  const known = new Map((await session.ask({ type: 'recorder/list_statistic_ids' })).map((s) => [s.statistic_id, s])), name = session.map[id].split('.')[1], room = id.replace(/^climate\.(airco_)?/, '');
  const own = [...known.values()].filter((s) => s.has_mean && s.statistic_id.startsWith(`sensor.${name}_`) && /°/.test(s.display_unit_of_measurement ?? s.statistics_unit_of_measurement ?? '') && !/buiten|outdoor|outside/i.test(s.statistic_id)).map((s) => s.statistic_id)[0];
  const meter = own ?? session.map[`sensor.${room}_temperatuur`]; if (!known.has(meter)) return { from: Date.now() - 1, to: Date.now(), rows: [], long: true };
  const g = stretch(hours, hours === Infinity ? await oldest([meter]) : null, false);
  const got = (await session.ask({ type: 'recorder/statistics_during_period', start_time: new Date(g.from).toISOString(), end_time: new Date(g.to).toISOString(), statistic_ids: [meter], period: g.period, types: ['mean'] }))[meter] ?? [], rows = [];
  for (const x of got) if (Number.isFinite(x.mean)) { const t = Math.max(g.from, +new Date(x.start)), last = rows.at(-1); if (last && t - last.t > g.step * 1.6) rows.push({ t: last.t + g.step, temp: null, set: null }); rows.push({ t, temp: x.mean, set: null }); }
  if (rows.length && g.to - rows.at(-1).t > g.step * 2) rows.push({ t: rows.at(-1).t + g.step, temp: null, set: null });
  return { from: hours === Infinity ? rows[0]?.t ?? g.from : g.from, to: g.to, step: g.step, rows, long: true, source: session.raw[meter]?.attributes.friendly_name ?? meter };
}

// Geschiedenis: { from, to, rows: [{ t, mode, action, temp, set }] }. mode null = apparaat was niet bereikbaar.
export async function history(id, hours) {
  if (hours > 168) return longHistory(id, hours);
  const to = Date.now(), from = to - hours * HOUR;
  if (!session.live) return { from, to, rows: demo(id, from, to), fake: true };
  const real = session.map[id];
  const got = await session.ask({ type: 'history/history_during_period', start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), entity_ids: [real], minimal_response: false, no_attributes: false, significant_changes_only: false });
  const num = (v) => (Number.isFinite(v) ? v : null);
  return { from, to, rows: (got?.[real] ?? []).map((x) => { const a = x.a ?? {}, gone = ['unavailable', 'unknown'].includes(x.s); return { t: Math.max(from, (x.lu ?? x.lc) * 1000), mode: gone ? null : x.s, action: a.hvac_action, temp: gone ? null : num(a.current_temperature), set: gone ? null : num(a.temperature) }; }) };
}
function demo(id, from, to) {
  const a = entities[id].attributes, rows = [], set = a.temperature ?? 20, now = entities[id].state;
  for (let t = from; t <= to; t += 6e5) {
    const h = new Date(t).getHours(), on = now !== 'off' && (h < 6 || h >= 18);
    rows.push({ t, mode: on ? now : 'off', action: a.hvac_action && (on ? (Math.sin(t / 3e6) > 0 ? 'heating' : 'idle') : 'off'), temp: Math.round(((a.current_temperature ?? 20) - (on ? 0.4 : 1.4) + 0.5 * Math.sin(t / 3e6)) * 2) / 2, set });
  }
  return rows;
}
