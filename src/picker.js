// Apparaat kiezen uit Home Assistant, met zoeken op naam, merk, model of kamer.
import { session } from './store.js';
import { info } from './ha.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plain = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MAX = 80;

export const nameOf = (id) => session.raw[id]?.attributes.friendly_name ?? (session.raw[id] ? id : 'Niet gevonden');
const dead = (id) => ['unavailable', 'unknown'].includes(session.raw[id]?.state);
const STATE = { on: 'aan', off: 'uit', locked: 'op slot', unlocked: 'van slot', open: 'open', closed: 'dicht' };
function value(id) {
  const s = session.raw[id]; if (!s) return ''; if (dead(id)) return 'geen waarde';
  const unit = s.attributes.unit_of_measurement, n = Number(s.state);
  return unit && Number.isFinite(n) ? `${n.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} ${unit}` : STATE[s.state] ?? '';
}
// Merk en kamer onder de naam; het merk niet nog een keer als het al vooraan het model staat.
export function details(id) {
  const i = info[id] ?? {}, brand = i.maker && plain(i.model).startsWith(plain(i.maker)) ? '' : i.maker;
  return [i.area, [brand, i.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
}
const hay = (id) => { const i = info[id] ?? {}; return plain([nameOf(id), id, i.area, i.maker, i.model, i.device, i.source].join(' ')); };
// Elk getypt woord moet ergens voorkomen: "hue keuken" vindt de Hue-lampen in de keuken.
export function search(ids, text) { const want = plain(text).split(/\s+/).filter(Boolean); return ids.filter((id) => { const h = hay(id); return want.every((w) => h.includes(w)); }); }

export function makePicker() {
  const el = document.createElement('dialog'); el.id = 'picker'; el.setAttribute('aria-labelledby', 'picker-title');
  el.innerHTML = `<header><h2 id="picker-title"></h2><button class="act" data-do="close">Terug</button></header>
    <div class="find"><input type="search" id="find" placeholder="Zoek op naam, merk of kamer" aria-label="Zoek op naam, merk of kamer" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="search"><p id="found" role="status"></p></div>
    <div class="list"></div>`;
  document.body.append(el);
  const find = el.querySelector('#find'), list = el.querySelector('.list'), found = el.querySelector('#found');
  let now = '', ids = [], done = () => {};

  function draw() {
    const hits = search(ids, find.value), typed = find.value.trim();
    const row = (id) => `<button data-pick="${esc(id)}" aria-pressed="${id === now}"><span><b>${esc(nameOf(id))}</b><small>${esc(details(id))}</small><small class="id">${esc(id)}</small></span><i>${esc(value(id))}</i></button>`;
    list.innerHTML = `${typed ? '' : `<button data-pick="" aria-pressed="${!now}"><span><b>Niet gekoppeld</b></span></button>`}${hits.slice(0, MAX).map(row).join('')}`;
    if (hits.length) found.textContent = `${hits.length} ${hits.length === 1 ? 'apparaat' : 'apparaten'}${hits.length > MAX ? `, de eerste ${MAX} staan hieronder. Typ meer om te zoeken.` : ''}`;
    else if (!typed) found.textContent = 'Home Assistant heeft geen apparaat dat op deze plek past.';
    else { const other = search(Object.keys(session.raw), typed).length; found.textContent = other ? 'Niets gevonden dat op deze plek past. Home Assistant kent wel iets met deze woorden, maar van een andere soort.' : 'Niets gevonden. Probeer een ander woord.'; }
    list.scrollTop = 0;
  }
  find.addEventListener('input', draw);
  find.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); find.blur(); } }); // toetsenbord weg, lijst in beeld
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-do=close]')) return el.close();
    const b = e.target.closest('[data-pick]'); if (!b) return;
    el.close(); done(b.dataset.pick);
  });
  return {
    close: () => el.close(),
    open(title, options, current, pick) {
      now = current; done = pick;
      ids = options.sort((a, b) => (b === now) - (a === now) || nameOf(a).localeCompare(nameOf(b), 'nl'));
      el.querySelector('h2').textContent = title; find.value = ''; draw(); el.showModal(); list.scrollTop = 0;
      if (matchMedia('(pointer: fine)').matches) find.focus(); // op een telefoon pas het toetsenbord tonen na een tik
    },
  };
}
