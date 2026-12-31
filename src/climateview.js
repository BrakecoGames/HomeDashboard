// Ronde thermostaat (in het kamerpaneel en groot in een venster) met alle standen en de geschiedenis.
import { entities, call, session, subscribe, guardOf } from './store.js';
import { MODE, modeName, titleOf, roomName, doing, busy, choicesOf, limits, history } from './climate.js';
import { node } from './solarview.js';

const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  power: svg('<path d="M12 3v8M6.600 6.600a8 8 0 1 0 10.800 0"/>'),
  flame: svg('<path d="M12 3c.5 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2 .9-3.500 2-4.700.3 1.500 1 2.200 1.800 2.500C10 9 10.500 5.500 12 3Z"/>'),
  snow: svg('<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>'),
  drop: svg('<path d="M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11ZM9.800 16l4.400-4.400M10 12h.01M14 15.600h.01"/>'),
  fan: svg('<circle cx="12" cy="12" r="1.600"/><path d="M12 10.400c-2.500-2-2.500-6.900.6-6.900 3 0 3 3.900.6 6.900M13.600 12c2-2.500 6.900-2.500 6.900.6 0 3-3.900 3-6.900.6M12 13.600c2.500 2 2.500 6.900-.6 6.900-3 0-3-3.900-.6-6.900M10.400 12c-2 2.500-6.900 2.500-6.900-.6 0-3 3.900-3 6.900-.6"/>'),
  auto: svg('<path d="M4 12a8 8 0 0 1 13.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.600L4 15.500M4 20v-4.500h4.500"/>'),
  updown: svg('<path d="M12 4v16M8.500 7.500 12 4l3.500 3.500M8.500 16.500 12 20l3.500-3.500"/>'), sides: svg('<path d="M4 12h16M7.500 8.500 4 12l3.500 3.500M16.500 8.500 20 12l-3.500 3.500"/>'),
  lock: svg('<rect x="5.500" y="11" width="13" height="9" rx="2"/><path d="M8.500 11V7.500a3.500 3.500 0 0 1 7 0V11"/>'),
  star: svg('<path d="m12 4 2.400 5 5.600.700-4 3.900 1 5.400-5-2.700L7 19l1-5.400-4-3.900 5.600-.7L12 4Z"/>'), temp: svg('<path d="M14 14.500V5a2 2 0 1 0-4 0v9.500a4 4 0 1 0 4 0Z"/>'), next: svg('<path d="m9 6 6 6-6 6"/>'),
};
const nl = (v, n = 1) => (v == null ? '–' : Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n }));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------------------------------------------------------------- de ronde schaal
const CX = 120, CY = 114, R = 96, at = (v) => { const a = (135 + v) * Math.PI / 180; return [CX + R * Math.cos(a), CY + R * Math.sin(a)]; };
const ARC = (() => { const [a, b] = at(0), [c, d] = at(270); return `M${a.toFixed(2)},${b.toFixed(2)}A${R},${R} 0 1 1 ${c.toFixed(2)},${d.toFixed(2)}`; })();
let drag = null;

export const dialHtml = (id, big) => `<div class="dial" data-dial="${id}">
  ${big ? '' : `<button class="dial-head" data-climate="${id}" aria-haspopup="dialog"><b>${titleOf(id)}</b><span>Meer${I.next}</span></button>`}
  <div class="dial-face"><svg viewBox="0 0 240 200" aria-hidden="true"><path class="track" d="${ARC}"/><path class="fill" d="${ARC}" pathLength="270"/><circle class="now" r="3.500"/><circle class="knob" r="9"/></svg>
    <${big ? 'div' : `button data-climate="${id}" aria-haspopup="dialog"`} class="dial-mid"><span class="does"></span><span class="set"></span><span class="is"></span></${big ? 'div' : 'button'}>
    <svg class="grip" viewBox="0 0 240 200" tabindex="0" role="slider" aria-label="${titleOf(id)}, gewenste temperatuur"><path class="ring" d="${ARC}"/></svg>
    <div class="dial-step"><button data-temp="${id}" data-step="-0.5" aria-label="Kouder">−</button><button data-temp="${id}" data-step="0.5" aria-label="Warmer">+</button></div></div>
  <div class="modes" role="group" aria-label="Modus"></div>
  <div class="guard" hidden>${I.lock}<span>Kinderslot<small>Blokkeert de knoppen op de radiator (LC)</small></span><b></b><button class="switch" role="switch" data-guard="${guardOf(id)}" aria-label="Kinderslot"></button></div></div>`;

