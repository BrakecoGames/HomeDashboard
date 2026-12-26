// Instellingen: inloggen bij Home Assistant en apparaten aan plekken in het huis koppelen.
import { session, subscribe } from './store.js';
import { mountFullscreen } from './fullscreen.js';
import { SLOTS, fits, suggest } from './slots.js';
import { ROOMS } from './plan.js';
import { makePicker, nameOf, details } from './picker.js';
import { SEASONS, season } from './season.js';
import { chooseSeason, address, login, logout, setControl, saveMap, loadAreas, extra } from './ha.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LINK = { demo: 'Nog niet gekoppeld', bezig: 'Verbinden…', ok: 'Verbonden', weg: 'Geen verbinding, wordt opnieuw geprobeerd', uit: 'Uitgelogd' };

// Elke verdieping een eigen kleur (zie .floor in style.css).
const FLOORS = [[undefined, 'Algemeen'], [0, 'Begane grond'], [1, '1e verdieping'], [2, 'Zolder'], [-1, 'Buiten']];
const floorOf = (group) => Object.values(ROOMS).find((r) => r.name === group)?.f;

export function makeSetup(toast, prices) {
  const el = document.createElement('dialog'); el.id = 'setup'; el.setAttribute('aria-labelledby', 'setup-title'); document.body.append(el);
  let areas = null, seen = '';
  const picker = makePicker();
  // Waaruit je bij een plek kunt kiezen: zonder de instellingen van apparaten, behalve waar die nodig zijn.
  const pool = (s) => (s.all ? session.raw : Object.fromEntries(Object.entries(session.raw).filter(([id]) => !extra.has(id))));
  const label = (s) => (s.name === s.group ? 'Lamp' : s.name); // een lamp die net zo heet als de kamer
  const field = (id) => el.querySelector(`[data-slot="${id}"]`);
  function show(id) { // naam en merk van het gekozen apparaat op de knop
    const v = field(id).value, more = v && details(v);
    el.querySelector(`[data-choose="${id}"]`).innerHTML = v ? `<b>${esc(nameOf(v))}</b><small>${esc(more || v)}</small>` : '<b class="none">Kies een apparaat</b>';
  }

  const seasons = () => `<h3>Seizoen</h3><div class="seasons" role="group" aria-label="Seizoen">${Object.entries(SEASONS).map(([k, s]) => `<button data-season="${k}" aria-pressed="${k === season}">${s.name}</button>`).join('')}</div>
    <p class="hint" id="season-note" role="status">${SEASONS[season].own ? SEASONS[season].note : `${SEASONS[season].name} heeft nog geen eigen kleuren. Je ziet nu het huis zonder kerstspullen, met de tuin van de winter.`}</p>`;
  // Nog niet opgeslagen koppelingen gaan verloren bij het wisselen, dus dan eerst laten opslaan.
  async function pickSeason(b) {
    if (b.dataset.season === season) return;
    const note = el.querySelector('#season-note'), open = Object.keys(session.map).length && [...el.querySelectorAll('[data-slot]')].some((s) => s.value !== s.dataset.was);
    if (open) { note.textContent = 'Je hebt koppelingen gewijzigd. Druk eerst op Opslaan en kies daarna het seizoen.'; return; }
    const all = el.querySelectorAll('[data-season]'); all.forEach((x) => { x.disabled = true; }); note.textContent = `${SEASONS[b.dataset.season].name} wordt klaargezet…`;
    const wrong = await chooseSeason(b.dataset.season); if (wrong) { note.textContent = wrong; all.forEach((x) => { x.disabled = false; }); }
  }

  function draw() {
    const live = session.live && session.link !== 'uit', ready = live && Object.keys(session.raw).length > 0;
    seen = `${live}${ready}`; picker.close();
    el.innerHTML = `<header><h2 id="setup-title">Instellingen</h2><button class="act" data-do="close">Sluiten</button></header>
      <div class="body">${seasons()}<section id="screen"></section><section id="prices"></section><h3>Home Assistant</h3>${live ? `
        <p class="state" id="link-state"></p>
        <label class="row opt"><span>Bedienen<small>${session.away ? 'Buitenshuis kun je alleen kijken. Open thuis het dashboard via het adres van je eigen netwerk, bijvoorbeeld http://homeassistant.local:8123.' : 'Uit betekent: alleen kijken. Geldt voor dit apparaat.'}</small></span><input type="checkbox" id="control" ${session.control ? 'checked' : ''} ${session.away ? 'disabled' : ''}></label>
        ${ready ? '<h3>Apparaten koppelen</h3><p class="hint">Tik op een plek en kies het apparaat uit Home Assistant. Je kunt zoeken op naam, merk of kamer. Leeg laten mag: dan laat de app het weg.</p><div id="slots">Laden…</div>' : ''}
        <button class="act out" data-do="logout">Uitloggen en koppeling wissen op dit apparaat</button>` : `
        <p class="hint">Vul het adres van je Home Assistant in. Daarna log je in op je eigen Home Assistant-pagina. Deze app krijgt je wachtwoord niet te zien.</p>
        <form id="login"><label for="address">Adres</label><input id="address" type="text" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="http://homeassistant.local:8123" value="${esc(address())}">
        <p class="error" id="login-error" role="alert"></p><button class="act main" type="submit">Verder naar inloggen</button></form>`}</div>
      ${ready ? '<footer><span id="count"></span><button class="act main" data-do="save">Opslaan</button></footer>' : ''}`;
    mountFullscreen(el.querySelector('#screen')); prices.mount(el.querySelector('#prices')); status(); if (ready) slots();
  }

  function status() { const s = el.querySelector('#link-state'); if (s) { s.textContent = `${LINK[session.link]} (${address()})`; s.dataset.link = session.link; } }

  async function slots() {
    areas ??= await loadAreas();
    const box = el.querySelector('#slots'); if (!box) return;
    const fresh = !Object.keys(session.map).length, taken = new Set(Object.values(session.map)), first = {};
    if (fresh) for (const s of SLOTS) { const id = suggest(s, pool(s), areas, taken); if (id) { first[s.id] = id; taken.add(id); } }
    const groups = [...new Set(SLOTS.map((s) => s.group))];
    const fields = (g) => `<fieldset><legend>${esc(g)}</legend>${SLOTS.filter((s) => s.group === g).map((s) => `<div class="slot"><span id="n-${s.id}">${esc(label(s))}</span><input type="hidden" data-slot="${s.id}" data-was="${esc(session.map[s.id] ?? '')}" value="${esc(session.map[s.id] ?? first[s.id] ?? '')}"><button class="choose" data-choose="${s.id}" aria-describedby="n-${s.id}"></button></div>`).join('')}</fieldset>`;
    box.innerHTML = FLOORS.map(([f, name]) => `<section class="floor" data-floor="${f ?? 'algemeen'}"><h4>${name}</h4>${groups.filter((g) => floorOf(g) === f).map(fields).join('')}</section>`).join('');
    for (const s of SLOTS) show(s.id);
    if (Object.keys(first).length) box.insertAdjacentHTML('afterbegin', '<p class="note">Een deel is alvast ingevuld op basis van de namen. Kijk dat even na en druk daarna op Opslaan.</p>');
    count();
  }
  const chosen = () => Object.fromEntries([...el.querySelectorAll('[data-slot]')].filter((s) => s.value).map((s) => [s.dataset.slot, s.value]));
  // Alleen eigen wijzigingen (en het voorstel) toepassen op de nieuwste koppeling, zodat een oud scherm niets terugdraait.
  function merged() {
    const map = { ...session.map };
    for (const s of el.querySelectorAll('[data-slot]')) if (s.value !== s.dataset.was) { if (s.value) map[s.dataset.slot] = s.value; else delete map[s.dataset.slot]; }
    return map;
  }
  const count = () => { el.querySelector('#count').textContent = `${Object.keys(chosen()).length} van ${SLOTS.length} gekozen`; };

  el.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-choose]');
    if (c) {
      const s = SLOTS.find((x) => x.id === c.dataset.choose), from = pool(s), now = field(s.id).value, ids = Object.keys(from).filter((id) => fits(s, id, from[id]));
      if (now && !ids.includes(now)) ids.push(now);
      return picker.open(s.group === 'Algemeen' ? s.name : `${label(s)}, ${s.group}`, ids, now, (id) => { field(s.id).value = id; show(s.id); count(); });
    }
    const s = e.target.closest('[data-season]'); if (s) return pickSeason(s);
    const b = e.target.closest('[data-do]'); if (!b) return;
    if (b.dataset.do === 'close') el.close();
    else if (b.dataset.do === 'logout') { b.disabled = true; await logout(); }
    else if (b.dataset.do === 'save') {
      if (!el.querySelector('[data-slot]')) return;
      b.disabled = true; const synced = await saveMap(merged()); b.disabled = false; el.close();
      toast(synced ? 'De koppeling is opgeslagen.' : 'De koppeling is alleen op dit apparaat opgeslagen.');
    }
  });
  el.addEventListener('change', (e) => { if (e.target.id === 'control') setControl(e.target.checked); });
  el.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = el.querySelector('[type=submit]'), err = el.querySelector('#login-error'); b.disabled = true; err.textContent = ''; b.textContent = 'Adres controleren…';
    let text; try { text = await login(el.querySelector('#address').value); } catch { text = 'Het inloggen kon niet starten. Probeer het opnieuw.'; }
    if (text) { err.textContent = text; b.disabled = false; b.textContent = 'Verder naar inloggen'; }
  });
  subscribe(() => {
    if (!el.open) return;
    const live = session.live && session.link !== 'uit', ready = live && Object.keys(session.raw).length > 0;
    if (`${live}${ready}` !== seen) draw(); else status();
  });
  return { open() { if (el.open) return; areas = null; draw(); el.showModal(); } };
}
