// Waterverbruik: nu, vandaag, en per dag, week, maand of jaar. Alles in liters; de prijs staat per m³ op de rekening
// en wordt hier omgerekend naar een prijs per liter. Er wordt alleen gelezen.
import { session, waterIds, waterNow, notify } from './store.js';
import { slots, hours, eras, place } from './solar.js';
import { tariffs, cost, timeline, activeAt } from './tariffs.js';

const HOUR = 36e5, midnight = () => new Date(new Date().setHours(0, 0, 0, 0));
const nl = (v, n) => Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });
export const liters = (v) => (v < 10000 ? `${nl(v, 0)} liter` : `${nl(v / 1000, 1)} m³`);
export const perLiter = (v) => `€ ${v.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 6 })} per liter`;
const priced = (rows) => cost(rows.map(({ t, v }) => ({ part: 'water', t, v: v / 1000 }))).total; // euro, of null zonder prijs
const priceAt = (t) => activeAt(timeline(), t)?.water ?? null;
export const waterPrice = () => priceAt(Date.now());

// ---------------------------------------------------------------- vandaag
// Eén keer per dag de meterstand van middernacht opzoeken; daarna telt de meter zelf door.
let base = { key: '', at: 0, stand: null, used: null }, busy = false;
async function start(id, key) {
  busy = true;
  try {
    const got = (await session.ask({ type: 'recorder/statistics_during_period', start_time: midnight().toISOString(), end_time: new Date().toISOString(), statistic_ids: [id], period: '5minute', types: ['change', 'state'], units: { volume: 'L' } }))[id] ?? [];
    const used = got.reduce((n, x) => n + Math.max(0, x.change ?? 0), 0), last = got.at(-1)?.state;
    base = { key, at: Date.now(), used: got.length ? used : null, stand: Number.isFinite(last) ? last - used : null };
  } catch { base = { key, at: Date.now(), stand: null, used: null }; }
  busy = false; notify();
}
export function waterToday() { // { liters, eur } of null als het niet bekend is
  let n;
  if (!session.live) n = demoRows(midnight(), Date.now()).reduce((s, r) => s + r.v, 0);
  else {
    const { total } = waterIds(), key = `${total} ${+midnight()}`; if (!total) return null;
    if (!busy && session.link === 'ok' && (base.key !== key || (base.stand == null && Date.now() - base.at > 6e4))) start(total, key);
    if (base.key !== key) return null; const now = waterNow()?.total;
    n = base.stand != null && now != null ? Math.max(0, now - base.stand) : base.used; if (n == null) return null;
  }
  const each = waterPrice(); return { liters: n, eur: each == null ? null : n * each };
}

// ---------------------------------------------------------------- grafiek
export async function loadWater(unit, span) {
  let rows;
  if (!session.live) rows = demoRows(unit === 'all' ? +new Date(new Date().getFullYear() - 1, 9, 1) : +span[0], Math.min(+span[1], Date.now()));
  else {
    if (session.link !== 'ok' || !session.ask) throw new Error('Geen verbinding');
    const { total } = waterIds(); if (!total) return { none: true };
    const got = await session.ask({ type: 'recorder/statistics_during_period', start_time: span[0].toISOString(), end_time: span[1].toISOString(), statistic_ids: [total], period: unit === 'day' ? 'hour' : 'day', types: ['change'], units: { volume: 'L' } });
    rows = (got[total] ?? []).filter((x) => x.change != null).map((x) => ({ t: +new Date(x.start), v: Math.max(0, x.change) }));
  }
  const first = unit === 'all' && rows.length ? new Date(rows[0].t) : null, bars = unit === 'all' ? (first ? eras(first) : []) : unit === 'day' ? hours(span[0]) : slots(unit, span), bins = bars.map(() => []);
  for (const r of rows) bins[place(bars, r.t)].push(r);
  const sum = (l) => (l.length ? l.reduce((n, r) => n + r.v, 0) : null);
  bars.forEach((b, i) => { b.value = sum(bins[i]); b.eur = bins[i].length ? priced(bins[i]) : null; });
  const total = sum(rows), eur = rows.length ? priced(rows) : null, prices = new Set(rows.map((r) => priceAt(r.t)));
  // Wisselde de prijs binnen de periode, dan het gemiddelde; ontbreekt hij voor een deel, dan melden.
  const each = prices.size === 1 ? [...prices][0] : !prices.has(null) && total ? eur / total : null;
  return { bars, first, total, eur, each, mean: prices.size > 1, partly: prices.size > 1 && prices.has(null), priced: tariffs.list.length > 0, fake: !session.live };
}

// ---------------------------------------------------------------- demo
function demoRows(a, b) {
  const out = []; for (let t = +new Date(new Date(+a).setMinutes(0, 0, 0)); t < b; t += HOUR) { const d = new Date(t), h = d.getHours(); out.push({ t, v: ({ 7: 90, 8: 52, 12: 14, 18: 41, 21: 68 }[h] ?? (h > 6 ? 5 : 0)) * (0.8 + 0.4 * Math.abs(Math.sin(d.getDate() * 2.3 + h))) }); }
  return out;
}
