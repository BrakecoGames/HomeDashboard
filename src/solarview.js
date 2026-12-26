// Venster met een grafiek per dag, week, maand of jaar, met terugbladeren en aanwijzen: voor de zonnepanelen en voor water.
import { session, solarNow, subscribe } from './store.js';
import { load, range, title, since } from './solar.js';
import { waterNow } from './store.js';
import { loadWater, liters, perLiter } from './water.js';
import { euro } from './costview.js';
import { tariffs, timeline, activeAt } from './tariffs.js';

const UNITS = [['day', 'Dag'], ['week', 'Week'], ['month', 'Maand'], ['year', 'Jaar'], ['all', 'Alles']];
export const OPEN = { day: 'Open deze dag', month: 'Open deze maand', year: 'Open dit jaar' };
const nl = (v, n = 1) => Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });
const kwh = (v) => `${nl(v, v >= 1000 ? 0 : v < 10 ? 2 : 1)} kWh`, clock = (d) => d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
const NS = 'http://www.w3.org/2000/svg';
export const node = (tag, attrs, parent, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; parent?.append(e); return e; };
export function scale(max) { // ronde stappen op de as
  const raw = Math.max(max, 0.1) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((s) => s * p >= raw - 1e-9) * p;
  return { step, top: Math.ceil(Math.max(max, 0.1) / step - 1e-9) * step };
}

const SOLAR = { id: 'solar', title: 'Zonnepanelen', word: 'opgewekt', unit: 'kWh', load, show: kwh, now: () => { const p = solarNow(); return p == null ? '' : `Nu ${nl(p, 2)} kW`; }, none: 'Er zijn nog geen gegevens van de zonnepanelen gevonden. Kies bij Home Assistant de meter van SolarEdge.' };
const WATER = { id: 'water', title: 'Water', word: 'verbruikt', unit: 'liter', load: loadWater, show: liters, now: () => { const f = waterNow()?.flow; return f == null ? '' : `Nu ${nl(f)} liter per minuut`; }, none: 'Er is nog geen watermeter gevonden. Kies bij Home Assistant de meterstand van het water.' };
export const makeWater = (close, prices) => makeSolar(close, WATER, prices);

