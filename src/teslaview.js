// Venster van de Tesla: eerst het belangrijkste, daaronder opladen en de auto zelf. Alleen uitlezen.
import { subscribe } from './store.js';
import { tesla, hasTesla, chargeLine, details, teslaCharts } from './tesla.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function makeTesla(close, energy) {
  const el = document.createElement('dialog'); el.id = 'tesla'; el.setAttribute('aria-labelledby', 'tesla-title');
  el.innerHTML = `<header><div><small>Model Y</small><h2 id="tesla-title">Tesla</h2></div><button class="x" aria-label="Sluiten">${close}</button></header>
    <div class="body"><div class="wash-top"><p class="val" role="status"></p><div class="bar" role="img"><i></i></div><p class="sub"></p></div>
    <div class="facts-list"></div><button class="act" data-charts aria-haspopup="dialog">Bekijk de grafieken</button><p class="hint"></p></div>`;
  document.body.append(el); const $ = (s) => el.querySelector(s); let shown = '', timer;
  function status() {
    if (!el.open) return; if (!hasTesla()) return el.close(); const t = tesla(), part = Math.max(0, Math.min(100, t.level ?? 0));
    $('.val').innerHTML = t.level === null ? 'Geen verbinding' : `${Math.round(t.level)}%<small>${esc(t.range ?? '')} bereik</small>`; $('.val').classList.toggle('text', t.level === null);
    $('.bar').hidden = t.level === null; $('.bar i').style.width = `${part}%`; $('.bar').classList.toggle('low', part < 20); $('.bar').setAttribute('aria-label', `Batterij ${Math.round(part)} procent vol`); $('.sub').textContent = chargeLine() ?? '';
    const html = details().map(([title, rows]) => `<section><h3>${title}</h3><dl class="vals">${rows.map(([n, v, mark]) => `<div><dt>${n}</dt><dd class="${v == null ? 'none' : mark ? 'mark' : ''}">${esc(v ?? '–')}</dd></div>`).join('')}</dl></section>`).join('');
    if (html !== shown) { shown = html; $('.facts-list').innerHTML = html; }
    $('.hint').textContent = t.asleep ? 'De auto slaapt of heeft geen bereik. Dit zijn de laatst bekende waarden.' : details().some(([, l]) => l.some(([, v]) => v == null)) ? 'Een streepje betekent dat de auto dit nu niet doorgeeft.' : '';
  }
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.x')) el.close(); else if (e.target.closest('[data-charts]')) energy.open(teslaCharts()); });
  el.addEventListener('close', () => { if (!el.open) clearInterval(timer); });
  subscribe(status);
  return { open() { if (el.open || !hasTesla()) return; el.showModal(); shown = ''; status(); clearInterval(timer); timer = setInterval(status, 3e4); el.querySelector('.body').scrollTop = 0; } };
}