function paint(el) {
  const id = el.dataset.dial, e = entities[id]; if (!e) return;
  const a = e.attributes, { min, max } = limits(a), $ = (s) => el.querySelector(s), set = drag?.el === el ? drag.value : a.temperature ?? null;
  const pos = (v) => 270 * Math.max(0, Math.min(1, (v - min) / (max - min))), color = MODE[e.state]?.[1] ?? MODE.auto[1];
  el.style.setProperty('--tone', color); el.classList.toggle('off', e.state === 'off');
  // Verwarmen vult vanaf koud, koelen vanaf warm; bij andere standen telt alleen het punt.
  const p = set == null ? 0 : pos(set), fill = $('.fill'), from = e.state === 'cool' ? p : 0, len = set == null || !['heat', 'cool'].includes(e.state) ? 0 : e.state === 'cool' ? 270 - p : p;
  fill.style.display = len > 0.5 ? '' : 'none'; fill.setAttribute('stroke-dasharray', `${len} 400`); fill.setAttribute('stroke-dashoffset', -from);
  for (const [s, v] of [['.knob', set], ['.now', a.current_temperature]]) { const c = $(s); c.style.display = v == null ? 'none' : ''; if (v != null) { const [x, y] = at(pos(v)); c.setAttribute('cx', x); c.setAttribute('cy', y); } }
  $('.does').textContent = doing(e);
  const [whole, part] = nl(set).split(','), text = set == null ? '<b>–</b>' : `<b>${whole}</b><i><small>°C</small><small>,${part}</small></i>`; if ($('.set').shown !== text) $('.set').innerHTML = $('.set').shown = text;
  const now = a.current_temperature == null ? '' : `${I.temp}${nl(a.current_temperature, a.current_temperature % 1 ? 1 : 0)} °C`; if ($('.is').shown !== now) $('.is').innerHTML = $('.is').shown = now;
  const mid = $('button.dial-mid'); mid?.setAttribute('aria-label', `${titleOf(id)}: ${doing(e)}, ingesteld op ${nl(set)} graden${a.current_temperature == null ? '' : `, nu ${nl(a.current_temperature)} graden`}. Meer bekijken`);
  const grip = $('.grip'); for (const [k, v] of [['valuemin', min], ['valuemax', max], ['valuenow', set ?? min], ['valuetext', set == null ? 'Niet ingesteld' : `${nl(set)} graden`]]) grip.setAttribute(`aria-${k}`, v);
  grip.classList.toggle('none', set == null); el.querySelectorAll('[data-temp]').forEach((b) => { b.disabled = set == null; });
  const modes = $('.modes'), list = a.hvac_modes ?? [], key = list.join();
  if (modes.shown !== key) { modes.shown = key; modes.hidden = list.length < 2; modes.innerHTML = list.map((m) => `<button data-hvac="${esc(m)}" aria-label="${esc(modeName(m))}" title="${esc(modeName(m))}">${I[MODE[m]?.[2]] ?? I.auto}</button>`).join(''); }
  const g = entities[guardOf(id)], row = $('.guard'), sw = row.querySelector('button'), known = ['on', 'off'].includes(g?.state); row.hidden = !g;
  if (g) { row.querySelector('b').textContent = known ? (g.state === 'on' ? 'Aan' : 'Uit') : 'Niet bereikbaar'; sw.setAttribute('aria-checked', String(g.state === 'on')); sw.disabled = !known; }
  modes.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hvac === e.state)));
}
export const paintDials = (root) => root.querySelectorAll('[data-dial]').forEach(paint);

