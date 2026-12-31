// Venster met alle grafieken van de energiepagina. Wijs in één grafiek een moment aan en je ziet dat moment in allemaal.
import { session, entities, call, subscribe, solarId } from './store.js';
import { readPage, loadCard, knownStats, statistics, followHead, current, PERIODS } from './energy.js';
import { node, scale } from './solarview.js';
import { makeCosts, euro } from './costview.js';
import { tariffs, meters, amounts, cost, used, metered, POWER } from './tariffs.js';
import { perLiter } from './water.js';

const DAY = 864e5, two = { hour: '2-digit', minute: '2-digit' };
const nl = (v, n) => Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });
const digits = (unit, v) => (/^(W|VA|L|Wh|%|pagina's|per minuut)$/.test(unit) ? 0 : /^m³|^kW|^MW/.test(unit) ? (Math.abs(v) < 10 ? 2 : 1) : 1);
const show = (v, unit) => (v == null ? 'Geen gegevens' : `${nl(v, unit === 'm³' && Math.abs(v) < 1 && v ? 3 : digits(unit, v))}${unit ? ` ${unit}` : ''}`);

export function makeEnergy(close, prices) {
  const el = document.createElement('dialog'); el.id = 'energy'; el.setAttribute('aria-labelledby', 'energy-title');
  el.innerHTML = `<header><h2 id="energy-title">Energie</h2><button class="x" aria-label="Sluiten">${close}</button></header>
    <div class="body"><div class="units two" role="group" aria-label="Weergave"><button data-tab="use">Verbruik</button><button data-tab="cost">Kosten</button></div>
    <div class="pane" data-pane="use"><div class="units seven" role="group" aria-label="Periode">${PERIODS.map(([k, n]) => `<button data-span="${k}">${n}</button>`).join('')}</div>
    <div class="units scopes" role="group" aria-label="Kamers" hidden></div>
    <div class="light flip" hidden><button class="switch" role="switch" data-flip></button><span></span><b></b></div>
    <div class="light knobs" hidden></div>
    <p class="about"></p><p class="hint" id="energy-note" role="status"></p><div class="graphs"></div><div class="facts-list" hidden></div><a class="site" target="_blank" rel="noopener noreferrer" hidden></a></div><div class="pane" data-pane="cost" hidden></div></div>`;
  document.body.append(el);
  const box = el.querySelector('.graphs'), note = el.querySelector('#energy-note'), about = el.querySelector('.about'), flip = el.querySelector('.flip'), site = el.querySelector('.site');
  const costs = makeCosts(el.querySelector('[data-pane=cost]'), prices.open);
  let tab = 'use', meter = null, span = 'nu', charts = [], layout = '', known = new Map(), only = null, run = 0, at = null, timers = [], unsure = 0, turns = 0;
  const hours = () => PERIODS.find(([k]) => k === span)[2];
  const when = (t, c) => { const d = new Date(t); return c.step > 300 * DAY ? String(d.getFullYear()) : c.step > 7 * DAY ? d.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }) : c.step >= DAY && c.to - c.from > 100 * DAY ? d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) : c.step >= DAY ? d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }) : c.to - c.from > DAY ? `${d.toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('nl-NL', two)}` : d.toLocaleTimeString('nl-NL', two); };

  // Knoppen onder de grafiek met alle kamers: tik een kamer weg om de rest beter te zien.
  function buttons(c) {
    if (c.keys.children.length !== c.series.length) c.keys.replaceChildren(...c.series.map((s) => {
      const k = document.createElement('button'), dot = document.createElement('i'), id = `${s.id} ${s.attr ?? ''}`; k.style.setProperty('--dot', s.color); if (s.dash) k.classList.add('dash');
      k.append(dot, document.createElement('span'), document.createElement('b')); k.onclick = () => { if (!c.off.delete(id)) c.off.add(id); draw(c); label(c); }; return k;
    }));
    c.series.forEach((s, i) => { const k = c.keys.children[i], p = at != null ? value(s, at, c) : (session.live && current(s.id, s.attr)) || s.points.at(-1); k.children[1].textContent = s.name; k.children[2].textContent = p?.v == null ? '–' : show(p.v, s.unit).replace(' °C', '°'); k.setAttribute('aria-pressed', String(!hidden(c, s))); });
  }
  const hidden = (c, s) => c.off.has(`${s.id} ${s.attr ?? ''}`);

  // ---------------------------------------------------------------- kaarten
  function build(cards) {
    charts.forEach((c) => c.stop?.()); charts = []; box.replaceChildren(); box.classList.toggle('one', cards.length === 1);
    for (const card of cards) {
      const root = document.createElement('section'); root.className = 'graph';
      root.innerHTML = '<div class="top"><p class="big"></p><p class="what"></p><p class="cost" hidden></p></div><div class="plot" tabindex="0" role="group"></div><div class="keys"></div><details><summary>Als lijst bekijken</summary><table><tbody></tbody></table></details>';
      const c = { card, root, plot: root.querySelector('.plot'), big: root.querySelector('.big'), what: root.querySelector('.what'), keys: root.querySelector('.keys'), details: root.querySelector('details'), series: [], head: null, spots: [], off: new Set() };
      root.classList.toggle('free', !!card.free); box.append(root); charts.push(c); c.plot.setAttribute('aria-label', `Grafiek ${title(c)}. Gebruik de pijltjestoetsen om waarden te lezen.`);
      if (card.head?.template && session.live) c.stop = followHead(card.head.template, (h) => { c.head = h; label(c); });
      c.plot.addEventListener('pointerdown', (e) => aim(c, e)); c.plot.addEventListener('pointermove', (e) => aim(c, e));
      c.plot.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') point(null); });
      c.plot.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (e.key === 'Escape' && at != null) { e.preventDefault(); point(null); } if (!d || !c.series.length) return; e.preventDefault();
        const step = c.step ?? (c.to - c.from) / 60; point(Math.max(c.from, Math.min(c.to, at == null ? (d > 0 ? c.from : c.to) : at + d * step)));
      });
      c.details.addEventListener('toggle', () => table(c)); watch.observe(c.plot); label(c);
    }
  }
  const title = (c) => c.card.title ?? c.card.head?.text ?? c.head?.sub ?? c.series.map((s) => s.name).join(', ') ?? '';
  function label(c) {
    const [s] = c.series, one = c.series.length === 1, p = at != null && one ? value(s, at, c) : null;
    if (at != null && one) { c.big.textContent = p ? show(p.v, s.unit) : 'Geen gegevens'; c.what.textContent = `${title(c)} · ${s.step >= DAY && !s.sum ? 'gemiddeld ' : ''}${when(p?.t ?? at, c)}`; }
    else {
      const last = one && !s.sum ? (session.live ? current(s.id, s.attr)?.v ?? null : s.points.at(-1)?.v ?? null) : null;
      const total = one && s.sum && s.points.length ? s.points.reduce((n, x) => n + x.v, 0) : null;
      const head = c.head && !s?.swap; c.big.textContent = (head && c.head.big) || (one ? (s.sum ? show(total, s.unit) : show(last, s.unit)) : at != null ? when(at, c) : '');
      c.what.textContent = head ? c.head.sub : one && s.sum && total != null ? `${title(c)} in deze periode` : title(c);
    }
    if (c.card.free && !one && c.series.length) {
      buttons(c); const now = at == null ? c.series.filter((x) => !hidden(c, x)).map((x) => ((session.live && current(x.id, x.attr)) || x.points.at(-1))?.v).filter((v) => v != null) : [];
      if (at == null) { c.big.textContent = now.length ? `${nl(Math.min(...now), digits(c.series[0].unit, 0))} tot ${show(Math.max(...now), c.series[0].unit)}` : ''; c.what.textContent = `${title(c)}, nu`; } return;
    }
    c.keys.replaceChildren(...(one ? [] : c.series.map((x) => {
      const k = document.createElement('span'), dot = document.createElement('i'), q = at != null ? value(x, at, c) : x.points.at(-1); dot.style.background = x.color; k.append(dot, `${x.name} `);
      const b = document.createElement('b'); b.textContent = show(q?.v, x.unit); k.append(b); return k;
    })));
  }
  // Waarde op een moment: bij losse metingen de laatste stand, bij statistiek het vak waar het moment in valt.
  function value(s, t, c) {
    let a = 0, b = s.points.length; while (a < b) { const m = (a + b) >> 1; if (s.points[m].t <= t) a = m + 1; else b = m; }
    const p = s.points[a - 1]; if (!p || p.v == null || (s.step && t - p.t > s.step * 1.5) || t > c.to + 1000) return null; return s.raw ? { t, v: p.v } : p;
  }

  const middle = (p, s, c) => (p.t + Math.min(p.t + (s.step ?? 0), Math.max(p.t, c.to))) / 2; // het laatste vak is nog niet vol
  // ---------------------------------------------------------------- tekenen
  function draw(c) {
    c.plot.replaceChildren(); c.spots = [];
    const seen = c.series.filter((s) => !hidden(c, s)), all = seen.flatMap((s) => s.points).filter((p) => p.v != null);
    if (!all.length) { const p = document.createElement('p'); p.textContent = !c.loaded ? '' : c.series.length && !seen.length ? 'Kies hieronder een kamer.' : c.failed ? 'Ophalen lukte niet.' : c.series.some((s) => s.short) ? 'Home Assistant bewaart hiervan geen langere geschiedenis.' : 'Geen gegevens over deze periode.'; c.plot.append(p); return; }
    const w = c.plot.clientWidth, h = c.plot.clientHeight, l = 46, r = 8, t = 22, b = 24, iw = w - l - r, ih = h - t - b; if (iw < 20) return;
    const free = c.card.free; let lo = free ? Infinity : 0, hi = free ? -Infinity : 0; for (const p of all) { if (p.v < lo) lo = p.v; if (p.v > hi) hi = p.v; }
    if (c.card.zero) lo = 0; if (free && hi - lo < 2) { const mid = c.card.zero ? 1 : (hi + lo) / 2; lo = mid - 1; hi = mid + 1; } // een half graadje moet geen berg lijken
    const { step } = scale(hi - lo || 1), y0 = Math.floor(lo / step + 1e-9) * step, y1 = Math.max(y0 + step, Math.ceil(hi / step - 1e-9) * step), ground = free ? y0 : 0, n = Math.max(0, Math.min(3, Math.ceil(-Math.log10(step) + (String(step / 10 ** Math.floor(Math.log10(step))).startsWith('2.5') ? 1 : 0) - 1e-9)));
    const y = (v) => t + ih * (y1 - v) / (y1 - y0), x = (d) => l + iw * (d - c.from) / (c.to - c.from);
    const svg = node('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' }, c.plot);
    node('text', { x: 0, y: 11 }, svg, c.series[0].unit);
    for (let v = y0; v <= y1 + step / 2; v += step) { const z = Math.abs(v) < step / 1e3; node('line', { x1: l, x2: w - r, y1: y(v), y2: y(v), class: z ? 'base' : 'grid' }, svg); node('text', { x: l - 7, y: y(v) + 4, 'text-anchor': 'end' }, svg, nl(z ? 0 : v, n)); }
    ticks(c, w).forEach(([d, text]) => { const px = x(d); if (px > l + 14 && px < w - r - 14) node('text', { x: px, y: h - 6, 'text-anchor': 'middle' }, svg, text); });
    const bars = c.series.filter((s) => s.bars);
    for (const s of seen) {
      if (s.bars) {
        const slot = iw * s.step / (c.to - c.from) / bars.length, bw = Math.max(1, Math.min(24, slot - 2)), k = bars.indexOf(s);
        for (const p of s.points) { const cx = x(p.t) + slot * (k + 0.5), top = Math.min(y(p.v), y(0)), hh = Math.abs(y(p.v) - y(0)); if (hh > 0) node('rect', { x: cx - bw / 2, y: top, width: bw, height: hh, rx: Math.min(2, bw / 2), fill: s.color }, svg); }
        continue;
      }
      // Per beeldpunt hooguit laagste, hoogste en laatste waarde: pieken blijven, en het blijft snel.
      let d = '', area = '', open = null, px = null, bin = null, prev = null;
      const put = (X, v, stepwise) => { const a = X.toFixed(1), q = y(v).toFixed(1), z = open == null ? `M${a},${q}` : stepwise ? `H${a}V${q}` : `L${a},${q}`; if (open == null) open = a; d += z; area += z; px = a; };
      const flush = () => { if (!bin) return; put(bin.x, bin.first, s.raw); if (bin.n > 1) for (const v of [bin.lo, bin.hi, bin.last]) put(bin.x, v, s.raw); bin = null; };
      const shut = () => { flush(); if (open != null) area += `V${y(ground).toFixed(1)}H${open}Z`; open = null; };
      for (const p of s.points) {
        if (p.v == null) { if (s.raw && bin) { flush(); const e = x(p.t).toFixed(1); d += `H${e}`; area += `H${e}`; } shut(); prev = null; continue; }
        if (s.step && prev && p.t - prev.t > s.step * 1.6) shut();
        const X = Math.round(x(s.raw || s.sum ? p.t : middle(p, s, c)) * 2) / 2;
        if (bin && bin.x === X) { bin.n++; bin.lo = Math.min(bin.lo, p.v); bin.hi = Math.max(bin.hi, p.v); bin.last = p.v; } else { flush(); bin = { x: X, n: 1, first: p.v, lo: p.v, hi: p.v, last: p.v }; }
        prev = p;
      }
      flush(); if (s.raw && prev && open != null) { const e = x(c.to).toFixed(1); d += `H${e}`; area += `H${e}`; } shut();
      if (c.series.length === 1) node('path', { d: area, fill: s.color, class: 'area' }, svg);
      node('path', { d, stroke: s.color, class: 'line', ...(s.dash && { 'stroke-dasharray': '6 5' }) }, svg);
    }
    c.x = x; c.y = y; c.cross = node('line', { class: 'cross', y1: t, y2: h - b, visibility: 'hidden' }, svg);
    c.spots = c.series.map((s) => node('circle', { class: 'dot', r: 5, fill: s.color, visibility: 'hidden' }, svg)); c.left = l; c.width = iw; cross(c);
  }
  function ticks(c, w) {
    const len = c.to - c.from, most = Math.max(2, Math.floor((w - 54) / 62)), out = [], bar = c.series.find((s) => s.bars && s.step >= DAY), mid = bar ? bar.step / 2 : 0; // naam midden onder de staaf
    if (len > 100 * DAY) {
      const months = len / DAY / 30.4, years = bar?.step > 300 * DAY || months / 6 > most, every = years ? Math.ceil(months / 12 / most) : [1, 2, 3, 4, 6].find((n) => months / n <= most) ?? 6, a = new Date(c.from);
      for (let d = new Date(a.getFullYear(), years ? 0 : a.getMonth(), 1); +d < c.to; d = new Date(d.getFullYear() + (years ? 1 : 0), years ? 0 : d.getMonth() + 1, 1)) if (years ? (d.getFullYear() - a.getFullYear()) % every === 0 : d.getMonth() % every === 0) out.push([+d + mid, years || !d.getMonth() ? String(d.getFullYear()) : d.toLocaleDateString('nl-NL', { month: 'short' }).replace('.', '')]);
      return out;
    }
    if (len > 2 * DAY) { const every = Math.ceil(len / DAY / most); let i = 0; for (let d = new Date(new Date(c.from).setHours(mid ? 0 : 24, 0, 0, 0)); +d < c.to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) if (i++ % every === 0) out.push([+d + mid, d.toLocaleDateString('nl-NL', len > 8 * DAY ? { day: 'numeric', month: 'short' } : { weekday: 'short' })]); return out; }
    const min = [5, 10, 15, 30, 60, 120, 180, 240, 360, 720].find((m) => len / 6e4 / m <= most) ?? 720, d = new Date(c.from); d.setHours(0, 0, 0, 0);
    for (; +d < c.to; d.setMinutes(d.getMinutes() + min)) if (+d >= c.from) out.push([+d, d.toLocaleTimeString('nl-NL', two)]);
    return out;
  }
  function cross(c) {
    if (!c.cross?.isConnected) return;
    const on = at != null && at >= c.from && at <= c.to; let px = on ? c.x(at) : 0;
    c.series.forEach((s, i) => {
      const p = on && !hidden(c, s) ? value(s, at, c) : null, dot = c.spots[i]; dot.setAttribute('visibility', p && !s.bars ? 'visible' : 'hidden');
      if (p) { const X = s.raw ? c.x(at) : c.x(s.sum ? p.t + (s.bars ? s.step / 2 : 0) : middle(p, s, c)); px = X; dot.setAttribute('cx', X); dot.setAttribute('cy', c.y(p.v)); }
    });
    c.cross.setAttribute('visibility', on ? 'visible' : 'hidden'); c.cross.setAttribute('x1', px); c.cross.setAttribute('x2', px);
  }
  function point(t) { at = t; for (const c of charts) { cross(c); label(c); } }
  function aim(c, e) { if (!c.cross?.isConnected || (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons)) return; const f = (e.clientX - c.plot.getBoundingClientRect().left - c.left) / c.width; point(c.from + Math.max(0, Math.min(1, f)) * (c.to - c.from)); }
  function table(c) {
    const body = c.root.querySelector('tbody'); body.replaceChildren(); if (!c.details.open) return;
    if (c.card.free && c.series.length > 1) { const tr = body.insertRow(); for (const name of ['Tijd', ...c.series.map((s) => s.name)]) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = name; tr.append(th); } }
    const step = Math.max(c.step ?? 0, (c.to - c.from) / 48), seen = new Set(), times = c.step && c.step >= step ? c.series[0].points.map((p) => p.t) : Array.from({ length: 48 }, (_, i) => c.from + (i + 1) * step);
    for (const t of times) { if (seen.has(t)) continue; seen.add(t); const v = c.series.map((s) => value(s, t, c)); if (v.every((p) => !p)) continue; const tr = body.insertRow(); tr.insertCell().textContent = when(v[0] && !c.series[0].raw ? v[0].t : t, c); c.series.forEach((s, i) => { tr.insertCell().textContent = show(v[i]?.v, s.unit); }); }
  }

  // ---------------------------------------------------------------- ophalen en bijhouden
  // Verbruik in vermogen: het huis of de laadpaal. Opbrengst en accu's kosten niets per kWh.
  const drawn = (c, s) => /^k?W$/.test(s.unit) && !s.sum && s.id !== solarId() && !/zon|solar|teruglever|export|accu|batter/i.test(`${s.id} ${s.name} ${title(c)}`);
  async function drain(m, c, s) {
    const len = c.to - c.from, fine = len <= DAY ? '5minute' : len <= 62 * DAY ? 'hour' : 'day', grain = { '5minute': 3e5, hour: 36e5, day: DAY }[fine]; let { points, step } = s;
    const [grid, got] = await Promise.all([amounts(m, [c.from, c.to], fine, POWER), // een maand staat per dag in de grafiek: voor normaal en dal per uur ophalen
      fine === 'hour' && step > grain && session.live ? statistics({ start_time: new Date(c.from).toISOString(), end_time: new Date(c.to).toISOString(), statistic_ids: [s.id], period: 'hour', types: ['mean'] }) : null]);
    if (got?.[s.id]?.length) { points = got[s.id].map((x) => ({ t: +new Date(x.start), v: x.mean })); step = grain; }
    return used(points, { step: s.raw ? 0 : step, unit: s.unit, to: Math.min(c.to, Date.now()) }, grid, grain);
  }
  // Kosten van één stekker over de getoonde periode, uit de teller of anders uit het gemeten vermogen. Bij Nu hooguit één keer per minuut.
  async function plugCost(c, s) {
    if (!c.card.price || !tariffs.list.length || !s?.points.length) return null; if (c.eur && Date.now() - c.eur.t < 6e4) return c.eur.got;
    const m = await (meter ??= meters()); let rows;
    if (!s.sum) rows = await drain(m, c, s);
    else {
      const len = c.to - c.from, fine = len <= DAY ? '5minute' : len <= 62 * DAY ? 'hour' : 'day', grain = { '5minute': 3e5, hour: 36e5, day: DAY }[fine]; let { points, step } = s;
      const [grid, got] = await Promise.all([amounts(m, [c.from, c.to], fine, POWER), step > grain && session.live ? statistics({ start_time: new Date(c.from).toISOString(), end_time: new Date(c.to).toISOString(), statistic_ids: [s.id], period: fine, types: ['change'], units: { energy: 'kWh' } }) : null]);
      if (got?.[s.id]?.length) { points = got[s.id].map((x) => ({ t: +new Date(x.start), v: x.change })); step = grain; } else if (s.unit === 'Wh') points = points.map((p) => ({ ...p, v: p.v / 1000 }));
      rows = metered(points, step, grid, grain);
    }
    c.eur = { t: Date.now(), got: rows.length ? cost(rows) : null }; return c.eur.got;
  }
  const money = (got) => (got?.total == null ? null : { text: euro(got.total), rest: got.gap || got.missing.length ? ', niet alles heeft een prijs' : '' });

  // Kosten over de getoonde periode, bij de grafieken van het net, het huis, de laadpaal, gas en water.
  async function price(c, me) {
    const out = c.root.querySelector('.cost'), [s] = c.series; let rows = null, got = null;
    if (c.card.free) { // temperatuur of vocht van één kamer: laagste en hoogste
      const v = c.series.length === 1 ? s.points.filter((p) => p.v != null) : [], brief = c.series.length > 1 ? c.series.filter((x) => x.short).map((x) => x.name) : []; out.hidden = !v.length && !brief.length;
      if (v.length) out.textContent = `Laagste ${show(Math.min(...v.map((p) => p.lo ?? p.v)), s.unit)}, hoogste ${show(Math.max(...v.map((p) => p.hi ?? p.v)), s.unit)}`;
      else if (brief.length) out.textContent = `Zonder langere geschiedenis: ${brief.join(', ')}`; return;
    }
    if (only && s?.sum) { // teller: ook de hele stand laten zien
      const v = current(s.id)?.v ?? (session.live ? null : entities[s.id]?.state); const all = v == null ? '' : `${c.card.total ?? 'In totaal'} ${nl(v, s.unit === "pagina's" ? 0 : 1)} ${s.unit}`;
      const put = (e) => { out.hidden = !all && !e; out.textContent = e ? `${e.text} in deze periode${e.rest}${all && ` · ${all.toLowerCase().replace('kwh', 'kWh')}`}` : all; }; if (!c.eur) put(null);
      if (c.card.price) { const e = money(await plugCost(c, s).catch(() => null)); if (me === run && charts.includes(c)) put(e); } return;
    }
    if (only) { // één apparaat: verbruik uit het gemeten vermogen
      const p = s?.points ?? [], sum = p.reduce((n, x, i) => n + (x.v ?? 0) * Math.max(0, Math.min(s.step ? x.t + s.step : Infinity, p[i + 1]?.t ?? c.to) - x.t), 0) / 36e5 / (s?.unit === 'kW' ? 1 : 1000);
      const put = (e) => { out.hidden = !p.some((x) => x.v != null); out.textContent = `${nl(sum, sum < 10 ? 2 : 1)} kWh${e ? ` · ${e.text}` : ''} in deze periode${e?.rest ?? ''}`; }; if (!c.eur) put(null);
      if (c.card.price) { const e = money(await plugCost(c, s).catch(() => null)); if (me === run && charts.includes(c)) put(e); } return;
    }
    if (tariffs.list.length && c.series.length === 1) try {
      const m = await (meter ??= meters());
      if (m.power.includes(s.id)) rows = await amounts(m, [c.from, c.to], c.to - c.from <= DAY ? '5minute' : c.to - c.from <= 8 * DAY ? 'hour' : 'day', POWER);
      else if (drawn(c, s)) rows = await drain(m, c, s);
      else { const part = ['gas', 'water'].find((k) => m[k].includes(s.id)); if (part && s.sum && /^(m³|L)$/.test(s.unit)) rows = s.step > DAY && session.live ? await amounts(m, [c.from, c.to], 'day', [part]) : s.points.map((p) => ({ part, t: p.t, v: Math.max(0, p.v) / (s.unit === 'L' ? 1000 : 1) })); }
      if (rows?.length) got = cost(rows);
    } catch { /* dan zonder bedrag */ }
    if (me !== run || !charts.includes(c)) return;
    out.hidden = got?.total == null; if (out.hidden) return;
    const part = got.gap || got.missing.length ? ', niet alles heeft een prijs' : ''; out.textContent = `${got.total < 0 ? `${euro(-got.total)} terug` : euro(got.total)} in deze periode${part}${got.parts.water?.eur != null && got.parts.water.v > 0 && !part ? ` (${perLiter(got.parts.water.eur / got.parts.water.v / 1000)})` : ''}`;
  }
  async function fill(c, me) {
    let got; try { got = await loadCard(c.card, hours(), known); } catch { /* hieronder gemeld */ }
    if (me !== run || !charts.includes(c)) return !!got;
    c.root.classList.remove('busy');
    if (!got) { if (!c.loaded) { c.loaded = c.failed = true; draw(c); } return false; }
    Object.assign(c, got, { eur: null, loaded: true, failed: false, step: got.series.find((s) => s.step)?.step }); draw(c); label(c); table(c); price(c, me); return true;
  }
  async function refresh(quiet) {
    const me = ++run; meter = null; if (!quiet) charts.forEach((c) => c.root.classList.add('busy'));
    try {
      if (session.live && session.link !== 'ok') throw new Error('Geen verbinding');
      const page = only ?? await readPage(), key = JSON.stringify(page); if (me !== run) return;
      if (key !== layout) { build(page.cards); layout = key; }
      try { known = await knownStats(); } catch { /* dan alleen losse metingen */ } if (me !== run) return;
      const ok = await Promise.all(charts.map((c) => fill(c, me))); if (me !== run) return; unsure = ok.filter((x) => !x).length;
      note.textContent = [!session.live && 'Dit is een voorbeeld met nepdata.', !page.cards.length && (only ? only.none ?? 'Er is nog geen meter gekoppeld.' : 'Op de energiepagina in Home Assistant staan geen grafieken.'), page.skipped.length && `Niet te tonen in deze app: ${page.skipped.join(', ')}.`, unsure && 'Niet alles kon worden opgehaald.', !tariffs.list.length && page.cards.some((c) => c.price) && 'Vul bij de instellingen je energieprijzen in om ook de kosten te zien.'].filter(Boolean).join(' ');
    } catch (e) {
      if (me !== run) return; charts.forEach((c) => c.root.classList.remove('busy'));
      note.textContent = only ? 'De gegevens konden niet worden opgehaald. Is er verbinding met Home Assistant?' : e?.code === 'config_not_found' ? 'De energiepagina is niet gevonden in Home Assistant. Is het adres van de pagina veranderd?' : 'De energiepagina kon niet worden opgehaald. Is er verbinding met Home Assistant?';
    }
  }
  // Bij Nu schuift de grafiek mee en komen nieuwe metingen er vanzelf bij.
  function live() {
    if (document.hidden || span !== 'nu' || !session.live || session.link !== 'ok') return;
    for (const c of charts) {
      if (!c.loaded || c.failed || !c.series.length || !c.series.every((s) => s.raw)) continue;
      const len = c.to - c.from, now = Date.now();
      for (const s of c.series) { const p = current(s.id, s.attr), q = s.points.at(-1); if (p && (!q || p.t > q.t)) s.points.push(p); let i = 0; while (s.points[i + 1]?.t <= now - len) i++; if (i) s.points.splice(0, i); if (s.points[0]?.t < now - len) s.points[0] = { t: now - len, v: s.points[0].v }; }
      c.to = now; c.from = now - len; draw(c); label(c); if (only) price(c, run);
    }
  }
  const watch = new ResizeObserver((list) => { for (const x of list) { const c = charts.find((k) => k.plot === x.target); if (c?.loaded) draw(c); } });
  const mark = () => el.querySelectorAll('[data-span]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.span === span)));
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return el.close();
    const t = e.target.closest('[data-tab]'); if (t) return turn(t.dataset.tab);
    const k = e.target.closest('[data-scope]'); if (k) { if (k.getAttribute('aria-pressed') !== 'true') setup(only.scopes[+k.dataset.scope][1]()); return; }
    if (e.target.closest('[data-flip]')) return call('toggle', only.toggle);
    const b = e.target.closest('[data-span]'); if (b) { span = b.dataset.span; at = null; mark(); charts.forEach(label); refresh(); }
    else if (at != null && !e.target.closest('.graph')) point(null);
  });
  function turn(which) { tab = which; el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab))); el.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab; }); if (tab === 'cost') costs.show(); else costs.stop(); }
  prices.onChange(() => { if (!el.open) return; if (tab === 'cost') costs.refresh(); charts.forEach((c) => { c.eur = null; if (c.loaded && !c.failed) price(c, run); }); });
  const tidy = () => { run++; costs.stop(); timers.forEach(clearInterval); timers = []; charts.forEach((c) => c.stop?.()); charts = []; layout = ''; watch.disconnect(); box.replaceChildren(); };
  el.addEventListener('close', () => { if (!el.open) tidy(); }); // deze melding komt iets later: dan kan er al een nieuwe grafiek open zijn
  // Zonder iets: de hele energiepagina. Met { title, cards }: alleen die grafieken. scopes = knoppen om te wisselen.
  // facts = alle losse gegevens onder de grafieken: [titel, [naam, tekst, valt op]].
  const list = el.querySelector('.facts-list'), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); let told = '';
  const tell = () => {
    const t = only?.about?.() ?? ''; if (about.textContent !== t) about.textContent = t;
    const html = (only?.facts?.() ?? []).map(([name, rows]) => `<section><h3>${name}</h3><dl class="vals">${rows.map(([n, v, mark]) => `<div><dt>${n}</dt><dd class="${v == null ? 'none' : mark ? 'mark' : ''}">${esc(v ?? '–')}</dd></div>`).join('')}</dl></section>`).join('');
    if (told !== html) { told = html; list.innerHTML = html; list.hidden = !html; }
  };
  // Stekker die ook geschakeld kan worden.
  const knobs = el.querySelector('.knobs');
  const power = () => { if (only?.knobs) only.knobs(knobs); else knobs.hidden = true; const s = only?.toggle && entities[only.toggle]?.state; flip.hidden = !s; if (!s) return; flip.querySelector('button').setAttribute('aria-checked', String(s === 'on')); flip.querySelector('b').textContent = s === 'on' ? 'Aan' : s === 'off' ? 'Uit' : 'Niet bereikbaar'; };
  subscribe(() => { if (el.open) { power(); if (only?.facts) tell(); } });
  function setup(one) {
    only = one ? { skipped: [], ...one } : null; span = one?.span ?? 'nu'; at = null; layout = ''; mark(); note.textContent = 'Grafieken ophalen…';
    el.querySelector('h2').textContent = one?.title ?? 'Energie'; el.querySelector('.units.two').hidden = !!one; el.querySelector('.units.seven').hidden = one?.cards.length === 0;
    const s = el.querySelector('.scopes'); s.hidden = !one?.scopes; s.replaceChildren(...(one?.scopes ?? []).map(([name], i) => { const b = document.createElement('button'); b.textContent = name; b.dataset.scope = i; b.setAttribute('aria-pressed', String(i === one.scope)); return b; })); s.querySelector('[aria-pressed=true]')?.focus();
    site.hidden = !one?.link; if (one?.link) { site.textContent = one.link.text; site.href = one.link.url; } tell(); flip.querySelector('span').textContent = one?.title ?? ''; flip.querySelector('button').setAttribute('aria-label', one?.title ?? ''); power();
    refresh();
  }
  return { open(one) {
    if (el.open) return; tidy(); turn('use'); el.showModal(); setup(one);
    timers = [setInterval(() => { live(); tell(); }, 3000), setInterval(() => { if (document.hidden || (hours() > 168 && ++turns % 5)) return; refresh(true); if (tab === 'cost') costs.refresh(); }, 12e4)];
  } };
}
