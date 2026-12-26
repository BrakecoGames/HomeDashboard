// Venster van een huishoudelijk apparaat: alle gegevens van nu, en de geschiedenis met beurten en veranderingen.
import { subscribe } from './store.js';
import { APPLIANCES, ROOMS } from './plan.js';
import { kindOf, nameOf, labelOf, textOf, value, exists, now, lasting, moment, past, stretches, turns, activity, charts, has } from './appliances.js';
import { node } from './solarview.js';

const SPANS = [[24, '24 uur'], [168, 'Week'], [720, 'Maand'], [8760, 'Alles']], DAY = 864e5;
const TONE = { in_use: ['#3987e5', 'Draait'], pause: ['#c98500', 'Gepauzeerd'], program_ended: ['#199e70', 'Klaar'] }, toneOf = (s) => TONE[s] ?? (['rinse_hold', 'program_interrupted', 'actionrequired'].includes(s) ? TONE.pause : ['autocleaning', 'run', 'aborting'].includes(s) ? TONE.in_use : s === 'finished' ? TONE.program_ended : null);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function makeAppliance(close, energy) {
  const el = document.createElement('dialog'); el.id = 'appliance'; el.setAttribute('aria-labelledby', 'appliance-title');
  el.innerHTML = `<header><div><small id="appliance-room"></small><h2 id="appliance-title"></h2></div><button class="x" aria-label="Sluiten">${close}</button></header>
    <div class="body"><div class="units two" role="group" aria-label="Onderdeel"><button data-tab="now">Nu</button><button data-tab="past">Geschiedenis</button></div>
    <div data-pane="now" class="pane"><div class="wash-top"><p class="val" id="appliance-state" role="status"></p><p class="sub" id="appliance-sub"></p><div class="bar" role="img" hidden><i></i></div></div>
      <div id="appliance-groups" class="pane"></div><p class="hint" id="appliance-hint"></p></div>
    <div data-pane="past" class="pane"><button class="act" data-charts aria-haspopup="dialog">Grafieken van stroom, water, temperatuur en wasmiddel</button>
      <div class="units four" role="group" aria-label="Periode">${SPANS.map(([h, n]) => `<button data-hours="${h}">${n}</button>`).join('')}</div>
      <p class="keys"></p><div class="strip" role="img"></div>
      <h3 id="appliance-runs"></h3><p class="hint" id="appliance-sum" role="status"></p><ol class="log washes"></ol><h3>Activiteit</h3><ol class="log acts-log"></ol></div></div>`;
  document.body.append(el);
  let app = 'wasmachine', groups = '', tab = 'now', span = 168, data = null, run = 0, timer; const $ = (s) => el.querySelector(s);

  function status() {
    if (!el.open) return; const n = now(app); let gaps = false;
    const list = kindOf(app).groups.map(([title, keys]) => [title, keys.filter((k) => exists(app, k))]).filter(([, keys]) => keys.length), shape = app + JSON.stringify(list);
    if (groups !== shape) { groups = shape; $('#appliance-groups').innerHTML = list.map(([title, keys]) => `<section><h3>${title}</h3><dl class="vals">${keys.map((k) => `<div><dt>${labelOf(app, k)}</dt><dd data-key="${k}"></dd></div>`).join('')}</dl></section>`).join(''); }
    $('#appliance-state').textContent = n.text; $('#appliance-state').className = `val text ${n.alarm ? 'warn' : ''}`;
    $('#appliance-sub').textContent = n.running ? [kindOf(app).F.program && value(app, 'program'), kindOf(app).F.phase && value(app, 'phase'), n.left ? `nog ${lasting(n.left * 6e4)}` : null].filter(Boolean).join(' · ') : '';
    const bar = $('.wash-top .bar'); bar.hidden = n.part == null; if (n.part != null) { bar.firstElementChild.style.width = `${Math.round(n.part * 100)}%`; bar.setAttribute('aria-label', `${Math.round(n.part * 100)} procent klaar`); }
    for (const d of el.querySelectorAll('[data-key]')) { const v = value(app, d.dataset.key); gaps ||= v == null; d.textContent = v ?? '–'; d.classList.toggle('none', v == null); }
    $('#appliance-hint').textContent = gaps ? kindOf(app).hint : '';
  }
  function turn(to) {
    tab = to; for (const b of el.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', String(b.dataset.tab === tab)); for (const p of el.querySelectorAll('[data-pane]')) p.hidden = p.dataset.pane !== tab;
    clearInterval(timer); if (tab === 'past') { load(); timer = setInterval(() => { if (!document.hidden) load(true); }, 6e4); } else status();
  }
  async function load(quiet) {
    const me = ++run; for (const b of el.querySelectorAll('[data-hours]')) b.setAttribute('aria-pressed', String(+b.dataset.hours === span));
    if (!quiet) { data = null; show('Laden…'); }
    let got; try { got = await past(app, span); } catch { got = null; }
    if (me !== run || !el.open || (!got && quiet && data)) return; data = got; show(got ? null : 'De geschiedenis kon niet worden opgehaald.');
  }
  function show(text) {
    const [, one, many] = kindOf(app).runs, runs = data ? turns(app, data) : [], acts = data ? activity(app, data) : [], sum = (k) => runs.reduce((n, w) => n + (w[k] ?? 0), 0);
    // Op 'Alles' begint de balk bij het eerste dat Home Assistant nog weet.
    const first = data && Math.min(...Object.values(data.rows).map((l) => l[0]?.t ?? Infinity)); if (span > 720 && Number.isFinite(first)) data.from = Math.min(first, data.to - DAY);
    strip();
    $('#appliance-sum').textContent = text ?? [runs.length ? `${runs.length} ${runs.length === 1 ? one : many}${sum('energy') ? `, samen ${textOf(app, 'energy', sum('energy'))}` : ''}${sum('water') ? ` en ${textOf(app, 'water', sum('water'))}` : ''}.` : app === 'kookplaat' ? 'Niet gekookt in deze periode.' : `Geen ${many} in deze periode.`, span > 168 && !data.fake ? `Home Assistant bewaart losse beurten ongeveer 10 dagen.${charts(app) ? ' Verder terug zie je het verbruik in de grafieken hierboven.' : ''}` : '', data.fake ? 'Dit is een voorbeeld met nepdata.' : ''].filter(Boolean).join(' ');
    $('.washes').innerHTML = runs.slice(0, 60).map((w) => `<li><i style="background:${w.busy ? TONE.in_use[0] : TONE.program_ended[0]}"></i><b>${esc(kindOf(app).F.program ? textOf(app, 'program', w.program) ?? 'Programma onbekend' : 'Gekookt')}<small>${[w.busy ? 'bezig' : `${w.cut ? 'minstens ' : ''}${lasting(w.to - w.from)}`, ...['temp', 'spin', 'energy', 'water'].map((k) => (w[k] != null ? textOf(app, k, w[k]) : null))].filter(Boolean).map(esc).join(' · ')}</small></b><time>${moment(w.from)}</time></li>`).join('');
    $('.acts-log').innerHTML = acts.slice(0, 60).map((a) => `<li><i style="background:${a.key === 'status' ? toneOf(a.s)?.[0] ?? '#8a857c' : '#8a857c'}"></i><b>${nameOf(app, a.key)}<small>${esc(textOf(app, a.key, a.s))}</small></b><time>${moment(a.t)}</time></li>`).join('') || (data ? '<li class="none">Er is in deze periode niets veranderd.</li>' : '');
  }
  function strip() {
    const box = $('.strip'); box.replaceChildren(); const w = box.clientWidth, h = 56; if (!data || w < 40) return;
    const { from, to } = data, x = (t) => w * (t - from) / (to - from), s = node('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' }, box); node('rect', { x: 0, y: 4, width: w, height: 28, rx: 6, class: 'rail' }, s);
    let n = 0; for (const p of stretches(data)) { const c = toneOf(p.s); if (!c) continue; n++; const r = node('rect', { x: x(p.from), y: 4, width: Math.max(2, x(p.to) - x(p.from)), height: 28, rx: Math.min(4, Math.max(2, x(p.to) - x(p.from)) / 2), fill: c[0] }, s); node('title', {}, r, `${c[1]}: ${moment(p.from)}, ${lasting(p.to - p.from)}`); }
    box.setAttribute('aria-label', `Tijdbalk met ${n} stukken waarin de machine bezig, gepauzeerd of klaar was. Alle beurten staan hieronder in de lijst.`);
    const len = to - from, day = len > 2 * DAY, every = day ? Math.ceil(len / DAY / Math.max(2, Math.floor(w / 62))) : 4, d = new Date(from); d.setHours(0, 0, 0, 0);
    for (; +d < to; day ? d.setDate(d.getDate() + every) : d.setHours(d.getHours() + every)) { const px = x(+d); if (px > 18 && px < w - 18) node('text', { x: px, y: h - 6, 'text-anchor': 'middle' }, s, day || !d.getHours() ? d.toLocaleDateString('nl-NL', len < 8 * DAY ? { weekday: 'short' } : { day: 'numeric', month: 'short' }) : d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })); }
  }
  new ResizeObserver(() => { if (el.open && tab === 'past') strip(); }).observe($('.strip'));
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.x')) return el.close(); const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) turn(b.dataset.tab); else if (b.dataset.hours) { span = +b.dataset.hours; load(); } else if ('charts' in b.dataset) energy.open(charts(app));
  });
  el.addEventListener('close', () => { if (el.open) return; run++; clearInterval(timer); });
  subscribe(status);
  return { open(which) {
    if (el.open || !has(which)) return; app = which; span = 168; const K = kindOf(app);
    $('#appliance-title').textContent = APPLIANCES[app].name; $('#appliance-room').textContent = ROOMS[APPLIANCES[app].room].name; $('#appliance-runs').textContent = K.runs[0]; $('[data-charts]').hidden = !charts(app);
    $('.keys').innerHTML = Object.values(TONE).slice(0, app === 'kookplaat' ? 2 : 3).map(([c, n], i) => `<span><i class="box" style="background:${c}"></i>${(!i && K.busy) || n}</span>`).join('');
    el.showModal(); turn('now'); el.querySelector('.body').scrollTop = 0; } };
}
