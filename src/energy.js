// De grafieken van de energiepagina in Home Assistant. De app leest de indeling van die pagina zelf uit, dus een
// kaart die daar bijkomt of verandert, verandert hier mee. Er wordt alleen gelezen.
import { session, entities, solarId } from './store.js';
import { loaded } from './solar.js';

export const PAGE = { dashboard: 'energie-homewizard', view: 'nu' };
const HOUR = 36e5, MIN5 = HOUR / 12;
const FALLBACK = ['#3987e5', '#199e70', '#c98500', '#9085e9', '#e66767', '#d55181']; // kaart zonder eigen kleur
export const PERIODS = [['nu', 'Nu', null], ['6u', '6 uur', 6], ['24u', '24 uur', 24], ['week', 'Week', 168], ['month', 'Maand', 720], ['year', 'Jaar', 8760], ['all', 'Alles', Infinity]];

// Langer dan een week: tellers als staven per dag, maand of jaar, andere metingen als gemiddelde per uur of dag.
const DAY = 24 * HOUR, STEP = { '5minute': MIN5, hour: HOUR, day: DAY, week: 7 * DAY, month: 730 * HOUR, year: 8766 * HOUR };
export function stretch(hours, first, adds) {
  const now = Date.now(), all = hours === Infinity, begin = all ? first ?? now - 30 * DAY : now - hours * HOUR, len = now - begin, d = new Date(begin), n = new Date(now);
  const out = (period, from, to = now) => ({ period, step: STEP[period], from: +from, to: +to }), whole = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (all ? 0 : 1));
  if (!adds) return len <= 10 * DAY ? out('hour', d.setMinutes(0, 0, 0)) : out('day', whole);
  if (len <= 2 * DAY) return out('hour', d.setMinutes(0, 0, 0), n.setMinutes(60, 0, 0));
  if (len <= 62 * DAY) return out('day', whole, new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1));
  const from = all ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(n.getFullYear(), n.getMonth() - 11, 1), months = (n.getFullYear() - from.getFullYear()) * 12 + n.getMonth() - from.getMonth() + 1;
  return months > 36 ? out('year', new Date(from.getFullYear(), 0, 1), new Date(n.getFullYear() + 1, 0, 1)) : out('month', from, new Date(n.getFullYear(), n.getMonth() + 1, 1));
}
// Statistiek opvragen. Had een meter een voorganger (session.earlier), dan komen diens cijfers ervoor, tot de nieuwe meter begint.
export async function statistics(ask) {
  const msg = { type: 'recorder/statistics_during_period', ...ask }, old = ask.statistic_ids.filter((id) => session.earlier[id]), unit = (id) => session.raw[id]?.attributes.unit_of_measurement;
  const [got, ...past] = await Promise.all([session.ask(msg), ...old.map((id) => session.ask({ ...msg, statistic_ids: [session.earlier[id]], units: ask.units ?? (/W$/.test(unit(id) ?? '') ? { power: unit(id) } : { energy: unit(id) ?? 'kWh' }) }).catch(() => null))]);
  old.forEach((id, i) => { const now = got[id] ?? [], start = now.length ? +new Date(now[0].start) : Infinity, more = (past[i]?.[session.earlier[id]] ?? []).filter((x) => +new Date(x.start) < start); if (more.length) got[id] = [...more, ...now]; });
  return got;
}
// Eerste moment waarvan Home Assistant iets bewaart: eerst grof per maand, en bij een jonge meter preciezer.
export async function oldest(ids) {
  let from = new Date(2000, 0, 1), t = null; if (!ids.length) return null;
  for (const [period, young] of [['month', 70 * DAY], ['day', 3 * DAY], ['hour', 0]]) {
    const got = await statistics({ start_time: from.toISOString(), end_time: new Date().toISOString(), statistic_ids: ids, period, types: ['change', 'mean'] }), at = Object.values(got).flat().filter((x) => x.change != null || x.mean != null).map((x) => +new Date(x.start));
    if (at.length) t = at.reduce((a, b) => Math.min(a, b)); if (t == null || Date.now() - t > young) break; from = new Date(t);
  }
  return t;
}
function group(points, period) { // dagen of maanden optellen
  const by = new Map(); for (const { t, v } of points) { const d = new Date(t), k = +(period === 'year' ? new Date(d.getFullYear(), 0, 1) : period === 'month' ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate())); by.set(k, (by.get(k) ?? 0) + v); }
  return [...by].map(([t, v]) => ({ t, v })).sort((a, b) => a.t - b.t);
}

