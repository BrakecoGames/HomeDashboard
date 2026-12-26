// Tabblad Kosten in het energievenster: wat stroom, gas en water kosten per dag, week, maand of jaar.
import { load, tariffs, timeline, activeAt, euro, GROUPS, PARTS } from './tariffs.js';
import { loadTariffs } from './ha.js';
import { range, title, since } from './solar.js';
import { node, scale, OPEN } from './solarview.js';

const UNITS = [['day', 'Dag'], ['week', 'Week'], ['month', 'Maand'], ['year', 'Jaar'], ['all', 'Alles']];
const nl = (v, n) => Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });
export { euro };
const KEYS = Object.keys(GROUPS);

export function makeCosts(root, edit) {
  root.innerHTML = `<div class="units five" role="group" aria-label="Periode van de kosten">${UNITS.map(([k, n]) => `<button data-cost="${k}">${n}</button>`).join('')}</div>
    <div class="when"><button data-step="-1" aria-label="Vorige periode">‹</button><b id="cost-when" aria-live="polite"></b><button data-step="1" aria-label="Volgende periode">›</button></div>
    <div class="sum"><p><span id="cost-total"></span><small id="cost-what"></small></p></div>
    <div class="plot costs" tabindex="0" role="group" aria-label="Grafiek van de kosten. Gebruik de pijltjestoetsen om bedragen te lezen."></div>
    <div class="keys"></div><div class="read"><p id="cost-read"></p><button class="act" data-into hidden></button></div>
    <table id="cost-parts"><tbody></tbody></table>
    <p class="hint" id="cost-note" role="status"></p><button class="act" data-prices></button>
    <details><summary>Als lijst bekijken</summary><table id="cost-list"><thead></thead><tbody></tbody></table></details>`;
  const $ = (s) => root.querySelector(s), plot = $('.plot'), details = $('details'); let unit = 'month', at = new Date(), span, data = null, xs = [], pick = -1, run = 0;
  const used = () => KEYS.filter((k) => data?.groups[k] != null);

  async function fetch(quiet) {
    span = range(unit, at); const me = ++run; if (!quiet) { pick = -1; plot.classList.add('busy'); }
    root.querySelectorAll('[data-cost]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cost === unit)));
    $('#cost-when').textContent = title(unit, span); $('[data-step="1"]').disabled = span[1] > new Date(); $('[data-step="-1"]').disabled = unit === 'all'; if (!quiet) read();
    let got, fail; try { await loadTariffs(); got = await load(unit, span); } catch { fail = true; }
    if (me !== run) return; plot.classList.remove('busy'); if (fail && quiet) return;
    data = got ?? null; if (unit === 'all' && data?.first) $('#cost-when').textContent = since(data.first); draw(); read(); parts(); list();
    const none = !tariffs.list.length; $('[data-prices]').textContent = none ? 'Prijzen invullen' : 'Prijzen aanpassen';
    $('#cost-note').textContent = fail ? 'De kosten konden niet worden opgehaald. Is er verbinding met Home Assistant?' : [data.fake && 'Dit is een voorbeeld met nepverbruik.',
      none ? 'Vul eerst je leverancier en prijzen in. Dan rekent de app de kosten uit.' : !data.any ? 'Home Assistant heeft over deze periode geen verbruik bewaard.' : [data.gap && 'Voor een deel van deze periode is geen leverancier ingevuld. Dat verbruik telt niet mee.', data.missing.length && `Geen prijs ingevuld voor ${data.missing.join(' en ')}: dat telt niet mee.`, !data.split && 'Normaal en dal zijn niet apart gemeten. Alles is gerekend tegen het normale tarief.', data.total != null && 'Alleen verbruik, zonder vaste kosten.'].filter(Boolean).join(' ')].filter(Boolean).join(' ');
  }

  // Gestapelde staven; wat je terugkrijgt voor stroom staat onder nul.
  function draw() {
    plot.replaceChildren(); xs = []; plot.hidden = data?.total == null; $('.keys').replaceChildren(); if (plot.hidden) return;
    const w = plot.clientWidth, h = plot.clientHeight, l = 46, r = 6, t = 22, b = 24, iw = w - l - r, ih = h - t - b, keys = used(), rows = data.bars; if (iw < 20) return;
    const side = (x, s) => keys.reduce((n, k) => n + Math.max(0, s * (x.groups[k] ?? 0)), 0), hi = Math.max(0, ...rows.map((x) => side(x, 1))), lo = Math.max(0, ...rows.map((x) => side(x, -1)));
    const { step } = scale(hi + lo), y1 = Math.max(step, Math.ceil(hi / step - 1e-9) * step), y0 = -Math.ceil(lo / step - 1e-9) * step, y = (v) => t + ih * (y1 - v) / (y1 - y0), dec = step >= 1 && step % 1 === 0 ? 0 : 2;
    const svg = node('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' }, plot); node('text', { x: 0, y: 11 }, svg, 'euro');
    for (let v = y0; v <= y1 + step / 2; v += step) { const z = Math.abs(v) < step / 1e3; node('line', { x1: l, x2: w - r, y1: y(v), y2: y(v), class: z ? 'base' : 'grid' }, svg); node('text', { x: l - 7, y: y(v) + 4, 'text-anchor': 'end' }, svg, nl(z ? 0 : v, dec)); }
    const band = iw / rows.length, bw = Math.min(28, Math.max(2, band - 2)), every = unit === 'month' ? 7 : unit === 'day' ? 6 : unit === 'all' ? Math.ceil(36 / band) : 1;
    rows.forEach((x, i) => {
      const cx = l + band * (i + 0.5), g = node('g', { class: 'stack', 'data-i': i }, svg); let up = 0, down = 0;
      for (const k of keys) {
        const v = x.groups[k] ?? 0; if (!v) continue; const from = v > 0 ? up : down, to = from + v; if (v > 0) up = to; else down = to;
        const top = y(Math.max(from, to)), hh = y(Math.min(from, to)) - top, gap = from && hh > 3 ? 2 : 0;
        node('rect', { x: cx - bw / 2, y: v < 0 ? top + gap : top, width: bw, height: Math.max(0.5, hh - gap), rx: Math.min(2, bw / 2), fill: GROUPS[k][1] }, g);
      }
      if (i % every === 0) node('text', { x: cx, y: h - 6, 'text-anchor': 'middle' }, svg, x.tick); xs.push(cx);
    });
    if (keys.length > 1) $('.keys').replaceChildren(...keys.map((k) => { const s = document.createElement('span'), i = document.createElement('i'); i.style.background = GROUPS[k][1]; s.append(i, GROUPS[k][0]); return s; }));
    mark();
  }
  const mark = () => { plot.classList.toggle('picked', pick >= 0); plot.querySelectorAll('.stack').forEach((g) => g.classList.toggle('on', +g.dataset.i === pick)); };
  const into = (p) => p?.into ?? (unit === 'year' ? 'month' : 'day');
  function read() {
    const p = pick >= 0 ? data?.bars[pick] : null, out = $('#cost-read'), go = $('[data-into]');
    $('#cost-total').textContent = data?.total == null ? '–' : euro(data.total); $('#cost-what').textContent = data?.total < 0 ? 'terug' : 'in deze periode';
    out.replaceChildren(); if (p) { const b = document.createElement('b'); b.textContent = p.total == null ? 'Geen gegevens' : euro(p.total); out.append(b, ` ${p.name}`); } else if (data?.total != null) out.textContent = 'Tik op een staaf voor het bedrag.';
    go.hidden = !p || unit === 'day' || p.total == null; go.textContent = OPEN[into(p)]; root.querySelector('.read').hidden = data?.total == null; parts();
  }
  // Verbruik en bedrag per onderdeel, van de hele periode of van de aangewezen staaf.
  function parts() {
    const from = (pick >= 0 ? data?.bars[pick] : data)?.parts ?? {}, body = $('#cost-parts tbody'); body.replaceChildren();
    for (const [k, [name, u]] of Object.entries(PARTS)) { const p = from[k]; if (!p || (!p.v && k.startsWith('back'))) continue; const tr = body.insertRow(), liter = k === 'water' && p.v < 10; tr.insertCell().textContent = name; tr.insertCell().textContent = liter ? `${nl(p.v * 1000, 0)} liter` : `${nl(p.v, p.v < 100 ? 2 : 0)} ${u}`; tr.insertCell().textContent = p.eur == null ? 'geen prijs' : euro(p.eur); }
  }
  function list() {
    const keys = used(), head = $('#cost-list thead'), body = $('#cost-list tbody'); head.replaceChildren(); body.replaceChildren(); details.hidden = !keys.length; if (!keys.length) return;
    const tr = head.insertRow(); for (const x of ['', ...keys.map((k) => GROUPS[k][0]), 'Totaal']) { const th = document.createElement('th'); th.textContent = x; tr.append(th); }
    for (const x of data.bars) if (x.total != null) { const row = body.insertRow(); row.insertCell().textContent = unit === 'day' || unit === 'all' ? x.name : unit === 'year' ? x.at.toLocaleDateString('nl-NL', { month: 'long' }) : x.at.toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric' }); for (const k of keys) row.insertCell().textContent = x.groups[k] == null ? '–' : euro(x.groups[k]); row.insertCell().textContent = euro(x.total); }
  }
  function choose(i) { if (!xs.length) return; pick = Math.max(0, Math.min(xs.length - 1, i)); mark(); read(); }
  const aim = (e) => { if (!xs.length || (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons)) return; const x = e.clientX - plot.getBoundingClientRect().left; choose(xs.reduce((best, v, i) => (Math.abs(v - x) < Math.abs(xs[best] - x) ? i : best), 0)); };
  plot.addEventListener('pointerdown', aim); plot.addEventListener('pointermove', aim);
  plot.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); choose(pick < 0 ? (d > 0 ? 0 : xs.length - 1) : pick + d); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const now = new Date();
    if (b.dataset.cost) { if (!(now >= span[0] && now < span[1])) at = span[0]; else at = now; unit = b.dataset.cost; fetch(); }
    else if (b.dataset.step) { at = range(unit, span[0], +b.dataset.step)[0]; fetch(); }
    else if ('into' in b.dataset) { const p = data.bars[pick]; at = p.at; unit = into(p); fetch(); }
    else if ('prices' in b.dataset) edit(activeAt(timeline(), Math.min(now, span[1] - 1))?.id ?? tariffs.list.at(-1)?.id);
  });
  new ResizeObserver(() => { if (data && root.isConnected && plot.clientWidth) draw(); }).observe(root);
  return { show() { unit = 'month'; at = new Date(); data = null; details.open = false; draw(); fetch(); }, refresh: (quiet = true) => fetch(quiet), stop() { run++; } };
}
