// Energieprijzen: welke leverancier wanneer, en wat het verbruik dan kost. De prijzen vul je in bij de instellingen;
// het verbruik komt uit de meterstanden in Home Assistant. Een slimme meter telt normaal en dal zelf apart.
import { session } from './store.js';
import { slots, hours, curve, eras, place } from './solar.js';

const HOUR = 36e5, DATE = /^\d{4}-\d\d-\d\d$/;
const midnight = (text, n = 0) => { const [y, m, d] = text.split('-').map(Number); return +new Date(y, m - 1, d + n); };
export const NET_END = +new Date(2027, 0, 1); // vanaf 2027 is salderen in Nederland voorbij
export const isDate = (s) => DATE.test(s) && !Number.isNaN(midnight(s)) && +s.slice(5, 7) <= 12;

// { id, name, from, to, normal, low, net, back, gas, water }: stroom en teruglevering per kWh, gas per m³, water per liter (invullen gaat per m³).
export const PRICES = ['normal', 'low', 'back', 'gas', 'water'];
export const tariffs = { list: [] };
export const euro = (v) => (v && Math.abs(v) < 0.005 ? 'minder dan 1 cent' : `€ ${(Math.abs(v) < 0.005 ? 0 : v).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
export function clean(list) { // alleen bruikbare regels, op volgorde van begindatum
  const price = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  return (Array.isArray(list) ? list : []).filter((c) => c && typeof c.from === 'string' && isDate(c.from))
    .map((c) => ({ id: String(c.id), name: String(c.name ?? ''), from: c.from, to: typeof c.to === 'string' && isDate(c.to) ? c.to : null, net: !!c.net, ...Object.fromEntries(PRICES.map((k) => [k, price(c[k])])) }))
    .sort((a, b) => a.from.localeCompare(b.from));
}
// Een leverancier geldt tot en met de einddatum, of tot de volgende begint.
export const timeline = (list = tariffs.list) => list.map((c, i) => ({ ...c, start: midnight(c.from), end: Math.min(c.to ? midnight(c.to, 1) : Infinity, list[i + 1] ? midnight(list[i + 1].from) : Infinity) }));
export const activeAt = (line, t) => line.findLast((c) => c.start <= t && t < c.end) ?? null;

// ---------------------------------------------------------------- van verbruik naar euro
export const PARTS = { normal: ['Stroom normaal', 'kWh', 'power'], low: ['Stroom dal', 'kWh', 'power'], backNormal: ['Teruggeleverd normaal', 'kWh', 'power'], backLow: ['Teruggeleverd dal', 'kWh', 'power'], gas: ['Gas', 'm³', 'gas'], water: ['Water', 'm³', 'water'] };
export const GROUPS = { power: ['Stroom', '#c98500'], gas: ['Gas', '#e0457b'], water: ['Water', '#3987e5'] };
function priceOf(c, part, t) { // null = niet ingevuld
  const low = c.low ?? c.normal;
  if (part === 'normal') return c.normal; if (part === 'low') return low; if (part === 'gas') return c.gas;
  if (part === 'water') return c.water == null ? null : c.water * 1000; // per liter bewaard, per m³ gemeten
  const pay = c.net && t < NET_END ? (part === 'backLow' ? low : c.normal) : c.back;
  return pay == null ? null : -pay;
}
// rows: [{ part, t, v }]. Verbruik zonder leverancier of prijs telt niet mee en wordt gemeld.
export function cost(rows, line = timeline()) {
  const parts = {}, groups = {}, missing = new Set(); let total = null, gap = false;
  for (const { part, t, v } of rows) {
    const p = parts[part] ??= { v: 0, eur: null }; p.v += v; if (!v) { if (activeAt(line, t) && priceOf(activeAt(line, t), part, t) != null) { p.eur ??= 0; total ??= 0; groups[PARTS[part][2]] ??= 0; } continue; }
    const c = activeAt(line, t); if (!c) { gap = true; continue; }
    const each = priceOf(c, part, t); if (each == null) { missing.add(part.startsWith('back') ? 'teruglevering' : GROUPS[PARTS[part][2]][0].toLowerCase()); continue; }
    const eur = v * each, g = PARTS[part][2]; p.eur = (p.eur ?? 0) + eur; groups[g] = (groups[g] ?? 0) + eur; total = (total ?? 0) + eur;
  }
  return { total, parts, groups, missing: [...missing], gap };
}

// ---------------------------------------------------------------- meters in Home Assistant
const arr = (x) => (Array.isArray(x) ? x : []);
export async function meters() {
  if (!session.live) return { fake: true, power: ['demo.net'], gas: ['demo.gas'], water: ['demo.water'], split: true };
  const [list, prefs] = await Promise.all([session.ask({ type: 'recorder/list_statistic_ids' }), session.ask({ type: 'energy/get_prefs' }).catch(() => null)]);
  const known = new Map(list.filter((s) => s.has_sum).map((s) => [s.statistic_id, s])), has = (id) => known.has(id), src = arr(prefs?.energy_sources), of = (type) => src.filter((s) => s.type === type);
  const from = of('grid').flatMap((s) => [s.stat_energy_from, ...arr(s.flow_from).map((f) => f.stat_energy_from)]).filter(has);
  const to = of('grid').flatMap((s) => [s.stat_energy_to, ...arr(s.flow_to).map((f) => f.stat_energy_to)]).filter(has);
  // Tellers 1 (dal) en 2 (normaal) van de slimme meter horen bij het totaal dat in het Energie-dashboard staat.
  const TAR = /^(.*?)_?(?:tariff|tarief|t)_?([12])$/;
  const split = (ids, word) => {
    const roots = new Set(ids.map((id) => id.match(TAR)?.[1] ?? id)), all = [...known.keys()].map((id) => [id, id.match(TAR)]).filter(([, m]) => m && (ids.length ? roots.has(m[1]) : word.test(m[1])));
    const pick = (n) => all.filter(([, m]) => m[2] === n).map(([id]) => id); let low = pick('1'), normal = pick('2');
    if (!ids.length) { low = low.slice(0, 1); normal = normal.slice(0, 1); }
    return low.length && normal.length ? { low, normal, both: true } : { low: [], normal: ids, both: !ids.length };
  };
  const use = split(from, /import|afname|verbruik/i), back = split(to, /export|teruglever/i);
  const volume = (word) => list.filter((s) => s.has_sum && /^(m³|L|ft³|CCF|gal)$/.test(s.statistics_unit_of_measurement ?? s.display_unit_of_measurement ?? '') && word.test(`${s.statistic_id} ${s.name ?? ''}`)).map((s) => s.statistic_id).slice(0, 1);
  const own = (type, word) => { const ids = of(type).map((s) => s.stat_energy_from).filter(has); return ids.length ? ids : volume(word); };
  return { normal: use.normal, low: use.low, backNormal: back.normal, backLow: back.low, gas: own('gas', /gas/i), water: own('water', /water/i), split: use.both && back.both,
    power: [...new Set([...of('grid').map((s) => s.stat_rate), session.map['sensor.net']].filter(Boolean))].slice(0, 2) };
}
export async function amounts(m, [a, b], period, only = Object.keys(PARTS)) {
  if (m.fake) return demo(a, b).filter((r) => only.includes(r.part));
  const parts = only.filter((p) => m[p]?.length), ids = [...new Set(parts.flatMap((p) => m[p]))]; if (!ids.length) return [];
  const got = await session.ask({ type: 'recorder/statistics_during_period', start_time: new Date(a).toISOString(), end_time: new Date(b).toISOString(), statistic_ids: ids, period, types: ['change'], units: { energy: 'kWh', volume: 'm³' } });
  return parts.flatMap((part) => m[part].flatMap((id) => (got[id] ?? []).filter((x) => x.change != null).map((x) => ({ part, t: +new Date(x.start), v: Math.max(0, x.change) }))));
}
export const POWER = ['normal', 'low', 'backNormal', 'backLow'];

// Gemeten vermogen (huis, laadpaal) naar kWh tegen normaal of dal. Welk tarief wanneer gold, blijkt uit welke teller van de
// slimme meter toen liep. Stond alles stil, dan geldt het tarief van het moment ervoor. grid: rijen uit amounts, grain: hun lengte.
export function used(points, { step, unit, to }, grid, grain) {
  const by = new Map(); for (const { part, t, v } of grid) { const g = by.get(t) ?? [0, 0]; g[/low/i.test(part) ? 1 : 0] += v; by.set(t, g); }
  const marks = [...by].filter(([, [n, l]]) => n + l > 0).map(([t, [n, l]]) => ({ t, low: l / (n + l) })).sort((a, b) => a.t - b.t), out = []; let i = 0;
  points.forEach((p, k) => {
    if (p.v == null) return; const end = Math.min(step ? p.t + step : Infinity, points[k + 1]?.t ?? Infinity, to);
    for (let t = p.t; t < end;) {
      while (marks[i + 1]?.t <= t) i++;
      const stop = Math.min(end, step >= grain ? end : (Math.floor(t / grain) + 1) * grain), v = Math.max(0, p.v) * (stop - t) / HOUR / (unit === 'kW' ? 1 : 1000), low = marks[i]?.low ?? 0;
      if (low < 1) out.push({ part: 'normal', t, v: v * (1 - low) }); if (low > 0) out.push({ part: 'low', t, v: v * low }); t = stop;
    }
  });
  return out;
}

// Teller van een stekker: kWh per vak, ook verdeeld over normaal en dal.
export function metered(points, step, grid, grain) {
  const each = points.map((p, k) => ({ t: p.t, v: p.v == null ? null : Math.max(0, p.v) * HOUR / Math.min(step, (points[k + 1]?.t ?? Infinity) - p.t) }));
  return used(each, { step, unit: 'kW', to: Infinity }, grid, grain);
}

// Kosten per uur, dag of maand. Per dag opgehaald, zodat een wissel midden in de maand klopt.
export async function load(unit, span) {
  if (session.live && session.link !== 'ok') throw new Error('Geen verbinding');
  const m = await meters(), all = unit === 'all', from = all && m.fake ? [new Date(new Date().getFullYear() - 1, 9, 1), span[1]] : span;
  const rows = await amounts(m, from, unit === 'day' ? 'hour' : 'day'), line = timeline(), first = all && rows.length ? new Date(rows.reduce((n, r) => Math.min(n, r.t), Infinity)) : null;
  const bars = all ? (first ? eras(first) : []) : unit === 'day' ? hours(span[0]) : slots(unit, span), bins = bars.map(() => []);
  for (const r of rows) bins[place(bars, r.t)].push(r);
  bars.forEach((b, i) => Object.assign(b, cost(bins[i], line)));
  return { ...cost(rows, line), bars, first, any: rows.length > 0, split: m.split, fake: m.fake };
}

// ---------------------------------------------------------------- demo
function demo(a, b) {
  const out = [], end = Math.min(+b, Date.now()); let d = new Date(+a); d.setMinutes(0, 0, 0); if (+d < +a) d = new Date(+d + HOUR);
  for (; +d < end; d = new Date(+d + HOUR)) {
    const h = d.getHours(), t = +d, cold = 0.5 + 0.5 * Math.cos((d.getMonth() + d.getDate() / 31) / 12 * 2 * Math.PI), low = h < 7 || h >= 23 || d.getDay() % 6 === 0;
    const net = 0.28 + (h > 16 && h < 23 ? 0.75 : 0) + (h === 8 ? 0.4 : 0) - curve(d, h + 0.5);
    out.push({ part: net >= 0 ? (low ? 'low' : 'normal') : low ? 'backLow' : 'backNormal', t, v: Math.abs(net) }, { part: 'gas', t, v: cold * (h > 5 && h < 23 ? 0.28 : 0.04) + (h === 7 ? 0.12 : 0) }, { part: 'water', t, v: { 7: 0.09, 8: 0.05, 18: 0.04, 21: 0.07 }[h] ?? 0.004 });
  }
  return out;
}
