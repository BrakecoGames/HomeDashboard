// Opbrengst van de zonnepanelen: rekenwerk en gegevens. De cijfers komen uit de langetermijnstatistiek van Home Assistant.
// Volgorde voor de opbrengst: zelf gekozen meter, het Energie-dashboard van Home Assistant, een SolarEdge-totaalteller,
// en anders berekend uit het gemeten vermogen.
import { session, solarId } from './store.js';

const HOUR = 36e5, pad = (n) => String(n).padStart(2, '0');
const day = (d, n = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const key = (d, unit) => (unit === 'year' ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}` : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
const text = (d, o) => d.toLocaleDateString('nl-NL', o);

// Periode waar een datum in valt. n schuift hele periodes op.
export function range(unit, at, n = 0) {
  const y = at.getFullYear(), m = at.getMonth();
  if (unit === 'day') return [day(at, n), day(at, n + 1)];
  if (unit === 'week') { const mon = day(at, -((at.getDay() + 6) % 7) + 7 * n); return [mon, day(mon, 7)]; }
  if (unit === 'month') return [new Date(y, m + n, 1), new Date(y, m + n + 1, 1)];
  if (unit === 'all') return [new Date(2000, 0, 1), new Date(new Date().getFullYear() + 1, 0, 1)];
  return [new Date(y + n, 0, 1), new Date(y + n + 1, 0, 1)];
}
// Staven voor alles sinds de eerste meting: per maand, en na drie jaar per jaar. into: wat er opent als je een staaf aantikt.
export function eras(first, now = new Date()) {
  const months = (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth() + 1, years = months > 36, out = [];
  for (let d = new Date(first.getFullYear(), years ? 0 : first.getMonth(), 1); d <= now; d = new Date(d.getFullYear() + (years ? 1 : 0), years ? 0 : d.getMonth() + 1, 1)) {
    out.push({ at: d, value: null, into: years ? 'year' : 'month', tick: years || !d.getMonth() ? String(d.getFullYear()) : text(d, { month: 'short' }).replace('.', ''), name: years ? String(d.getFullYear()) : text(d, { month: 'long', year: 'numeric' }) });
  }
  return out;
}
export const place = (bars, t) => { let i = bars.length - 1; while (i > 0 && +bars[i].at > t) i--; return i; }; // de staaf waar een moment in valt
export const since = (first) => `Sinds ${text(first, { month: 'long', year: 'numeric' })}`;
export function title(unit, [a, b]) {
  if (unit === 'day') return text(a, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (unit === 'month') return text(a, { month: 'long', year: 'numeric' });
  if (unit === 'year') return String(a.getFullYear());
  if (unit === 'all') return 'Alles';
  const z = day(b, -1), same = a.getMonth() === z.getMonth();
  return `${text(a, same ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} t/m ${text(z, { day: 'numeric', month: same ? 'long' : 'short', year: 'numeric' })}`;
}
// Lege staven voor een week, maand of jaar.
export function slots(unit, [a, b]) {
  const out = [];
  for (let d = a; d < b; d = unit === 'year' ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : day(d, 1)) {
    out.push({ at: d, key: key(d, unit), value: null,
      tick: unit === 'week' ? text(d, { weekday: 'short' }) : unit === 'month' ? String(d.getDate()) : text(d, { month: 'short' }).replace('.', ''),
      name: unit === 'year' ? text(d, { month: 'long', year: 'numeric' }) : text(d, { weekday: 'long', day: 'numeric', month: 'long' }) });
  }
  return out;
}
export const hours = (a) => Array.from({ length: 24 }, (_, h) => ({ at: new Date(a.getFullYear(), a.getMonth(), a.getDate(), h), value: null, tick: String(h), name: `${h}:00 tot ${h + 1}:00` }));
const sum = (list) => { const l = list.filter((x) => x.value != null); return l.length ? l.reduce((n, x) => n + x.value, 0) : null; };

// ---------------------------------------------------------------- Home Assistant
const LIFE = /lifetime|total|totaal|ac_energy|_energie$/i;
async function sources() {
  const [list, prefs] = await Promise.all([session.ask({ type: 'recorder/list_statistic_ids' }), session.ask({ type: 'energy/get_prefs' }).catch(() => null)]);
  const known = new Map(list.map((s) => [s.statistic_id, s])), adds = (id) => known.get(id)?.has_sum;
  const own = session.map['sensor.zon_totaal'], dash = (prefs?.energy_sources ?? []).filter((s) => s.type === 'solar').map((s) => s.stat_energy_from).filter(adds);
  const edge = list.filter((s) => s.has_sum && /solar_?edge/i.test(`${s.statistic_id} ${s.name ?? ''}`) && LIFE.test(s.statistic_id) && !/import|export|consum|purchas|feed|grid|charge/i.test(s.statistic_id)).map((s) => s.statistic_id);
  const power = solarId();
  // Staat de eigen meter in het Energie-dashboard, dan horen de andere bronnen daar (zoals ingeladen oude jaren) erbij.
  return { energy: adds(own) && !dash.includes(own) ? [own] : dash.length ? dash : edge.slice(0, 1), power: known.has(power) ? power : null };
}
const ask = (ids, [a, b], period, types) => session.ask({ type: 'recorder/statistics_during_period', start_time: a.toISOString(), end_time: b.toISOString(), statistic_ids: ids, period, types, units: { energy: 'kWh', power: 'kW' } });
const when = (r) => new Date(r.start);

// Voor de grafiek Zonneproductie op de energiepagina: ingeladen opbrengst uit de tijd dat het vermogen nog niet gemeten werd.
// Geeft null als er niets is ingeladen. days: per dag, uit alle bronnen samen; anders alleen dagen die per uur zijn ingeladen.
export async function loaded(from, to, days) {
  const { energy } = await sources(), old = energy.filter((id) => id.includes(':')); if (!old.length) return null;
  const ids = days ? energy : old, got = await ask(ids, [day(new Date(from)), new Date(to)], days ? 'day' : 'hour', ['change']), by = new Map(), count = {};
  for (const id of ids) for (const x of got[id] ?? []) { const t = +when(x); by.set(t, (by.get(t) ?? 0) + Math.max(0, x.change ?? 0)); if (!days) { const k = key(when(x)); count[k] = (count[k] ?? 0) + 1; } }
  return [...by].filter(([t]) => t < to && (days || count[key(new Date(t))] > 1)).map(([t, v]) => ({ t, v })).sort((a, b) => a.t - b.t); // één waarde op een dag is een dagtotaal
}

async function live(unit, span) {
  const { energy, power } = await sources();
  if (!energy.length && !power) return { none: true };
  // Opbrengst per uur, dag of maand; zonder teller is het gemiddelde vermogen over een uur gelijk aan de kWh.
  const amounts = async (period) => {
    if (energy.length) { const r = await ask(energy, span, period, ['change']); return energy.flatMap((id) => (r[id] ?? []).map((x) => [when(x), Math.max(0, x.change ?? 0), id.includes(':')])); }
    return ((await ask([power], span, 'hour', ['mean']))[power] ?? []).filter((x) => x.mean != null).map((x) => [when(x), Math.max(0, x.mean)]);
  };
  const estimated = !energy.length;
  if (unit === 'day') {
    const [made, fine] = await Promise.all([amounts('hour'), power ? ask([power], span, '5minute', ['mean']) : {}]);
    let rows = fine[power] ?? [], step = HOUR / 12;
    if (power && !rows.length) { rows = (await ask([power], span, 'hour', ['mean']))[power] ?? []; step = HOUR; } // ouder dan ongeveer tien dagen
    const bars = hours(span[0]); for (const [d, v] of made) { const b = bars[d.getHours()]; b.value = (b.value ?? 0) + v; }
    const line = rows.filter((x) => x.mean != null).map((x) => ({ at: new Date(+when(x) + step / 2), value: Math.max(0, x.mean) }));
    // Ingeladen gegevens (herkenbaar aan de dubbele punt) zijn vaak alleen een dagtotaal: dan geen verdeling over de dag verzinnen.
    const old = made.filter(([, v, loaded]) => loaded && v > 0), others = made.some(([, v, loaded]) => !loaded && v > 0);
    if (old.length === 1 && !others && !line.length && span[1] <= new Date()) return { total: sum(bars), estimated, whole: true };
    // Per uur ingeladen: vult het deel van de dag waarvan geen vermogen bekend is. Gemiddeld vermogen over een uur = kWh.
    if (line.length && old.length > 1) { const has = new Set(line.map((p) => p.at.getHours())); for (const [d, v] of old) if (!has.has(d.getHours())) for (let i = 0; i < HOUR / step; i++) line.push({ at: new Date(+d + (i + 0.5) * step), value: v }); line.sort((a, b) => a.at - b.at); }
    return { total: sum(bars), estimated, ...(line.length ? { line, step } : { bars }) };
  }
  if (unit === 'all') {
    const rows = await amounts('month'), first = rows.length ? new Date(Math.min(...rows.map(([d]) => +d))) : null, bars = first ? eras(first) : [];
    for (const [d, v] of rows) { const b = bars[place(bars, +d)]; b.value = (b.value ?? 0) + v; }
    return { total: sum(bars), estimated, bars, first };
  }
  const bars = slots(unit, span), by = new Map(bars.map((b) => [b.key, b]));
  for (const [d, v] of await amounts(unit === 'year' ? 'month' : 'day')) { const b = by.get(key(d, unit)); if (b) b.value = (b.value ?? 0) + v; }
  return { total: sum(bars), estimated, bars };
}

// ---------------------------------------------------------------- demo
const dice = (d) => { const x = Math.sin(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) * 43758.5; return x - Math.floor(x); };
const yearDay = (d) => (day(d) - new Date(d.getFullYear(), 0, 1)) / 864e5;
export function curve(d, h) { const s = 0.5 - 0.5 * Math.cos((yearDay(d) + 10) / 365 * 2 * Math.PI), half = 3.9 + 4.3 * s, x = (h - 12.8) / half; return Math.abs(x) >= 1 ? 0 : (0.7 + 2.9 * s) * (0.25 + 0.75 * dice(d)) * (1 - x * x) ** 1.5 * (0.9 + 0.1 * Math.sin(h * 9 + d.getDate())); }
const dayTotal = (d, until = 24) => { let n = 0; for (let h = 0.25; h < until; h += 0.5) n += curve(d, h) / 2; return n; };
function demo(unit, span) {
  const now = new Date(), made = (d) => (day(d) > now ? null : dayTotal(d, +day(d) === +day(now) ? now.getHours() + now.getMinutes() / 60 : 24));
  if (unit === 'day') {
    const line = []; for (let i = 0; i < 288; i++) { const at = new Date(+span[0] + (i + 0.5) * HOUR / 12); if (at < now) line.push({ at, value: curve(span[0], (i + 0.5) / 12) }); }
    return { total: made(span[0]), line, step: HOUR / 12, fake: true };
  }
  if (unit === 'all') {
    const first = new Date(now.getFullYear() - 4, 2, 1), bars = eras(first); for (let d = first; d <= now; d = day(d, 1)) { const b = bars[place(bars, +d)]; b.value = (b.value ?? 0) + made(d); }
    return { total: sum(bars), bars, first, fake: true };
  }
  const bars = slots(unit, span);
  for (const b of bars) { if (unit !== 'year') b.value = made(b.at); else for (let d = b.at; d.getMonth() === b.at.getMonth() && d <= now; d = day(d, 1)) b.value = (b.value ?? 0) + made(d); }
  return { total: sum(bars), bars, fake: true };
}

export async function load(unit, span) {
  if (!session.live) return demo(unit, span);
  if (session.link !== 'ok' || !session.ask) throw new Error('Geen verbinding');
  return live(unit, span);
}