// ---------------------------------------------------------------- indeling van de pagina
const list = (x) => (Array.isArray(x) ? x : x ? [x] : []);
const kindOf = (c) => String(c?.type ?? '').replace(/^custom:hui-(.+)-card$/, '$1');
const colorOf = (c) => (typeof c === 'string' && globalThis.CSS?.supports('color', c) && !/var\(/.test(c) ? c : null);
const NO_CHART = new Set(['markdown', 'heading', 'button', 'picture', 'picture-elements', 'image', 'icon', 'energy-date-selection', 'spacer', 'shortcut', 'iframe', 'clock', 'statistic']);
const BOXES = new Set(['vertical-stack', 'horizontal-stack', 'grid', 'masonry', 'sections', 'panel', 'sidebar', 'conditional', '']);

// Geeft { cards, skipped }. Elke kaart: kop (vaste tekst of sjabloon) en de reeksen die erin staan.
export function parse(view) {
  const cards = [], skipped = [];
  const emit = (c, kind, head) => {
    const rows = [...list(c.entity), ...list(c.entities), ...list(c.series)].map((e) => (typeof e === 'string' ? { entity: e } : e)).filter((e) => e?.entity ?? e?.entity_id);
    if (!rows.length) { if (kind) skipped.push(c.title ?? c.name ?? kind); return; }
    const stats = kind === 'statistics-graph';
    cards.push({
      head: head ?? null, title: typeof c.title === 'string' ? c.title : null, stats,
      hours: stats ? (Number(c.days_to_show) || (c.energy_date_selection ? 1 : 30)) * 24 : Number(c.hours_to_show ?? c.graph_span?.match?.(/^(\d+)h/)?.[1]) || 24,
      period: ['5minute', 'hour', 'day', 'week', 'month'].includes(c.period) ? c.period : 'hour', types: list(c.stat_types), bars: c.chart_type === 'bar',
      rows: rows.map((e) => ({ id: e.entity ?? e.entity_id, name: typeof e.name === 'string' ? e.name : typeof c.name === 'string' && rows.length === 1 ? c.name : null, color: colorOf(e.color ?? (rows.length === 1 ? c.color ?? c.line_color : null)) })),
    });
  };
  const walk = (items, depth = 0) => {
    let head = null; if (depth > 12) return;
    for (const c of items) {
      if (!c || typeof c !== 'object') continue;
      const kind = kindOf(c);
      if (kind === 'heading' && c.heading) { head = { text: String(c.heading) }; continue; }
      if (kind === 'markdown' && c.content) { head = { template: String(c.content) }; continue; }
      const inside = [...list(c.cards), ...list(c.card), ...list(c.sections), ...list(c.elements).filter((x) => String(x?.type).startsWith('custom:'))];
      if (inside.length) { walk(inside, depth + 1); continue; }
      if (NO_CHART.has(kind) || BOXES.has(kind)) continue;
      emit(c, kind, head); head = null;
    }
  };
  walk([view]);
  return { cards, skipped };
}
export async function readPage() {
  if (!session.live) return parse(DEMO);
  const config = await session.ask({ type: 'lovelace/config', url_path: PAGE.dashboard, force: false });
  const view = (config.views ?? []).find((v) => v.path === PAGE.view); if (!view) throw Object.assign(new Error('weg'), { code: 'config_not_found' });
  return parse(view);
}

// Kop van een kaart uit een sjabloon: grote waarde en omschrijving, als gewone tekst.
export function plain(text) {
  const lines = String(text).split('\n').map((l) => [/^\s*#/.test(l), l.replace(/<[^>]*>/g, '').replace(/^\s*#+\s*/, '').replace(/[*_`]{1,3}/g, '').replace(/&nbsp;/g, ' ').trim()]).filter(([, l]) => l);
  const big = lines.find(([h]) => h)?.[1] ?? null;
  return { big, sub: lines.filter(([, l]) => l !== big).map(([, l]) => l).join(' ') };
}
export function followHead(template, fn) { // geeft een functie terug om te stoppen
  let stop, off = false;
  session.follow?.({ type: 'render_template', template }, (e) => { if (!off && e?.result != null) fn(plain(e.result)); }).then((s) => { if (off) s(); else stop = s; }, () => {});
  return () => { off = true; stop?.(); };
}

// ---------------------------------------------------------------- waarden
export const unitOf = (id) => (session.live ? session.raw[id]?.attributes.unit_of_measurement : demoKind(id).unit) ?? '';
export const nameOf = (row) => row.name ?? session.raw[row.id]?.attributes.friendly_name ?? row.id;
const num = (s) => { const n = Number(s); return s === '' || s == null || !Number.isFinite(n) ? null : n; };
// attr: de waarde staat niet in de stand zelf, maar in een eigenschap (de temperatuur van een thermostaat).
export const current = (id, attr) => { const s = session.raw[id]; return s ? { t: +new Date(s.last_updated) || Date.now(), v: num(attr ? s.attributes[attr] : s.state) } : null; };

// Reeksen voor één kaart: { series: [{ id, name, color, unit, sum, step, points: [{t, v}] }], from, to }.
// Tot drie uur elke meting, daarna gemiddelden uit de statistiek: anders wordt het te veel voor een telefoon.
export async function loadCard(card, hours, known) {
  const span = (hours ?? card.hours) * HOUR, far = hours > 168; let to = Date.now(), from = to - span;
  const rows = card.rows.map((r, i) => ({ ...r, name: nameOf(r), color: r.color ?? FALLBACK[i % FALLBACK.length], unit: (r.attr ? r.unit : unitOf(r.id)) || (known.get(r.id)?.display_unit_of_measurement ?? known.get(r.id)?.statistics_unit_of_measurement ?? '') })); for (const r of rows) r.unit = { 'km/h': 'km/u', pages: "pagina's" }[r.unit] ?? r.unit;
  if (!session.live && far) { const n = new Date(), g = stretch(hours, +new Date(n.getFullYear() - 1, 9, 1), card.stats); return { from: g.from, to: g.to, series: rows.map((r) => ({ ...r, ...demoLong(r.id, g, card.stats) })) }; }
  if (!session.live) return { from, to, series: rows.map((r) => ({ ...r, ...demoSeries(r.id, from, to, card.stats) })) };
  const has = (r) => known.get(r.id), raw = !card.stats && span <= 3 * HOUR;
  const byAttr = rows.filter((r) => r.attr), byStat = rows.filter((r) => has(r) && !raw && !r.attr), byHist = rows.filter((r) => !byStat.includes(r) && !card.stats && !r.attr), series = [];
  if (byAttr.length && far) series.push(...byAttr.map((r) => ({ ...r, points: [], short: true }))); // eigenschappen bewaart Home Assistant maar kort
  else if (byAttr.length) {
    const got = await session.ask({ type: 'history/history_during_period', start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), entity_ids: byAttr.map((r) => r.id), minimal_response: false, no_attributes: false, significant_changes_only: false });
    for (const r of byAttr) series.push({ ...r, raw: true, points: (got[r.id] ?? []).map((x) => ({ t: Math.max(from, (x.lu ?? x.lc) * 1000), v: num(x.a?.[r.attr]) })) });
  }
  if (byStat.length) {
    let period = card.stats && !hours ? card.period : span <= 6 * HOUR ? '5minute' : span <= 24 * HOUR && !card.stats ? '5minute' : span <= 24 * HOUR ? 'hour' : card.stats ? 'day' : 'hour';
    if (period === 'day' && !far) { const d = new Date(from); from = +new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
    const wanted = (r) => { const ok = card.types.filter((t) => (['change', 'sum', 'state'].includes(t) ? has(r).has_sum : has(r).has_mean ?? true)); return card.stats && ok.length ? ok : [has(r).has_sum ? 'change' : 'mean']; };
    const types = [...new Set(byStat.flatMap(wanted))], low = card.free && types.includes('mean') ? ['min', 'max'] : []; let years = false;
    if (far) { const g = stretch(hours, hours === Infinity ? await oldest(byStat.map((r) => r.id)) : null, types.includes('change')); ({ from, to, period } = g); years = period === 'year'; if (years) period = 'month'; }
    const got = await statistics({ start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), statistic_ids: byStat.map((r) => r.id), period, types: [...types, ...low] });
    const step = STEP[years ? 'year' : period], many = types.length > 1;
    for (const r of byStat) for (const type of wanted(r)) {
      const word = { mean: 'gemiddeld', min: 'laagste', max: 'hoogste', change: 'verbruik', sum: 'totaal', state: 'stand' }[type] ?? type;
      const big = type === 'change' && r.unit === 'm³' && (session.raw[r.id]?.attributes.device_class === 'water' || /water/i.test(r.id)) ? 1000 : 1; // water in liters
      series.push({ ...r, unit: big > 1 ? 'L' : r.unit, name: many ? `${r.name}, ${word}` : r.name, color: many ? FALLBACK[series.length % FALLBACK.length] : r.color, sum: type === 'change', step, bars: card.bars || (far && type === 'change'),
        points: ((l) => (years && type === 'change' ? group(l, 'year') : l))((got[r.id] ?? []).filter((x) => num(x[type]) != null).map((x) => ({ t: +new Date(x.start), v: x[type] * big, ...(low.length && x.min != null && { lo: x.min, hi: x.max }) }))) });
    }
  }
  if (hours === Infinity && series.length && !series.some((s) => s.bars)) { const t = series.reduce((n, s) => Math.min(n, s.points[0]?.t ?? n), Infinity); if (Number.isFinite(t)) from = t; } // begin bij de eerste meting
  // Zonneproductie: aanvullen met ingeladen opbrengst. Langer dan een dag terug zijn dat dagtotalen, dus dan staven in kWh.
  const sun = byStat.length && series.find((s) => s.id === solarId() && /^k?W$/.test(s.unit)), long = span > 24 * HOUR;
  if (sun && (!long || series.length === 1)) try {
    const start = new Date(hours === Infinity ? Date.UTC(2000, 0, 2) : from), days = far ? stretch(hours, +start, true).from : long ? +new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1) : from, more = await loaded(days, Date.now(), long);
    if (more?.length && far) { const g = stretch(hours, more[0].t, true); ({ from, to } = g); Object.assign(sun, { unit: 'kWh', sum: true, step: g.step, bars: true, swap: true, points: group(more, g.period) }); }
    else if (more && long) { from = days; Object.assign(sun, { unit: 'kWh', sum: true, step: 24 * HOUR, bars: true, swap: true, points: more }); }
    else if (more) {
      const seen = new Set(sun.points.map((p) => Math.floor(p.t / HOUR))), each = sun.unit === 'W' ? 1000 : 1; // kWh in een uur = gemiddeld kW
      for (const { t, v } of more) if (!seen.has(Math.floor(t / HOUR))) for (let u = t; u < t + HOUR; u += sun.step) if (u >= from && u <= to) sun.points.push({ t: u, v: v * each });
      sun.points.sort((a, b) => a.t - b.t);
    }
  } catch { /* dan alleen wat er gemeten is */ }
  if (byHist.length) {
    if (span > 24 * HOUR) series.push(...byHist.map((r) => ({ ...r, points: [], short: true })));
    else {
      const got = await session.ask({ type: 'history/history_during_period', start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), entity_ids: byHist.map((r) => r.id), minimal_response: true, no_attributes: true, significant_changes_only: false });
      for (const r of byHist) series.push({ ...r, raw: true, points: (got[r.id] ?? []).map((x) => ({ t: Math.max(from, (x.lu ?? x.lc) * 1000), v: num(x.s) })) });
    }
  }
  if (card.free) series.sort((a, b) => rows.findIndex((r) => r.id === a.id && r.attr === a.attr) - rows.findIndex((r) => r.id === b.id && r.attr === b.attr)); // vaste volgorde van de kamers
  return { from, to, series };
}
export async function knownStats() { return session.live ? new Map((await session.ask({ type: 'recorder/list_statistic_ids' })).map((s) => [s.statistic_id, s])) : new Map(); }