// Slepen over de ring en de pijltjestoetsen. Pas bij loslaten gaat er één opdracht naar Home Assistant.
export function bindDials(root) {
  const read = (e) => {
    const b = drag.el.querySelector('.grip').getBoundingClientRect(), k = 240 / b.width, x = (e.clientX - b.left) * k - CX, y = (e.clientY - b.top) * k - CY;
    let v = (Math.atan2(y, x) * 180 / Math.PI - 135 + 720) % 360; if (v > 270) v = v > 315 ? 0 : 270;
    if (drag.turn != null && Math.abs(v - drag.turn) > 150) return; // niet over de opening onderin springen
    drag.turn = v; const { min, max, step } = drag.range, to = Math.round((min + (max - min) * v / 270) / step) * step; drag.value = Math.min(max, Math.max(min, +to.toFixed(2))); paint(drag.el);
  };
  root.addEventListener('pointerdown', (e) => {
    const ring = e.target.closest('.ring'), el = ring?.closest('[data-dial]'); if (!el || drag || (e.pointerType === 'mouse' && e.button)) return;
    const a = entities[el.dataset.dial]?.attributes; if (a?.temperature == null) return;
    drag = { el, id: e.pointerId, value: a.temperature, was: a.temperature, range: limits(a), turn: null }; ring.setPointerCapture(e.pointerId); read(e);
  });
  root.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id && root.contains(drag.el)) read(e); });
  const end = (e, keep) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (keep && d.el.isConnected && d.value !== d.was) call('set_temperature', d.el.dataset.dial, { temperature: d.value }); if (d.el.isConnected) paint(d.el); };
  root.addEventListener('pointerup', (e) => end(e, true)); root.addEventListener('pointercancel', (e) => end(e, false));
  root.addEventListener('touchstart', (e) => { if (e.target.closest('.ring')) e.preventDefault(); }, { passive: false }); // het paneel schuift dan niet mee
  root.addEventListener('keydown', (e) => {
    const g = e.target.closest('.grip'), way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!g || !way) return; e.preventDefault();
    const id = g.closest('[data-dial]').dataset.dial, a = entities[id].attributes, { min, max, step } = limits(a); if (a.temperature != null) call('set_temperature', id, { temperature: Math.min(max, Math.max(min, a.temperature + way * step)) });
  });
  root.addEventListener('click', (e) => { const s = e.target.closest('[data-guard]'); if (s) return call('toggle', s.dataset.guard); const b = e.target.closest('[data-hvac]'); if (b && b.getAttribute('aria-pressed') !== 'true') call('set_hvac_mode', b.closest('[data-dial]').dataset.dial, { hvac_mode: b.dataset.hvac }); });
}

