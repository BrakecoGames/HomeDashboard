// Venster met alle lampen van het huis, per verdieping: wat aan en uit staat, en per lamp, per verdieping of alles te schakelen.
import { LAMPS, ROOMS } from './plan.js';
import { entities, isOn, call, lampIds, subscribe } from './store.js';

const FLOORS = [[0, 'Begane grond'], [1, '1e verdieping'], [2, 'Zolder'], [-1, 'Buiten']];

export function makeLamps(close) {
  const el = document.createElement('dialog'); el.id = 'lamps'; el.setAttribute('aria-labelledby', 'lamps-title');
  el.innerHTML = `<header><div><h2 id="lamps-title">Verlichting</h2><small role="status"></small></div><button class="x" aria-label="Sluiten">${close}</button></header>
    <div class="body"></div><footer><button class="act" data-out="alles">Alles uit</button></footer>`;
  document.body.append(el); const body = el.querySelector('.body'); let shape = '';
  const on = (f) => lampIds().filter((id) => isOn(id) && (f === undefined || ROOMS[LAMPS[id].room].f === f));

  function render() {
    if (!el.open) return; const ids = lampIds(), of = (f) => ids.filter((id) => ROOMS[LAMPS[id].room].f === f); if (!ids.length) return el.close();
    if (shape !== ids.join()) { // één keer opbouwen, daarna bijwerken: zo verspringt er niets onder je vinger
      shape = ids.join();
      body.innerHTML = FLOORS.filter(([f]) => of(f).length).map(([f, name]) => `<section data-floor="${f}"><div class="top"><h3>${name}</h3><small></small><button class="act" data-out="${f}" aria-label="${name}: alles uit">Uit</button></div>
        ${of(f).map((id) => `<div class="light" data-row="${id}"><button class="switch" role="switch" data-toggle="${id}" aria-label="${LAMPS[id].name}, ${ROOMS[LAMPS[id].room].name}"></button><span>${LAMPS[id].name}${f < 0 || LAMPS[id].name.includes(ROOMS[LAMPS[id].room].name) ? '' : `<small>${ROOMS[LAMPS[id].room].name}</small>`}</span><b></b></div>`).join('')}</section>`).join('');
    }
    const n = on().length; el.querySelector('header small').textContent = `${n} van ${ids.length} aan`; el.querySelector('footer button').disabled = !n;
    for (const s of body.children) { const f = +s.dataset.floor, k = on(f).length; s.querySelector('.top small').textContent = `${k} van ${of(f).length} aan`; s.querySelector('.top button').disabled = !k; }
    for (const row of body.querySelectorAll('[data-row]')) {
      const id = row.dataset.row, lit = isOn(id), gone = entities[id].state === 'unavailable', a = entities[id].attributes, sw = row.firstElementChild;
      row.classList.toggle('on', lit); sw.setAttribute('aria-checked', String(lit)); sw.disabled = gone;
      row.lastElementChild.textContent = gone ? 'Niet bereikbaar' : !lit ? 'Uit' : a.dim === false || a.brightness == null ? 'Aan' : `${Math.round(a.brightness / 2.55)}%`;
    }
  }

  el.addEventListener('click', (e) => {
    if (e.target === el) return el.close(); const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.toggle) call('toggle', b.dataset.toggle); else if (b.dataset.out) call('turn_off', on(b.dataset.out === 'alles' ? undefined : +b.dataset.out)); else el.close();
  });
  subscribe(render);
  return { open() { if (!el.open) el.showModal(); render(); body.scrollTop = 0; } };
}