// ---------------------------------------------------------------- demo
const DEMO_KIND = { 'demo.net': { unit: 'W', f: (h) => 420 + (Math.sin(h * 5) > 0.55 ? 1900 : 0) + 60 * Math.sin(h * 31) - 700 * Math.max(0, 1 - ((h % 24) - 13) ** 2 / 9) }, 'demo.zon': { unit: 'W', f: (h) => Math.max(0, 1 - ((h % 24) - 13) ** 2 / 14) * (900 + 260 * Math.sin(h * 7)) }, 'demo.huis': { unit: 'W', f: (h) => 520 + (Math.sin(h * 5) > 0.55 ? 1950 : 0) + 60 * Math.sin(h * 31) }, 'demo.water': { unit: 'L', f: (h) => Math.max(0, Math.round(9 * Math.sin(h * 3.1))) }, 'demo.gas': { unit: 'm³', f: (h) => Math.max(0, 0.04 * Math.sin(h * 2)) } };
for (const [id, f] of Object.entries({ gamepc: (h) => (h % 24 > 18 ? 205 + 60 * Math.sin(h * 9) : 4), printer: (h) => (h % 24 > 9 && h % 24 < 22 ? 95 + 30 * Math.sin(h * 40) : 3), droger: (h) => (h % 24 > 13 && h % 24 < 15.5 ? 620 + 90 * Math.sin(h * 11) : 1.4), ventilator: (h) => (h % 24 > 9 ? 38 : 0), server: (h) => 9.5 + 1.2 * Math.sin(h * 3) + (h % 24 > 2 && h % 24 < 3 ? 14 : 0), compressor: (h) => (h % 24 > 14 && h % 24 < 14.4 ? 1180 : 0), filterpomp: (h) => (h % 24 > 9 && h % 24 < 19 ? 124 + 3 * Math.sin(h * 5) : 0), fietsladers: (h) => (h % 24 > 17 && h % 24 < 21 ? 142 + 6 * Math.sin(h * 9) : 0.4), warmtepomp: (h) => (h % 24 > 11 && h % 24 < 17 ? 860 + 60 * Math.sin(h * 6) : 4), voeten: (h) => (h % 24 > 19 && h % 24 < 21 ? 180 : 0), vloerpomp: (h) => 34 + Math.sin(h * 4), slinger: (h) => (h % 24 > 7 ? 6.2 : 0), kerstboom: (h) => (h % 24 > 7 ? 23 : 0), kerstboom_slaapkamer2: (h) => (h % 24 > 7 ? 4.2 : 0), kerstboom_zolderkamer: (h) => (h % 24 > 7 ? 7.5 : 0) })) DEMO_KIND[`sensor.stekker_${id}`] = { unit: 'W', f };
Object.assign(DEMO_KIND, { 'demo.wasmachine_energy': { unit: 'kWh', f: (h) => (h % 24 > 14 && h % 24 < 16 ? 0.026 : 0) }, 'demo.wasmachine_water': { unit: 'L', f: (h) => (h % 24 > 14 && h % 24 < 16 ? 2 : 0) }, 'demo.wasmachine_temp': { unit: '°C', f: (h) => (h % 24 > 12 ? 40 : 60) }, 'demo.wasmachine_dos1': { unit: '%', f: (h) => 68 + (24 - h % 24) / 6 }, 'demo.wasmachine_dos2': { unit: '%', f: (h) => 41 + (24 - h % 24) / 8 } });
for (const [k, unit, f] of [['windsnelheid', 'km/u', (h) => 14 + 5 * Math.sin(h / 2.7) + 2 * Math.sin(h * 2.3)], ['windvlaag', 'km/u', (h) => 26 + 8 * Math.sin(h / 2.7) + 3 * Math.sin(h * 2.9)], ['regen_vandaag', 'mm', (h) => (h % 24 > 5 && h % 24 < 8 ? 0.067 : 0)]]) DEMO_KIND[`sensor.weerstation_buren_${k}`] = { unit, f };
for (const [k, unit, f] of [['level', '%', (h) => 80 - (h % 24 > 8 ? Math.min(28, (h % 24 - 8) * 3) : 0) - (h % 24 < 6 ? 28 - (h % 24) * 4.6 : 0)], ['range', 'km', (h) => 315 - (h % 24 > 8 ? Math.min(110, (h % 24 - 8) * 12) : 0) - (h % 24 < 6 ? 110 - (h % 24) * 18 : 0)], ['power', 'kW', (h) => (h % 24 < 6 ? 7 : 0)], ['inside', '°C', (h) => 13 + (h % 24 > 8 && h % 24 < 10 ? 7 : 0) + 2 * Math.sin(h / 3.8)], ['outside', '°C', (h) => 7 + 2.5 * Math.sin((h - 9) / 3.8)]]) DEMO_KIND[`demo.tesla_${k}`] = { unit, f };
for (const [k, unit, f] of [['printer_black', '%', (h) => 62 + (24 - h % 24) / 8], ['printer_color', '%', (h) => 48 + (24 - h % 24) / 6], ['printer_total', "pagina's", (h) => (h % 24 >= 10 && h % 24 < 11 ? 0.4 : 0)], ['printer_scans', "pagina's", (h) => (h % 24 >= 10 && h % 24 < 11 ? 0.1 : 0)], ['printer_copies', "pagina's", (h) => (h % 24 >= 15 && h % 24 < 16 ? 0.1 : 0)], ['scale_weight', 'kg', (h) => 75 + 0.4 * Math.sin(h / 9)], ['scale_fat', '%', (h) => 20 + 0.3 * Math.sin(h / 7)], ['scale_muscle', 'kg', (h) => 57 + 0.2 * Math.sin(h / 8)], ['scale_heart', 'per minuut', (h) => 60 + 4 * Math.sin(h / 5)]]) DEMO_KIND[`demo.${k}`] = { unit, f };
for (const [k, unit, f] of [['nozzle', '°C', (h) => (h % 24 > 9 && h % 24 < 22 ? 220 : 24)], ['bed', '°C', (h) => (h % 24 > 9 && h % 24 < 22 ? 55 : 22)], ['vocht0', '%', (h) => 20 + Math.sin(h / 4)], ['vocht1', '%', (h) => 33 + 1.5 * Math.sin(h / 5)]]) DEMO_KIND[`demo.bambu_${k}`] = { unit, f };
const demoNow = () => (Date.now() - new Date().setHours(0, 0, 0, 0)) / HOUR + 240, charge = (v, rest) => (h) => (h < 24 ? (h < 1.7 ? v : rest) : h > demoNow() - 1.7 ? v : rest); // de laadpaal laadt in de demo sinds bijna twee uur
for (const [k, unit, f] of [['ia', 'A', charge(10.7, 0)], ['ib', 'A', charge(10.6, 0)], ['ic', 'A', charge(10.7, 0)], ['va', 'V', (h) => 231 + 2 * Math.sin(h * 2)], ['vb', 'V', (h) => 230.4 + 2 * Math.sin(h * 2 + 1)], ['vc', 'V', (h) => 232 + 1.6 * Math.sin(h * 1.7)], ['handle', '°C', (h) => 13 + 3 * Math.sin((h - 9) / 3.8)], ['board', '°C', (h) => 24 + 3 * Math.sin((h - 9) / 3.8)], ['chip', '°C', (h) => 32 + 3 * Math.sin((h - 9) / 3.8)]]) DEMO_KIND[`demo.paal_${k}`] = { unit, f };
DEMO_KIND['sensor.laadpaal'] = { unit: 'kW', f: charge(7.4, 0) };
const demoKind = (id) => DEMO_KIND[id] ?? (/_energie$/.test(id) ? { unit: 'kWh' } : null) ?? (/_vocht$/.test(id) ? { unit: '%', f: (h) => entities[id].state + 4 * Math.sin(h / 3 + id.length) + Math.sin(h * 2) } : { unit: '°C', f: (h) => entities[id].state - 0.9 + 0.9 * Math.sin(h / 3.8 + id.length * 0.7) + 0.15 * Math.sin(h * 3) });
const demoCard = (name, id, color, type = 'history-graph') => ({ type: 'vertical-stack', cards: [{ type: 'heading', heading: name }, { type, entities: [{ entity: id, name, color }], hours_to_show: 2, days_to_show: 1 / 12, period: '5minute', stat_types: ['change'] }] });
const DEMO = { cards: [demoCard('Netvermogen', 'demo.net', '#a366ff'), demoCard('Zonneproductie', 'demo.zon', '#ffbd40'), demoCard('Huishoudelijk verbruik', 'demo.huis', '#36cbbb'), demoCard('Gasverbruik', 'demo.gas', '#ff307d', 'statistics-graph'), demoCard('Waterverbruik', 'demo.water', '#39a7ff', 'statistics-graph')] };
function demoLong(id, { from, to, period, step }, sum) {
  const points = [], now = Date.now(), kwh = /_energie$/.test(id), f = demoKind(id).f, off = entities[id] && !DEMO_KIND[id] ? 0.6 : 0, daily = kwh ? 0 : Array.from({ length: 24 }, (_, h) => f(h)).reduce((a, b) => a + b, 0) / 24 * (sum ? 288 : 1);
  if (!sum) { for (let d = new Date(from); +d < now; period === 'hour' ? d.setHours(d.getHours() + 1) : d.setDate(d.getDate() + 1)) { const wave = 1 + 0.12 * Math.sin(+d / 9e8 + id.length) + 0.06 * Math.sin(+d / 1.7e8); points.push({ t: +d, v: period === 'hour' ? f(d.getHours() + 240) + off : off ? daily + off + 9 * (wave - 1) : daily * wave }); } if (off && points.length) points.at(-1).v = entities[id].state; return { points, step }; }
  const days = []; for (let d = new Date(from); +d < now; d.setDate(d.getDate() + 1)) days.push({ t: +d, v: (kwh ? (/laadpaal/.test(id) ? 9.5 : /server|compressor|fietsladers|printer|kerstboom|slinger|voeten/.test(id) ? 0.24 : 3.1) : daily) * (1 + 0.25 * Math.sin(+d / 3e8)) });
  return { points: group(days, period), step, sum: true, bars: true };
}
function demoSeries(id, from, to, sum) {
  if (/_energie$/.test(id)) { // teller in kWh: staven per uur, of per dag
    const day = to - from > 25 * HOUR, step = day ? 24 * HOUR : HOUR, t0 = day ? +new Date(new Date(from).setHours(24, 0, 0, 0)) : Math.ceil(from / HOUR) * HOUR, points = [];
    for (let t = t0; t < to; t += step) { const h = new Date(t).getHours(); points.push({ t, v: /laadpaal/.test(id) ? (day ? 9.5 + 3 * Math.sin(t / 1e8) : to - t < HOUR ? 7.4 * (to - t) / HOUR : to - t < 2 * HOUR ? 7.4 : 0) : /server|compressor|fietsladers|printer|kerstboom|slinger|voeten/.test(id) ? (day ? 0.24 : 0.01) + 0.001 * Math.sin(t / 1e7) : day ? 3.1 + Math.sin(t / 1e8) : h < 7 || h > 17 ? 0.28 + 0.1 * Math.sin(h) : 0 }); }
    return { points, sum: true, step, bars: true };
  }
  const step = Math.max(sum ? MIN5 : 6e4, (to - from) / 300), points = [], zero = +new Date(new Date(to).setHours(0, 0, 0, 0));
  for (let t = from; t <= to; t += step) points.push({ t, v: demoKind(id).f((t - zero) / HOUR + 240) });
  if (entities[id] && !DEMO_KIND[id]) { const off = entities[id].state - points.at(-1).v; for (const p of points) p.v += off; }
  if (entities[id] && !sum) points.push({ t: to, v: entities[id].state }); // sluit aan op het label in het huis
  return { points, sum, step };
}