// ---------------------------------------------------------------- het venster
const SPANS = [[24, '24 uur'], [72, '3 dagen'], [168, 'Week'], [720, 'Maand'], [8760, 'Jaar'], [Infinity, 'Alles']], DAY = 864e5;
const hm = { hour: '2-digit', minute: '2-digit' };
export function makeClimate(close) {
  const el = document.createElement('dialog'); el.id = 'climate'; el.setAttribute('aria-labelledby', 'climate-title'); document.body.append(el);
  let id = null, tab = 'use', span = 24, data = null, failed = false, run = 0, timer, pick = null, frame = null;
  const $ = (s) => el.querySelector(s);
  const stamp = (t) => { const d = new Date(t); if (data?.step >= DAY) return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }); const today = d.toDateString() === new Date().toDateString(); return `${today ? '' : `${d.toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' })} `}${d.toLocaleTimeString('nl-NL', hm)}`; };

  function build() {
    el.innerHTML = `<header><div><small>${esc(roomName(id))}</small><h2 id="climate-title">${titleOf(id)}</h2></div><button class="x" aria-label="Sluiten">${close}</button></header>
      <div class="body"><div class="units two" role="group" aria-label="Onderdeel"><button data-tab="use">Bedienen</button><button data-tab="past">Geschiedenis</button></div>
      <div data-pane="use">${dialHtml(id, true)}<div class="tiles"></div><p class="hint" id="climate-gone" role="status"></p></div>
      <div data-pane="past" class="pane"><div class="units six" role="group" aria-label="Periode">${SPANS.map(([h, n]) => `<button data-hours="${h}">${n}</button>`).join('')}</div>
        <p class="keys"><span><i style="background:var(--is)"></i>Gemeten</span><span data-set><i style="background:var(--want)"></i>Ingesteld</span><span id="climate-shade"></span></p>
        <div class="plot" tabindex="0" role="group" aria-label="Grafiek van de temperatuur. Gebruik de pijltjestoetsen om waarden te lezen."></div>
        <p class="hint" id="climate-read" role="status"></p><h3>Activiteit</h3><ol class="log"></ol>
        <details><summary>Temperaturen als lijst bekijken</summary><table><tbody></tbody></table></details></div></div>`;
    turn(tab); new ResizeObserver(() => { if (el.open && tab === 'past') draw(); }).observe($('.plot'));
  }
  function turn(to) {
    tab = to; el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === tab))); el.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
    clearInterval(timer); if (tab === 'past') { load(); timer = setInterval(() => { if (!document.hidden) load(true); }, 6e4); }
  }
  function status() {
    if (!el.open) return; const e = entities[id];
    $('#climate-gone').textContent = e ? '' : 'Dit apparaat is nu niet bereikbaar.'; $('.dial').hidden = $('.tiles').hidden = !e; if (!e) return;
    paintDials(el); const a = e.attributes, box = $('.tiles'), list = choicesOf(a), key = JSON.stringify(list.map((c) => a[c.list]));
    if (box.shown !== key) {
      box.shown = key;
      box.innerHTML = list.map((c) => `<label class="tile">${I[c.icon]}<span><small>${c.name}</small><b></b></span><select data-choice="${c.key}" aria-label="${c.name}" ${a[c.list]?.length ? '' : 'disabled'}>${(a[c.list] ?? []).map((v) => `<option value="${esc(v)}">${esc(c.text(v))}</option>`).join('')}</select></label>`).join('');
    }
    for (const c of list) { // een lijst die openstaat, niet verzetten
      const s = box.querySelector(`[data-choice="${c.key}"]`), v = c.key === 'hvac_mode' ? e.state : a[c.key], has = a[c.list]?.length;
      s.closest('.tile').querySelector('b').textContent = v != null && v !== '' ? c.text(v) : has ? 'Kies' : 'Geen standen gemeld'; if (document.activeElement !== s || s.value !== v) s.value = v ?? '';
    }
  }

  async function load(quiet) {
    const me = ++run; el.querySelectorAll('[data-hours]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.hours === span)));
    if (!quiet) { data = null; pick = null; failed = false; $('.plot').classList.add('busy'); draw(); }
    let got; try { got = await history(id, span); } catch { got = null; }
    if (me !== run || !el.open) return; $('.plot').classList.remove('busy'); if (!got && quiet && data) return;
    data = got; failed = !got; draw(); log(); table();
  }
  const row = (t) => { let hit = null; for (const r of data.rows) { if (r.t > t) break; hit = r; } return hit; };
  function draw() {
    const plot = $('.plot'); plot.replaceChildren(); frame = null; const rows = data?.rows ?? [], all = rows.flatMap((r) => [r.temp, r.set]).filter((v) => v != null);
    if (!all.length) { const p = document.createElement('p'); p.textContent = failed ? 'De geschiedenis kon niet worden opgehaald.' : data ? 'Home Assistant heeft over deze periode geen temperaturen bewaard.' : 'Laden…'; plot.append(p); say(); return; }
    const w = plot.clientWidth, h = plot.clientHeight, l = 40, r = 8, t = 22, b = 24, iw = w - l - r, ih = h - t - b; if (iw < 20) return;
    const spread = Math.max(...all) - Math.min(...all), step = [0.5, 1, 2, 5, 10].find((s) => spread / s <= 5) ?? 20, lo = Math.floor(Math.min(...all) / step - 0.2) * step, hi = Math.ceil(Math.max(...all) / step + 0.2) * step;
    const x = (d) => l + iw * (d - data.from) / (data.to - data.from), y = (v) => t + ih * (hi - v) / (hi - lo);
    const s = node('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' }, plot); node('text', { x: 0, y: 11 }, s, '°C');
    // Vlak onder de gemeten lijn zolang het apparaat werkt, met een lijn in stappen: de waarde geldt tot de volgende meting.
    const used = new Set(), until = (i) => rows[i + 1]?.t ?? data.to; let i = 0;
    while (i < rows.length) {
      const m = rows[i].temp == null ? null : busy(rows[i].mode, rows[i].action); if (!m) { i++; continue; }
      let d = `M${x(rows[i].t).toFixed(1)},${y(lo)}`; const start = i;
      while (i < rows.length && rows[i].temp != null && busy(rows[i].mode, rows[i].action) === m) { d += `V${y(rows[i].temp).toFixed(1)}H${x(until(i)).toFixed(1)}`; i++; }
      if (i > start) { used.add(m); node('path', { d: `${d}V${y(lo)}Z`, fill: MODE[m]?.[1] ?? MODE.auto[1], class: 'shade' }, s); }
    }
    for (let v = lo; v <= hi + step / 2; v += step) { node('line', { x1: l, x2: w - r, y1: y(v), y2: y(v), class: v === lo ? 'base' : 'grid' }, s); node('text', { x: l - 7, y: y(v) + 4, 'text-anchor': 'end' }, s, nl(v, step < 1 ? 1 : 0)); }
    if (data.long) { // dagen, of bij een lange periode maanden
      const len = data.to - data.from, most = Math.max(2, Math.floor(iw / 56)), far = len > 100 * DAY, n = far ? [1, 2, 3, 4, 6].find((k) => len / DAY / 30.4 / k <= most) ?? 12 : Math.ceil(len / DAY / most), a = new Date(data.from); let k = 0;
      for (let d = far ? new Date(a.getFullYear(), a.getMonth(), 1) : new Date(a.getFullYear(), a.getMonth(), a.getDate()); +d < data.to; d = far ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        const px = x(+d), yes = far ? d.getMonth() % n === 0 : k++ % n === 0; if (yes && px > l + 14 && px < w - r - 16) node('text', { x: px, y: h - 6, 'text-anchor': 'middle' }, s, far && !d.getMonth() ? String(d.getFullYear()) : d.toLocaleDateString('nl-NL', far ? { month: 'short' } : { day: 'numeric', month: 'short' }));
      }
    } else {
    const every = span === 24 ? 4 * 36e5 : DAY, d0 = new Date(data.from); d0.setHours(0, 0, 0, 0);
    for (const d = d0; +d < data.to; every === DAY ? d.setDate(d.getDate() + 1) : d.setHours(d.getHours() + 4)) { const px = x(+d); if (px > l + 14 && px < w - r - 16) node('text', { x: px, y: h - 6, 'text-anchor': 'middle' }, s, every === DAY || !d.getHours() ? d.toLocaleDateString('nl-NL', span === 168 ? { weekday: 'short' } : { day: 'numeric', month: 'short' }) : d.toLocaleTimeString('nl-NL', hm)); }
    }
    for (const [k, c] of [['set', '--want'], ['temp', '--is']]) { let d = '', open = false; rows.forEach((p, n) => { if (p[k] == null) { open = false; return; } if (data.long) { d += `${open ? 'L' : 'M'}${x((p.t + until(n)) / 2).toFixed(1)},${y(p[k]).toFixed(1)}`; open = true; return; } d += open ? `V${y(p[k]).toFixed(1)}` : `M${x(p.t).toFixed(1)},${y(p[k]).toFixed(1)}`; d += `H${x(until(n)).toFixed(1)}`; open = true; }); node('path', { d, class: 'line', style: `stroke:var(${c})` }, s); }
    $('#climate-shade').innerHTML = [...used].map((m) => `<span><i class="box" style="background:${MODE[m]?.[1] ?? MODE.auto[1]}"></i>${esc(modeName(m))}</span>`).join(' ');
    frame = { l, iw, x, cross: node('line', { class: 'cross', y1: t, y2: h - b, visibility: 'hidden' }, s) }; say();
  }
  function say() {
    const out = $('#climate-read'), r = pick != null && frame ? row(pick) : null;
    if (frame) { frame.cross.setAttribute('visibility', r ? 'visible' : 'hidden'); if (r) for (const k of ['x1', 'x2']) frame.cross.setAttribute(k, frame.x(pick)); }
    if (data?.long) { out.textContent = r ? `${stamp(r.t)}: ${r.temp == null ? 'geen gegevens' : `gemiddeld ${nl(r.temp)}°`}` : frame ? `Tik op de grafiek voor de waarde.${data.source ? ` Gemeten door ${data.source}.` : ''}${data.fake ? ' Dit is een voorbeeld met nepdata.' : ''}` : ''; return; }
    out.textContent = r ? `${stamp(pick)}: ${r.mode == null ? 'niet bereikbaar' : `gemeten ${nl(r.temp)}°, ingesteld ${nl(r.set)}°, ${modeName(r.mode).toLowerCase()}`}` : frame ? `Tik op de grafiek voor de waarde.${data.fake ? ' Dit is een voorbeeld met nepdata.' : ''}` : '';
  }
  function log() {
    el.querySelector('[data-set]').hidden = !!data?.long; if (data?.long) { $('.log').innerHTML = '<li class="none">Home Assistant bewaart de standen maar kort. Kies Week of korter om ze te zien.</li>'; return; }
    const rows = data?.rows ?? [], list = []; rows.forEach((r, i) => { if (i && r.mode !== rows[i - 1].mode) list.push(r); });
    $('.log').innerHTML = list.reverse().slice(0, 40).map((r) => `<li><i style="background:${MODE[r.mode]?.[1] ?? MODE.off[1]}"></i><b>${r.mode == null ? 'Niet bereikbaar' : esc(modeName(r.mode))}</b><time>${stamp(r.t)}</time></li>`).join('') || `<li class="none">${data ? 'De stand is in deze periode niet veranderd.' : ''}</li>`;
  }
  function table() {
    const body = $('tbody'); body.replaceChildren(); $('details').hidden = !data?.rows.length; if (!data) return;
    const step = (data.to - data.from) / 24; for (let t = data.to; t > data.from; t -= step) { const r = row(t); if (!r || r.temp == null) continue; const tr = body.insertRow(); tr.insertCell().textContent = stamp(t); tr.insertCell().textContent = data.long ? `${nl(r.temp)}°` : `${nl(r.temp)}° (ingesteld ${nl(r.set)}°)`; }
  }
  const aim = (e) => { if (!frame || !e.target.closest('.plot') || (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons)) return; const f = (e.clientX - $('.plot').getBoundingClientRect().left - frame.l) / frame.iw; pick = data.from + Math.max(0, Math.min(1, f)) * (data.to - data.from); say(); };
  el.addEventListener('pointerdown', aim); el.addEventListener('pointermove', aim);
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !frame || !e.target.closest('.plot')) return; e.preventDefault(); pick = Math.max(data.from, Math.min(data.to, (pick ?? data.to) + d * (data.to - data.from) / 96)); say(); });
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return el.close(); const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) turn(b.dataset.tab); else if (b.dataset.hours) { span = +b.dataset.hours; load(); } else if (b.dataset.temp) nudge(b);
  });
  el.addEventListener('change', (e) => { const c = choicesOf(entities[id]?.attributes ?? {}).find((x) => x.key === e.target.dataset.choice); if (c) { const v = e.target.value; e.target.blur(); call(c.service, id, { [c.key]: v }); status(); } });
  el.addEventListener('close', () => { if (el.open) return; run++; clearInterval(timer); });
  bindDials(el); subscribe(status);
  return { open(to) { if (el.open || !entities[to]) return; clearInterval(timer); id = to; tab = 'use'; span = 24; data = null; build(); el.showModal(); status(); el.querySelector('.body').scrollTop = 0; } };
}
export function nudge(b) { // de knoppen min en plus
  const a = entities[b.dataset.temp]?.attributes; if (!a) return;
  const { min, max } = limits(a), step = Math.max(0.5, a.target_temp_step ?? 0.5) * Math.sign(+b.dataset.step), to = (a.temperature ?? a.current_temperature ?? 20) + step;
  call('set_temperature', b.dataset.temp, { temperature: Math.min(max, Math.max(min, Math.round(to * 2) / 2)) });
}
