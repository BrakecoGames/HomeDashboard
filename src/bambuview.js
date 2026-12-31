// Venster van de 3D-printer: camera, printopdracht, temperaturen en het filament in elke AMS. Alleen uitlezen.
import { subscribe, session, hooks, still } from './store.js';
import { hasBambu, job, tiles, boxes, details, since, span, at, cameraId, bambuCharts } from './bambu.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = { nozzle: icon('<path d="M7 4h10v6l-3.500 4h-3L7 10ZM12 17v3"/>'), bed: icon('<path d="M4 18h16M8 14c-2-2 2-4 0-7M12 14c-2-2 2-4 0-7M16 14c-2-2 2-4 0-7"/>'), layer: icon('<path d="m12 4 8 4.500-8 4.500-8-4.500ZM4 13l8 4.500 8-4.500"/>'), tray: icon('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.500"/><path d="M20 12v7"/>') };
const TILES = [['nozzle', 'Nozzle'], ['bed', 'Printbed'], ['layer', 'Huidige laag'], ['tray', 'Filament']], PAUSE = 1000, RETRY = 4000, TIMEOUT = 15000;

export function makeBambu(close, energy) {
  const el = document.createElement('dialog'); el.id = 'bambu'; el.setAttribute('aria-labelledby', 'bambu-title');
  el.innerHTML = `<header><div><small>Bambu Lab</small><h2 id="bambu-title">3D-printer</h2></div><button class="x" aria-label="Sluiten">${close}</button></header>
    <div class="body"><div class="halves"><div class="col"><div class="view"></div><p class="view-note sub"></p><p class="print-name"></p></div>
    <div class="col"><div class="wash-top"><p class="val text" role="status"></p><p class="sub stage"></p></div><div class="job"><div class="bar" role="img"><i></i></div><p class="between"><span class="done"></span><span class="ready"></span></p></div>
    <div class="tiles">${TILES.map(([k, n]) => `<div class="tile">${I[k]}<span><b>${n}</b><small data-key="${k}"></small></span></div>`).join('')}</div></div></div>
    <div class="ams"></div><div class="facts-list"></div><button class="act" data-charts aria-haspopup="dialog">Bekijk de grafieken</button></div>`;
  document.body.append(el); const $ = (s) => el.querySelector(s), view = $('.view'); let shown = {}, timer, clock, run = 0;
  const put = (key, node, html) => { if (shown[key] !== html) { shown[key] = html; node.innerHTML = html; } }, note = (s) => { if ($('.view-note').textContent !== s) $('.view-note').textContent = s; };

  // Losse beelden, ongeveer één per seconde: zo levert deze printer ze zelf ook. Alleen zolang het venster open en in beeld is.
  const next = (wait) => { clearTimeout(timer); timer = setTimeout(load, wait); };
  function load() {
    if (!el.open || document.hidden) return; const url = still(cameraId()), me = ++run;
    if (!url) { view.replaceChildren(); view.classList.add('off'); note(!session.live ? 'Dit is de demo. Na het koppelen zie je hier de camera van de printer.' : session.link !== 'ok' ? 'Geen verbinding met Home Assistant.' : 'De camera is nu niet bereikbaar.'); return next(RETRY); }
    const img = new Image(); img.alt = 'Beeld van de camera in de 3D-printer'; img.referrerPolicy = 'no-referrer'; let over = false;
    const finish = (good) => { if (over || me !== run || !el.open) return; over = true; clearTimeout(late); if (good) { view.replaceChildren(img); note(''); } else { view.replaceChildren(); note('Er komt geen beeld binnen. Ik probeer het opnieuw.'); } view.classList.toggle('off', !good); next(good ? PAUSE : RETRY); };
    const late = setTimeout(() => finish(false), TIMEOUT); img.onload = () => finish(true); img.onerror = () => finish(false); img.src = url;
  }
  const halt = () => { run++; clearTimeout(timer); view.replaceChildren(); };

  const spool = (t, i) => {
    if (t.empty || t.gone) return `<li class="empty"><i></i><span>${t.gone ? 'Onbekend' : 'Leeg'}</span></li>`; const c = t.colors.length ? t.colors : ['#8a857c'];
    return `<li class="${t.active ? 'now' : ''}" aria-label="Plek ${i + 1}: ${esc(t.name)}${t.remain == null ? '' : `, nog ${Math.round(t.remain)} procent`}${t.active ? ', nu in gebruik' : ''}"><i><em style="background-color:${c[0]}${c.length > 1 ? `;--mix:linear-gradient(90deg,${c.join()})` : ''}"></em>${t.remain == null ? '' : `<b>${Math.round(t.remain)}%</b>`}</i><span>${esc(t.name)}</span></li>`;
  };
  function status() {
    if (!el.open) return; if (!hasBambu()) return el.close(); const j = job(), t = tiles();
    $('.val').textContent = !j.off && j.status === 'running' && j.left != null ? `Nog ${span(j.left)}` : j.text; $('.val').classList.toggle('warn', j.warn); $('.stage').textContent = j.off ? since(j) : [j.stage, j.bad && 'Er is een melding: kijk op de printer of in de Bambu-app'].filter(Boolean).join('. ');
    $('.job').hidden = !j.active; const p = Math.max(0, Math.min(100, j.progress ?? 0)); $('.bar i').style.width = `${p}%`; $('.bar').setAttribute('aria-label', `${Math.round(p)} procent geprint`);
    $('.done').textContent = [j.progress == null ? null : `${Math.round(p)}%`, j.layers ? `laag ${j.layer ?? 0} van ${j.layers}` : null].filter(Boolean).join(' · '); $('.ready').textContent = !j.off && j.end && j.active && j.status !== 'pause' ? `Klaar om ${at(j.end)}` : '';
    $('.print-name').textContent = j.name ?? 'Geen printopdracht'; for (const [k] of TILES) el.querySelector(`[data-key=${k}]`).textContent = t[k] ?? '–';
    put('ams', $('.ams'), boxes().map((a) => `<section><h3>${esc(a.name)}<small>${[a.temp != null && `${Math.round(a.temp)} °C`, a.humidity != null && `${Math.round(a.humidity)}% vocht`].filter(Boolean).join(' · ')}</small></h3><ul>${a.trays.map(spool).join('')}</ul></section>`).join(''));
    put('facts', $('.facts-list'), details().map(([title, rows]) => `<section><h3>${title}</h3><dl class="vals">${rows.map(([n, v]) => `<div><dt>${n}</dt><dd class="${v == null ? 'none' : ''}">${esc(v ?? '–')}</dd></div>`).join('')}</dl></section>`).join(''));
  }
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.x')) el.close(); else if (e.target.closest('[data-charts]')) energy.open(bambuCharts()); });
  el.addEventListener('close', () => { if (el.open) return; halt(); clearInterval(clock); });
  document.addEventListener('visibilitychange', () => { if (!el.open) return; if (document.hidden) halt(); else load(); });
  subscribe(status); hooks.printer = status;
  return { open() { if (el.open || !hasBambu()) return; el.showModal(); shown = {}; status(); note('Beeld ophalen…'); load(); clearInterval(clock); clock = setInterval(status, 3e4); $('.body').scrollTop = 0; } };
}
