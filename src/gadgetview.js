// Venster van de printer en de weegschaal: alle gegevens van nu, met een knop naar de grafieken. Alleen uitlezen.
import { subscribe } from './store.js';
import { GADGETS, hasGadget, known, read, head, gadgetCharts } from './gadgets.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function makeGadget(close, energy) {
  const el = document.createElement('dialog'); el.id = 'gadget'; el.setAttribute('aria-labelledby', 'gadget-title');
  el.innerHTML = `<header><div><small></small><h2 id="gadget-title"></h2></div><button class="x" aria-label="Sluiten">${close}</button></header>
    <div class="body"><div class="wash-top"><p class="val text" role="status"></p><p class="sub"></p></div>
    <div class="facts-list"></div><button class="act" data-charts aria-haspopup="dialog">Bekijk de grafieken</button><p class="hint"></p></div>`;
  document.body.append(el); const $ = (s) => el.querySelector(s); let which = 'printer', shown = '';
  function status() {
    if (!el.open) return; if (!hasGadget(which)) return el.close(); const h = head(which), g = GADGETS[which]; let gaps = false;
    $('.val').textContent = h.big; $('.val').classList.toggle('warn', h.warn); $('.sub').textContent = h.sub;
    const html = g.groups.map(([title, keys]) => [title, keys.filter((k) => known(which, k))]).filter(([, keys]) => keys.length).map(([title, keys]) => `<section><h3>${title}</h3><dl class="vals">${keys.map((k) => { const v = read(which, k); gaps ||= v == null; return `<div><dt>${g.F[k][1]}</dt><dd data-key="${k}" class="${v == null ? 'none' : ''}">${esc(v ?? '–')}</dd></div>`; }).join('')}</dl></section>`).join('');
    if (html !== shown) { shown = html; $('.facts-list').innerHTML = html; } $('.hint').textContent = gaps ? g.hint : '';
  }
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.x')) el.close(); else if (e.target.closest('[data-charts]')) energy.open(gadgetCharts(which)); });
  subscribe(status);
  return { open(name) { if (el.open || !hasGadget(name)) return; which = name; shown = ''; $('small').textContent = GADGETS[name].brand; $('h2').textContent = GADGETS[name].long; el.showModal(); status(); $('.body').scrollTop = 0; } };
}