export function makeSolar(close, about = SOLAR, prices = null) {
  const id = about.id, el = document.createElement('dialog'); el.id = id; el.className = 'period'; el.setAttribute('aria-labelledby', `${id}-title`);
  el.innerHTML = `<header><h2 id="${id}-title">${about.title}</h2><button class="x" aria-label="Sluiten">${close}</button></header>
    <div class="body"><div class="units five" role="group" aria-label="Periode">${UNITS.map(([k, n]) => `<button data-unit="${k}">${n}</button>`).join('')}</div>
    <div class="when"><button data-go="-1" aria-label="Vorige periode">‹</button><b id="${id}-when" aria-live="polite"></b><button data-go="1" aria-label="Volgende periode">›</button></div>
    <div class="sum"><p><span id="${id}-total"></span><small>${about.word}</small></p><p id="${id}-now" class="now"></p></div>${prices ? `<div class="price-now"><p id="${id}-cost"></p><button class="act" data-price></button></div>` : ''}
    <div class="plot" tabindex="0" role="group" aria-label="Grafiek. Gebruik de pijltjestoetsen om waarden te lezen."></div>
    <div class="read"><p id="${id}-read" role="status"></p><button class="act" data-open hidden></button></div>
    <p class="hint" id="${id}-note"></p><details><summary>Als lijst bekijken</summary><table><tbody></tbody></table></details></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s), plot = $('.plot');
  let unit = 'day', at = new Date(), span, data = null, points = [], pick = -1, run = 0, timer;

  const isNow = () => { const n = new Date(); return n >= span[0] && n < span[1]; };
  function head() {
    el.querySelectorAll('[data-unit]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === unit)));
    $(`#${id}-when`).textContent = unit === 'all' && data?.first ? since(data.first) : title(unit, span); $('[data-go="1"]').disabled = span[1] > new Date(); $('[data-go="-1"]').disabled = unit === 'all';
    $(`#${id}-now`).textContent = about.now();
  }
  async function fetch(quiet) {
    span = range(unit, at); head(); const me = ++run;
    if (!quiet) { plot.classList.add('busy'); pick = -1; read(); }
    let got, fail; try { got = await about.load(unit, span); } catch { fail = true; }
    if (me !== run || !el.open) return;
    plot.classList.remove('busy'); if (fail && quiet) return;
    data = got ?? null; head(); if (pick >= (data?.line ?? data?.bars ?? []).length) pick = -1;
    $(`#${id}-total`).textContent = data?.total == null ? '–' : about.show(data.total);
    $(`#${id}-note`).textContent = fail ? 'De gegevens konden niet worden opgehaald. Is er verbinding met Home Assistant?' : data.none ? about.none
      : data.fake ? 'Dit is een voorbeeld met nepdata.' : data.total == null && !data.line && !data.whole ? 'Home Assistant heeft over deze periode geen gegevens bewaard.' : data.whole ? 'Van deze dag is alleen het totaal bewaard, niet de verdeling over de dag.' : data.estimated ? 'De opbrengst is berekend uit het gemeten vermogen.' : '';
    money(); draw(); read(); table();
  }
  // Wat het kost, met de prijs per liter die uit de prijs per m³ volgt.
  function money() {
    if (!prices) return; const has = data?.eur != null;
    $(`#${id}-cost`).textContent = has ? `${euro(data.eur)}${data.each != null ? ` (${data.mean ? 'gemiddeld ' : ''}${perLiter(data.each)})` : ''}${data.partly ? '. Niet voor alle dagen is een prijs ingevuld' : ''}` : data?.total != null ? 'Vul je waterprijs in om de kosten te zien.' : '';
    $('[data-price]').textContent = has ? 'Prijs aanpassen' : 'Waterprijs invullen'; $('[data-price]').hidden = data?.total == null;
  }

  function draw() {
    plot.replaceChildren(); points = [];
    const rows = data?.line ?? data?.bars; if (!rows) return;
    const w = plot.clientWidth, h = plot.clientHeight, l = 40, r = 8, t = 22, b = 24, iw = w - l - r, ih = h - t - b;
    const svg = node('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' }, plot);
    const { step, top } = scale(Math.max(...rows.map((x) => x.value ?? 0))), y = (v) => t + ih * (1 - v / top), dec = step >= 1 && step % 1 === 0 ? 0 : step * 10 % 1 ? 2 : 1;
    node('text', { x: 0, y: 11 }, svg, data.line ? 'kW' : about.unit);
    for (let v = 0; v <= top + 1e-9; v += step) { node('line', { x1: l, x2: w - r, y1: y(v), y2: y(v), class: v ? 'grid' : 'base' }, svg); node('text', { x: l - 7, y: y(v) + 4, 'text-anchor': 'end' }, svg, nl(v, dec)); }
    if (data.line) {
      const x = (d) => l + iw * (d - span[0]) / (span[1] - span[0]); let line = '', area = '', open = null, prev = null;
      const shut = () => { if (open != null) area += `L${x(prev.at)},${y(0)}L${open},${y(0)}Z`; };
      for (const p of rows) {
        const px = x(p.at), gap = !prev || p.at - prev.at > data.step * 3.5; if (gap) { shut(); open = px; }
        const c = `${gap ? 'M' : 'L'}${px.toFixed(1)},${y(p.value).toFixed(1)}`; line += c; area += c; prev = p; points.push({ x: px, y: y(p.value), row: p });
      }
      shut(); node('path', { d: area, class: 'area' }, svg); node('path', { d: line, class: 'line' }, svg);
      for (const hh of [0, 6, 12, 18, 24]) node('text', { x: l + iw * hh / 24, y: h - 6, 'text-anchor': hh === 24 ? 'end' : hh ? 'middle' : 'start' }, svg, `${hh}:00`);
    } else {
      const band = iw / rows.length, bw = Math.min(24, Math.max(2, band - 2)), every = unit === 'month' ? 7 : unit === 'day' ? 6 : unit === 'all' ? Math.ceil(36 / band) : 1;
      rows.forEach((p, i) => {
        const cx = l + band * (i + 0.5), v = p.value ?? 0, hh = ih * v / top, rad = Math.min(4, bw / 2, hh);
        if (hh > 0) node('path', { class: 'mark', 'data-i': i, d: `M${cx - bw / 2},${y(0)}V${y(v) + rad}q0,${-rad} ${rad},${-rad}H${cx + bw / 2 - rad}q${rad},0 ${rad},${rad}V${y(0)}Z` }, svg);
        if (i % every === 0) node('text', { x: cx, y: h - 6, 'text-anchor': 'middle' }, svg, p.tick);
        points.push({ x: cx, y: y(v), row: p });
      });
    }
    node('line', { class: 'cross', y1: t, y2: y(0), visibility: 'hidden' }, svg); node('circle', { class: 'dot', r: 5, visibility: 'hidden' }, svg);
    mark();
  }
  function mark() {
    const svg = plot.firstChild, p = points[pick]; if (!svg) return;
    svg.classList.toggle('picked', !!p); svg.querySelectorAll('.mark').forEach((m) => m.classList.toggle('on', +m.dataset.i === pick));
    const cross = svg.querySelector('.cross'), dot = svg.querySelector('.dot'), show = p && data.line ? 'visible' : 'hidden';
    cross.setAttribute('visibility', show); dot.setAttribute('visibility', show);
    if (p) { cross.setAttribute('x1', p.x); cross.setAttribute('x2', p.x); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); }
  }
  const words = (p) => (data.line ? [`${nl(p.value, 2)} kW`, `om ${clock(p.at)}`] : [p.value == null ? 'Geen gegevens' : `${about.show(p.value)}${p.eur != null ? `, ${euro(p.eur)}` : ''}`, p.name]);
  function read() {
    const p = points[pick]?.row, out = $(`#${id}-read`), go = $('[data-open]'); out.replaceChildren();
    if (p) { const [v, n] = words(p), b = document.createElement('b'); b.textContent = v; out.append(b, ` ${n}`); }
    else if (points.length && data?.total != null) out.textContent = 'Tik op de grafiek of schuif eroverheen voor de waarde.';
    go.hidden = !p || unit === 'day' || p.value == null; go.textContent = OPEN[into(p)];
  }
  const into = (p) => p?.into ?? (unit === 'year' ? 'month' : 'day');
  function table() {
    const body = $('tbody'); body.replaceChildren(); let rows = data?.line ?? data?.bars ?? [];
    if (data?.line) { const seen = new Set(); rows = rows.filter((p) => { const k = Math.floor((p.at - span[0]) / 18e5); return !seen.has(k) && seen.add(k); }); } // per half uur
    for (const p of rows) if (p.value != null) { const tr = body.insertRow(), [v, n] = words(p); tr.insertCell().textContent = n; tr.insertCell().textContent = v; }
    $('details').hidden = !body.rows.length;
  }
  function choose(i) { if (!points.length) return; pick = Math.max(0, Math.min(points.length - 1, i)); mark(); read(); }
  function aim(e) { const x = e.clientX - plot.getBoundingClientRect().left; let best = 0; points.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i; }); choose(best); }
  plot.addEventListener('pointerdown', aim); plot.addEventListener('pointermove', aim);
  plot.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault();
    choose(pick < 0 ? (d > 0 ? 0 : points.length - 1) : pick + d * (data?.line ? Math.max(1, Math.round(9e5 / data.step)) : 1));
  });
  const show = (u, d) => { unit = u; at = d; fetch(); };
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return el.close();
    const b = e.target.closest('button'); if (!b) return;
    if ('price' in b.dataset) return prices.open(activeAt(timeline(), Math.min(Date.now(), span[1] - 1))?.id ?? tariffs.list.at(-1)?.id);
    if (b.dataset.unit) show(b.dataset.unit, isNow() ? new Date() : span[0]);
    else if (b.dataset.go) show(unit, range(unit, span[0], +b.dataset.go)[0]);
    else if ('open' in b.dataset) show(into(points[pick].row), points[pick].row.at);
  });
  new ResizeObserver(() => { if (el.open && data) draw(); }).observe(plot);
  el.addEventListener('close', () => { if (el.open) return; run++; clearInterval(timer); });
  subscribe(() => { if (el.open) head(); }); prices?.onChange(() => { if (el.open) fetch(true); });
  return { open() {
    if (el.open) return; clearInterval(timer); unit = 'day'; at = new Date(); data = null; el.showModal(); $(`#${id}-total`).textContent = '…'; $(`#${id}-note`).textContent = ''; $('details').hidden = true; $('details').open = false; draw(); fetch();
    clearInterval(timer); timer = setInterval(() => { if (!document.hidden && isNow()) fetch(true); }, 3e5);
  } };
}
