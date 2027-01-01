// Kaarten, kamerlabels en bediening bovenop het 3D-beeld.
import { ROOMS, LAMPS, CAMERAS, CHARGER, SOLAR, PLUGS, UNITS, AIRCOS, STATION, TESLA, APPLIANCES, FLOOR_Y } from './plan.js';
import { FAVORITES } from './favorites.js';
import { SWATCHES, css, chosen, hex, fromHex } from './colors.js';
import { entities, isOn, call, SCENES, applyScene, session, lampIds, hooks, charger, solarNow, waterNow, linkOf, lampMeter, wattOf } from './store.js';
import { makeSetup } from './setup.js';
import { makeCamera } from './camera.js';
import { makeSolar, makeWater } from './solarview.js';
import { waterToday, liters } from './water.js';
import { snowAhead } from './forecast.js';
import { euro } from './costview.js';
import { makeEnergy } from './energyview.js';
import { makeTariffs } from './tariffview.js';
import { MODE, busy, doing } from './climate.js';
import { makeClimate, dialHtml, paintDials, bindDials, nudge } from './climateview.js';
import { SLOTS } from './slots.js';
import { makeAppliance } from './applianceview.js';
import { short, has } from './appliances.js';
import { everyRoom, oneRoom, outUnit, nearby } from './temps.js';
import { stationText, openStation } from './station.js';
import { GADGETS, hasGadget, brief } from './gadgets.js';
import { makeGadget } from './gadgetview.js';
import { hasBambu, brief as printing, card as printCard, PLUG as PRINTER } from './bambu.js';
import { makeBambu } from './bambuview.js';
import { hasTesla, tesla, teslaLabel, chargeLine, tempLines, updateLine } from './tesla.js';
import { makeTesla } from './teslaview.js';
import { makeLamps } from './lampsview.js';
import { wallboxCharts, goneSince } from './wallbox.js';

const icon = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  bulb: icon('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/>'),
  temp: icon('<path d="M14 14.5V5a2 2 0 1 0-4 0v9.5a4 4 0 1 0 4 0Z"/>'),
  drop: icon('<path d="M12 3.2c3.2 3.9 5.8 6.9 5.8 10.3a5.8 5.8 0 0 1-11.6 0c0-3.4 2.6-6.4 5.8-10.3Z"/>'),
  sun: icon('<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1 1M17.4 17.4l1 1M18.4 5.6l-1 1M6.6 17.4l-1 1"/>'),
  lock: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  open: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'),
  tree: icon('<path d="M12 3 7.5 9.5h2L5.5 15h13l-4-5.500h2L12 3ZM12 15v5M9.500 20h5"/>'),
  cam: icon('<rect x="3" y="7" width="12.500" height="10" rx="2.500"/><path d="m15.500 11 5-3v8l-5-3"/>'),
  bell: icon('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15L6 16ZM10 20.500h4"/>'),
  plug: icon('<path d="M13 3 5.5 13.5h5L10 21l7.5-10.5h-5L13 3Z"/>'),
  wash: icon('<rect x="4.5" y="3" width="15" height="18" rx="2"/><circle cx="12" cy="13.500" r="4.200"/><path d="M7.500 6.200h3M16 6.200h.01M8 14c1.300-1 2.700.9 4 0s2.700-.9 4 0"/>'),
  dish: icon('<rect x="4.5" y="3" width="15" height="18" rx="2"/><path d="M4.500 7.500h15M8 5.300h3M8 18v-4M12 18v-6M16 18v-4"/>'),
  hob: icon('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.500" cy="9.500" r="2.200"/><circle cx="15.500" cy="9.500" r="2.200"/><path d="M8 16.500h8"/>'),
  car: icon('<path d="M3.500 16.500v-3.300l2-1.200 2.300-4a2 2 0 0 1 1.700-1h5a2 2 0 0 1 1.700 1l2.300 4 2 1.200v3.300ZM5.500 12h13"/><circle cx="7.500" cy="16.500" r="1.700"/><circle cx="16.500" cy="16.500" r="1.700"/>'),
  print: icon('<path d="M7 8V3.500h10V8M7 17H4.500a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1H17"/><path d="M7 14h10v6.500H7ZM17 11h.01"/>'),
  scale: icon('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 10a5 5 0 0 1 8 0l-2.200 1.700h-3.600ZM12 11.500l1-2.500"/>'),
  cube: icon('<path d="m12 3.500 7.500 4.250v8.500L12 20.500l-7.500-4.250v-8.500ZM4.500 7.750 12 12l7.500-4.250M12 12v8.500"/>'),
  next: icon('<path d="m9 6 6 6-6 6"/>'),
  close: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
};
const WEATHER = { sunny: 'Zonnig', cloudy: 'Bewolkt', rainy: 'Regen', snowy: 'Sneeuw', foggy: 'Mist' };
const MODES = [['buiten', 'Buiten'], [2, 'Zolder'], [1, '1e'], [0, 'Begane grond']];
const LINK = { demo: 'Demo met nepdata', bezig: 'Verbinden…', ok: 'Verbonden', weg: 'Geen verbinding', uit: 'Opnieuw inloggen' };
const nl = (v, n = 1) => (v == null ? '–' : Number(v).toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n }));

// Verschuivingen in beeldpunten, van dichtbij naar verder weg.
const UNIT_TOP = [4.4, 9.75];
const DODGE = [[0, 0], ...[14, 28, 42, 56, 72].flatMap((r) => [[0, r], [0, -r], [-r, 0], [r, 0], [-r, r], [r, r], [-r, -r], [r, -r]])];
const ROOMY = Array.from({ length: 27 * 27 }, (_, i) => [(i % 27 - 13) * 20, (Math.floor(i / 27) - 13) * 20]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); // het blok met kaders is hoog: op een telefoon zoekt het verder weg een lege plek
const FAR = [[-90, 60], [90, 60], [-90, -60], [90, -60], [0, 100], [0, -100], [-130, 20], [130, 20], [-110, 100], [110, 100], [0, 135], [-150, 60], [150, 60]]; // alleen voor stekkers en huishoudelijke apparaten, en pas als dichterbij alles vol is
const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), crosses = ([a, b], [c, d]) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
const watt = (v) => (Math.abs(v) >= 1000 ? `${nl(v / 1000, 2)} kW` : `${nl(v, v % 1 && Math.abs(v) < 10 ? 1 : 0)} W`);
const hasPlug = (id) => entities[id] || entities[PLUGS[id].temp] || entities[PLUGS[id].total] || entities[PLUGS[id].toggle] || (id === PRINTER && hasBambu());
const plugText = (id) => { if (id === PRINTER && hasBambu()) return printing(); // een stekker met schakelaar: aan of uit, en bij aan ook het vermogen
  const s = entities[PLUGS[id].toggle]?.state; if (s === 'off') return 'Uit';
  return s === 'on' ? ['Aan', Number.isFinite(entities[id]?.state) && watt(entities[id].state)].filter(Boolean).join(' · ') : s === 'unavailable' ? 'Geen verbinding' : usage(id);
};
const usage = (id) => [power(id), entities[PLUGS[id].temp] && `${nl(entities[PLUGS[id].temp].state, 1)}°`].filter(Boolean).join(' · ');
const power = (id) => entities[id]?.state === 'unavailable' ? 'Geen verbinding' : [entities[id] && watt(entities[id].state), !PLUGS[id].tail && !PLUGS[id].quiet && entities[PLUGS[id].total] && `${nl(entities[PLUGS[id].total].state, 1)} kWh`].filter(Boolean).join(' · ');

export function makeUI(actions) {
  const ui = document.getElementById('ui'), labels = document.getElementById('labels');
  let mode = 'buiten', room = null, hour = null, weather = null, tags = [];

  ui.innerHTML = `
    <button class="weather" id="weather" aria-expanded="false"><span class="big" id="w-temp"></span><span class="w-side"><b id="w-time"></b><span id="w-text"></span></span></button>
    <button class="demo" id="link" aria-label="Instellingen: seizoen en Home Assistant"></button>
    <div class="toast" id="toast" role="status" hidden></div>
    <section class="panel look" id="look" hidden>
      <header><h2>Tijd en weer in beeld</h2><button class="x" data-close="look" aria-label="Sluiten">${I.close}</button></header>
      <label class="row"><span>Tijdstip</span><b id="hour-text"></b></label>
      <input type="range" id="hour" min="0" max="23.75" step="0.25" aria-label="Tijdstip">
      <div class="chips" id="sky"></div>
      <div class="chips"><button id="party" aria-pressed="false">Halloween</button></div>
      <button class="wide" id="live">Terug naar nu</button>
      <button class="wide" id="station" data-station aria-haspopup="dialog"></button>
    </section>
    <nav class="floors" aria-label="Verdieping">${MODES.map(([k, n]) => `<button data-mode="${k}">${n}</button>`).join('')}</nav>
    <section class="panel room" id="room" hidden></section>
    <footer>
      <div class="scenes">${Object.entries(SCENES).map(([k, s]) => `<button data-scene="${k}"><i style="background:${s.color}"></i>${s.name}</button>`).join('')}</div>
      <div class="cards" id="cards"></div>
    </footer>`;
  const $ = (id) => document.getElementById(id);
  let toastTimer, sure = 0, version = -1, cardCount = null;
  const toast = (text) => { const t = $('toast'); (['energy', 'lamps'].map($).find((d) => d?.open) ?? ui).append(t); t.textContent = text; // in een open venster, anders valt de melding erachter
     $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000); };
  hooks.toast = toast;
  const prices = makeTariffs(toast), setup = makeSetup(toast, prices), camera = makeCamera(I.close), solar = makeSolar(I.close), water = makeWater(I.close, prices), energy = makeEnergy(I.close, prices), heat = makeClimate(I.close), appliance = makeAppliance(I.close, energy), car = makeTesla(I.close, energy), gadget = makeGadget(I.close, energy), maker = makeBambu(I.close, energy), lampList = makeLamps(I.close);
  prices.onChange(() => renderCards()); // het bedrag op de kaart Water
  const openPlug = (id) => {
    if (id === PRINTER && hasBambu()) return maker.open(); // de 3D-printer heeft een eigen venster
    const p = PLUGS[id], real = (slot) => slot && (session.live ? linkOf(slot) : entities[slot] && slot), now = real(id), total = real(p.total);
    openUsage(p.name, p.toggle, now, total, !!p.tail, p.temp && { extra: nearby(real(p.temp), real(p.damp)) });
  };
  // Vermogen en verbruik van één stekker, met de kosten bij de teller. Heeft hij geen teller, dan staan de kosten bij het vermogen.
  const openUsage = (title, toggle, now, total, monthly, { extra = [], ...more } = {}) => energy.open({ title, toggle, ...more, span: total ? '24u' : 'nu', cards: [now && { head: null, title: 'Vermogen', price: !total, stats: false, hours: 2, period: 'hour', types: [], bars: false, rows: [{ id: now, name: title, color: '#c98500' }] },
    total && { head: null, title: 'Stroomverbruik', price: true, total: (monthly || /_(month|maand)$/.test(total)) ? 'Deze maand' : undefined, stats: true, hours: 2, period: '5minute', types: ['change'], bars: true, rows: [{ id: total, name: 'Stroomverbruik', color: '#c98500' }] }, ...extra].filter(Boolean) });
  // Venster van één lamp: schakelen, dimmen, kleur, en met een meter ook verbruik en kosten.
  const openLamp = (id) => { const m = lampMeter(id); openUsage(`${LAMPS[id].name}, ${ROOMS[LAMPS[id].room].name}`, id, m?.power, m?.energy, false, { knobs: (box) => paintKnobs(box, id), none: 'Deze lamp heeft geen stroommeter, dus er is geen verbruik te zien.' }); };
  const shades = (id) => { const a = entities[id].attributes; return SWATCHES.filter((s) => (s.rgb ? a.colorful : a.temps)); }; // alleen wat deze lamp echt kan
  const toneHtml = (id, list) => list.length ? `<div class="tones" role="group" aria-label="Kleur ${LAMPS[id].name}" data-colors="${id}">${list.map((s) => `<button data-tone="${SWATCHES.indexOf(s)}" style="--c:${css(s)}" title="${s.name}" aria-label="${s.name}"></button>`).join('')}${entities[id].attributes.colorful ? `<label title="Eigen kleur"><input type="color" value="#ffffff" data-own="${id}" aria-label="Eigen kleur"></label>` : ''}</div>` : '';
  const scenesOf = (id) => entities[id]?.attributes.effects ?? []; // favoriete scènes die deze lamp kent
  const favHtml = (id) => scenesOf(id).length ? `<span>Favorieten</span>${favBar(id)}` : '', favBar = (id) => scenesOf(id).length ? `<div class="favs" role="group" aria-label="Favorieten ${LAMPS[id].name}" data-favs="${id}">${FAVORITES[id].filter((f) => scenesOf(id).includes(f.name)).map((f) => `<button data-effect="${f.name}" style="--c:${f.color}">${f.icon}<span>${f.name}</span></button>`).join('')}</div>` : '';
  function paintTones(row, id) {
    const on = isOn(id);
    const bar = row.querySelector('.tones'); if (bar) { const a = entities[id].attributes, n = on && !a.effect ? chosen(a) : null, own = bar.querySelector('label'); for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.tone === n)); if (own) { own.classList.toggle('now', n === -1); const c = own.firstElementChild; if (a.color && document.activeElement !== c) c.value = hex(a.color); } }
  }
  function paintKnobs(box, id) {
    const e = entities[id], dim = e && e.attributes.dim !== false, list = e ? shades(id) : [], key = `${id} ${dim} ${list.length} ${e?.attributes.colorful} ${scenesOf(id)}`; box.hidden = !dim && !list.length && !scenesOf(id).length;
    if (box.dataset.key !== key) { box.dataset.key = key; box.innerHTML = e ? `${favHtml(id)}${dim ? `<span>Helderheid</span><b></b><input type="range" min="0" max="255" data-bright="${id}" aria-label="Helderheid ${LAMPS[id].name}">` : ''}${toneHtml(id, list)}` : ''; }
    if (!e) return; const v = isOn(id) ? e.attributes.brightness ?? 255 : 0, r = box.querySelector('[data-bright]');
    if (r) { box.querySelector('b').textContent = v ? `${Math.round(v / 2.55)}%` : 'Uit'; if (document.activeElement !== r || +r.value !== v) r.value = v; r.style.setProperty('--v', `${v / 2.55}%`); }
    paintFavs(box, id);
    paintTones(box, id);
  }
  const paintFavs = (el, id) => { for (const b of el.querySelectorAll('[data-effect]')) b.setAttribute('aria-pressed', String(isOn(id) && entities[id].attributes.effect === b.dataset.effect)); };
  const lampText = (id) => { const m = lampMeter(id), w = m?.power ? wattOf(m.power) : null; return w == null ? (m?.power ? 'Geen verbinding' : '') : watt(w); };
  bindDials($('room'));
  let ringing = null;

  const tint = (b) => { const s = SWATCHES[+b.dataset.tone], id = b.parentElement.dataset.colors, [lo, hi] = entities[id]?.attributes.range ?? [2000, 6500]; call('turn_on', id, s.rgb ? { rgb_color: s.rgb } : { color_temp_kelvin: Math.max(lo, Math.min(hi, s.kelvin)) }); };
  const shine = (t) => { if (t.dataset.bright) +t.value ? call('turn_on', t.dataset.bright, { brightness: +t.value }) : call('turn_off', t.dataset.bright); else if (t.dataset.own) call('turn_on', t.dataset.own, { rgb_color: fromHex(t.value) }); };
  $('energy').addEventListener('click', (e) => { const b = e.target.closest('[data-tone]'); if (b) tint(b); const f = e.target.closest('[data-effect]'); if (f) call('turn_on', f.parentElement.dataset.favs, { effect: f.dataset.effect }); }); $('energy').addEventListener('input', (e) => shine(e.target));
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.mode) { closeRoom(); actions.setMode(d.mode === 'buiten' ? 'buiten' : +d.mode); }
    else if (d.scene) applyScene(d.scene);
    else if (d.close === 'look') { $('look').hidden = true; $('weather').setAttribute('aria-expanded', 'false'); }
    else if (d.close === 'room') closeRoom();
    else if (d.effect) call('turn_on', b.parentElement.dataset.favs, { effect: d.effect });
    else if (d.toggle) call('toggle', d.toggle);
    else if (d.tone) tint(b);
    else if (d.cam) camera.open(d.cam);
    else if ('station' in d) openStation(energy); else if ('tesla' in d) car.open(); else if ('bambu' in d) maker.open();
    else if ('lamps' in d) lampList.open(); else if ('paal' in d) energy.open(wallboxCharts());
    else if ('energy' in d) energy.open(); else if ('water' in d) water.open();
    else if (d.meter) openLamp(d.meter);
    else if (d.plug) openPlug(d.plug); else if (d.appliance) appliance.open(d.appliance); else if (d.gadget) gadget.open(d.gadget);
    else if ('temps' in d) energy.open(d.temps ? oneRoom(d.temps) : everyRoom());
    else if (d.temp) nudge(b);
    else if (d.climate) heat.open(d.climate);
    else if ('setup' in d) setup.open();
    else if (d.off) call('turn_off', lampIds().filter(isOn));
    else if (d.lock) {
      // Van slot halen vraagt een tweede tik, zodat het nooit per ongeluk gebeurt.
      if (entities[d.lock]?.state !== 'locked') call('lock', d.lock);
      else if (Date.now() < sure) { sure = 0; call('unlock', d.lock); }
      else { sure = Date.now() + 4000; renderCards(); setTimeout(renderCards, 4050); }
    }
    else if (b.id === 'link') setup.open();
    else if (d.sky) { weather = d.sky; actions.setWeather(weather); renderHead(); }
    else if (b.id === 'weather') { const p = $('look'); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) closeRoom(); }
    else if (b.id === 'party') { actions.setParty(!actions.partyOn()); renderHead(); }
    else if (b.id === 'live') { hour = weather = null; actions.setParty(null); actions.setTime(null); actions.setWeather(null); renderHead(); }
  });
  ui.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'hour') { hour = +t.value; actions.setTime(hour); renderHead(); }
    else if (t.dataset.bright || t.dataset.own) shine(t);
    else if (t.dataset.cover) call('set_cover_position', t.dataset.cover, { position: +t.value });
  });

  // Een lamp in het huis: klikken schakelt (heeft hij favoriete scènes, dan gaat het venster daarmee open), met de rechtermuisknop of lang indrukken gaat het venster van de lamp open.
  let press = null;
  labels.addEventListener('contextmenu', (e) => { const b = e.target.closest('[data-lamp]'); if (!b) return; e.preventDefault(); if (!(press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10)) openLamp(b.dataset.lamp); });
  addEventListener('keydown', () => { press = null; }, true);
  addEventListener('pointerdown', (e) => { if (!e.isPrimary) clearTimeout(press?.timer); }, true); // een tweede vinger: dan is het een gebaar van de kaart
  labels.addEventListener('pointerdown', (e) => {
    clearTimeout(press?.timer); const b = e.target.closest('[data-lamp]'); press = { x: e.clientX, y: e.clientY }; if (!b || e.pointerType !== 'touch' || !e.isPrimary) return;
    const mine = press; mine.timer = setTimeout(() => { mine.held = true; openLamp(b.dataset.lamp); }, 500);
  });
  addEventListener('pointermove', (e) => { if (press?.timer && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) clearTimeout(press.timer); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { if (!press) return; clearTimeout(press.timer); if (press.held) { const mine = press; setTimeout(() => { mine.held = false; }, 400); } });
  addEventListener('click', (e) => { if (press?.held) { press.held = false; e.preventDefault(); e.stopPropagation(); } }, true); // loslaten na lang indrukken is geen klik
  labels.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lamp) { if (scenesOf(b.dataset.lamp).length) openLamp(b.dataset.lamp); else call('toggle', b.dataset.lamp); } else if (b.dataset.cam) camera.open(b.dataset.cam); else if ('solar' in b.dataset) solar.open(); else if (b.dataset.plug) openPlug(b.dataset.plug); else if ('station' in b.dataset) openStation(energy); else if ('tesla' in b.dataset) car.open(); else if ('charger' in b.dataset) energy.open(wallboxCharts()); else if (b.dataset.unit) energy.open(outUnit(b.dataset.unit)); else if (b.dataset.appliance) appliance.open(b.dataset.appliance); else if (b.dataset.airco) heat.open(b.dataset.airco); else if (b.dataset.gadget) gadget.open(b.dataset.gadget); else openRoom(b.dataset.room);
  });

  function openRoom(r) { room = r; $('look').hidden = true; $('room').hidden = false; roomShape = ''; renderRoom(); actions.roomChanged(); }
  function closeRoom() { if (!room) return; room = null; $('room').hidden = true; actions.roomChanged(); }

  const clock = () => { const n = new Date(), h = hour ?? n.getHours() + n.getMinutes() / 60; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60 + 0.01)).padStart(2, '0')}`; };
  function renderHead() {
    const w = entities['weather.thuis'], a = w?.attributes, s = weather ?? w?.state;
    $('w-temp').textContent = a?.temperature == null ? '' : `${nl(a.temperature, a.temperature % 1 ? 1 : 0)}°`;
    $('w-time').textContent = clock();
    const from = weather || s === 'snowy' ? null : snowAhead().from;
    $('w-text').textContent = [weather ? WEATHER[weather] : a?.label ?? WEATHER[s], from && `sneeuw rond ${from.getHours()}:00`, a?.wind == null ? null : `wind ${Math.round(a.wind)} ${a.unit}`].filter(Boolean).join(', ');
    $('hour').value = hour ?? new Date().getHours() + new Date().getMinutes() / 60;
    $('hour-text').textContent = clock();
    const fun = actions.partyOn(); $('party').className = fun ? 'on' : ''; $('party').setAttribute('aria-pressed', String(fun));
    $('sky').innerHTML = Object.entries(WEATHER).map(([k, n]) => `<button data-sky="${k}" class="${k === s ? 'on' : ''}">${n}</button>`).join('');
  }

  function renderCards() {
    const lamps = lampIds(), n = lamps.filter(isOn).length, cards = [];
    if (lamps.length) cards.push(`<h3>${I.bulb}Verlichting</h3><p class="val">${n}<small>van ${lamps.length} aan</small></p><button class="act" data-off="1" ${n ? '' : 'disabled'}>Alles uit</button><button class="whole" data-lamps aria-haspopup="dialog" aria-label="Verlichting, alle lampen bekijken">${I.next}</button>`);
    const t = entities['sensor.woonkamer_temperatuur'], c = entities['climate.woonkamer'];
    if (t || c) cards.push(`<h3>${I.temp}Woonkamer</h3><p class="val">${nl(t?.state)}°</p>${c ? `<div class="step"><button data-temp="climate.woonkamer" data-step="-0.5" aria-label="Kouder">−</button><span>Doel ${nl(c.attributes.temperature)}°</span><button data-temp="climate.woonkamer" data-step="0.5" aria-label="Warmer">+</button></div>` : '<p class="sub">Alle kamers bekijken</p>'}<button class="whole" data-temps aria-haspopup="dialog" aria-label="Temperatuur, grafiek van alle kamers">${I.next}</button>`);
    // De slimme meter geeft het saldo met het net; verbruik = saldo + zon. Ontbreekt een van de twee, dan geen verbruik gokken.
    const sun = entities['sensor.zon'], grid = entities['sensor.net'], back = entities['sensor.net_terug'];
    if (sun || grid) {
      const more = `<button class="whole" data-energy aria-haspopup="dialog" aria-label="Energie, alle grafieken bekijken">${I.next}</button>`;
      const net = grid ? grid.state - (back?.state ?? 0) : null, solar = sun ? Math.max(0, sun.state) : 0, side = (v) => `${nl(Math.abs(v), 2)} kW ${v >= 0 ? 'van het net' : 'terug'}`;
      const noSun = !sun && !(session.live && session.map['sensor.zon']);
      if (grid && (sun || noSun)) {
        const use = Math.max(0, net + solar), share = use ? Math.min(1, solar / use) * 100 : 0;
        cards.push(`<h3>${I.sun}Energie</h3><p class="val">${nl(noSun ? Math.abs(net) : use, 2)}<small>${noSun ? (net >= 0 ? 'kW van het net' : 'kW terug') : 'kW verbruik'}</small></p>${sun ? `<div class="bar" role="img" aria-label="${Math.round(share)} procent van de zon"><i style="width:${share}%"></i></div><p class="sub">${nl(solar, 2)} kW zon</p><p class="sub">${side(net)}</p>` : ''}${more}`);
      } else cards.push(`<h3>${I.sun}Energie</h3><p class="val">${nl(sun ? solar : Math.abs(net), 2)}<small>${sun ? 'kW zon' : net >= 0 ? 'kW van het net' : 'kW terug'}</small></p>${more}`);
    }
    const tap = waterNow();
    if (tap) {
      const day = waterToday(), sub = day ? `Vandaag ${liters(day.liters)}${day.eur != null ? `, ${euro(day.eur)}` : ''}` : 'Bekijk de grafiek';
      cards.push(`<h3>${I.drop}Water</h3><p class="val ${tap.flow > 0 ? 'flow' : ''}">${tap.flow == null ? (day ? nl(day.liters, 0) : '–') : nl(tap.flow)}<small>${tap.flow == null ? 'liter vandaag' : 'liter per minuut'}</small></p>${tap.flow == null && day ? '' : `<p class="sub">${sub}</p>`}<button class="whole" data-water aria-haspopup="dialog" aria-label="Water, grafiek bekijken">${I.next}</button>`);
    }
    const ev = charger();
    if (ev) {
      const done = entities['sensor.laadpaal_sessie'], cars = [['Tesla', 'sensor.tesla_accu'], ['Cupra', 'sensor.cupra_accu']].filter(([n, id]) => entities[id] && !(n === 'Tesla' && hasTesla())); // de Tesla heeft een eigen kaart
      const info = ev.byCar ? 'Gemeten door de Tesla, de laadpaal geeft niets door' : ev.gone ? goneSince(ev) : [ev.kw != null ? ev.text : null, done && (ev.busy || done.state > 0) ? `${nl(done.state)} kWh deze beurt` : null].filter(Boolean).join(', ');
      cards.push(`<h3>${I.plug}Laadpaal</h3><p class="val ${ev.kw == null ? 'text' : ''} ${ev.error ? 'warn' : ev.busy ? 'charge' : ''}">${ev.kw == null ? ev.text : `${nl(ev.kw)}<small>kW</small>`}</p>${info ? `<p class="sub">${info}</p>` : ''}${cars.length ? `<div class="cars">${cars.map(([n, id]) => { const v = Math.max(0, Math.min(100, entities[id].state)); return `<span>${n}<b>${Math.round(v)}%</b><i class="bar" aria-hidden="true"><i style="width:${v}%"></i></i></span>`; }).join('')}</div>` : ''}<button class="whole" data-paal aria-haspopup="dialog" aria-label="Laadpaal, grafieken en alle gegevens">${I.next}</button>`);
    }
    if (hasTesla()) {
      const t = tesla(), part = Math.max(0, Math.min(100, t.level ?? 0)), lines = [chargeLine(), ...tempLines()].filter(Boolean), news = updateLine();
      cards.push(`<h3>${I.car}Tesla</h3><p class="val ${t.level === null ? 'text' : ''} ${t.busy ? 'charge' : ''}">${t.level === null ? 'Geen verbinding' : `${nl(t.level, 0)}%<small>${t.range ?? ''}</small>`}</p>${t.level === null ? '' : `<div class="bar ${part < 20 ? 'low' : ''}" aria-hidden="true"><i style="width:${part}%"></i></div>`}${lines.map((l) => `<p class="sub">${l}</p>`).join('')}${news ? `<p class="sub news">${news}</p>` : ''}<button class="whole" data-tesla aria-haspopup="dialog" aria-label="Tesla, alle gegevens bekijken">${I.next}</button>`);
    }
    if (hasBambu()) {
      const p = printCard();
      cards.push(`<h3>${I.cube}3D-printer</h3><p class="val ${p.time ? '' : 'text'} ${p.warn ? 'warn' : ''}">${p.big}${p.small ? `<small>${p.small}</small>` : ''}</p>${p.progress == null ? '' : `<div class="bar" role="img" aria-label="${Math.round(p.progress)} procent geprint"><i style="width:${p.progress}%"></i></div>`}${p.lines.map((l) => `<p class="sub">${l}</p>`).join('')}<button class="whole" data-bambu aria-haspopup="dialog" aria-label="3D-printer, alle gegevens bekijken">${I.next}</button>`);
    }
    const lock = entities['lock.voordeur']?.state, bell = entities['binary_sensor.deurbel']?.state, cam = entities['camera.voordeur'];
    if (lock || bell || cam) {
      const locked = lock === 'locked', busy = ['locking', 'unlocking', 'opening'].includes(lock), text = { locked: 'Op slot', locking: 'Gaat op slot', unlocking: 'Gaat open', opening: 'Gaat open', jammed: 'Slot klemt' }[lock] ?? 'Van slot';
      const rings = bell === 'on', val = rings ? 'Er wordt aangebeld' : lock ? text : bell ? 'Niemand belt aan' : cam.state === 'unavailable' ? 'Camera niet bereikbaar' : 'Deurbelcamera';
      const lockButton = lock ? `<button class="act" data-lock="lock.voordeur" ${busy ? 'disabled' : ''}>${!locked ? 'Vergrendelen' : Date.now() < sure ? 'Tik nog eens om te openen' : 'Ontgrendelen'}</button>` : '';
      const camButton = cam ? `<button class="act" data-cam="camera.voordeur" ${lock ? `aria-label="Deurbelcamera bekijken">${I.cam}` : '>Camera bekijken'}</button>` : '';
      cards.push(`<h3>${rings || !lock ? I.bell : locked ? I.lock : I.open}Voordeur</h3><p class="val ${lock ? '' : 'text'} ${rings || (lock && !locked) ? 'warn' : ''}">${val}</p>${lockButton || camButton ? `<div class="acts">${lockButton}${camButton}</div>` : ''}`);
    }
    // Alleen vervangen wat veranderde: zo verspringt de rij niet en gaat een tik niet verloren.
    const box = $('cards');
    while (box.children.length > cards.length) box.lastChild.remove();
    cards.forEach((x, i) => { const a = box.children[i] ?? box.appendChild(document.createElement('article')); if (a.shown !== x) { a.shown = x; a.innerHTML = x; } });
    if (cardCount !== null && cardCount !== cards.length) dispatchEvent(new Event('resize'));
    cardCount = cards.length;
  }

  // Het kamerpaneel wordt één keer opgebouwd en daarna bijgewerkt, zodat je kunt blijven schuiven.
  // Een airco die er wel is, maar nog niet (goed) gekoppeld: laten zien waar hij komt.
  function missing(id) {
    if (!session.live || !SLOTS.some((s) => s.id === id)) return '';
    if (session.map[id]) return `<div class="unlinked"><span>${id.includes('airco') ? 'Airco' : 'Verwarming'}<small>Nu niet bereikbaar</small></span></div>`;
    return id.includes('airco') ? '<div class="unlinked"><span>Airco<small>Nog niet gekoppeld</small></span><button class="act" data-setup>Koppelen</button></div>' : '';
  }
  let roomShape = '';
  const tones = (id) => (LAMPS[id].colors ? shades(id) : []);
  function renderRoom() {
    if (!room) return;
    const airco = `climate.airco_${room}`;
    const el = $('room'), lights = Object.entries(LAMPS).filter(([id, l]) => l.room === room && entities[id]), climate = `climate.${room}`, cover = `cover.${room}`, cam = Object.keys(CAMERAS).find((id) => CAMERAS[id].room === room && entities[id]), plugs = Object.keys(PLUGS).filter((id) => PLUGS[id].room === room && hasPlug(id)), apps = Object.keys(APPLIANCES).filter((a) => APPLIANCES[a].room === room && has(a)), things = Object.keys(GADGETS).filter((g) => GADGETS[g].room === room && hasGadget(g));
    const t = entities[`sensor.${room}_temperatuur`], h = entities[`sensor.${room}_vocht`];
    const shape = [room, session.version, climate in entities, airco in entities, cover in entities, session.live && session.map[airco], !!t, !!h, ...lights.map(([id]) => `${tones(id).length}${lampMeter(id) ? 'm' : ''}${scenesOf(id)}`)].join();
    if (roomShape !== shape) {
      roomShape = shape;
      el.innerHTML = `<header><h2>${ROOMS[room].name}</h2><button class="x" data-close="room" aria-label="Sluiten">${I.close}</button></header>
        <p class="facts" id="r-facts"></p>
        ${t || h ? `<button class="use" data-temps="${room}" aria-haspopup="dialog">${I.temp}<span>${t ? 'Temperatuur' : 'Luchtvochtigheid'}</span><b id="r-temp"></b>${I.next}</button>` : ''}
        ${lights.map(([id, l]) => `<div class="light" data-row="${id}"><button class="switch" role="switch" data-toggle="${id}" aria-label="${l.name}"></button><span>${l.name}</span><b></b><input type="range" min="0" max="255" ${entities[id].attributes.dim === false ? 'hidden' : ''} data-bright="${id}" aria-label="Helderheid ${l.name}">${favBar(id)}${toneHtml(id, tones(id))}</div>${lampMeter(id) ? `<button class="use" data-meter="${id}" aria-haspopup="dialog" aria-label="Stroomverbruik ${l.name}">${I.plug}<span>Stroomverbruik</span><b></b>${I.next}</button>` : ''}`).join('')}
        ${[climate, airco].map((id) => (entities[id] ? dialHtml(id) : missing(id))).join('')}
        ${entities[cover] ? `<div class="light"><span>Rolluik</span><b id="r-cover"></b><input type="range" min="0" max="100" data-cover="${cover}" aria-label="Rolluik open"></div>` : ''}
        ${plugs.map((id) => { const t = PLUGS[id].toggle, sw = t && entities[t], use = `<button class="use" data-plug="${id}" aria-haspopup="dialog">${sw ? '' : I.plug}<span>${PLUGS[id].name}</span><b></b>${I.next}</button>`; return sw ? `<div class="flipper"><button class="switch" role="switch" data-toggle="${t}" aria-label="${PLUGS[id].name}"></button>${use}</div>` : use; }).join('')}
        ${apps.map((a) => `<button class="use" data-appliance="${a}" aria-haspopup="dialog">${{ wasmachine: I.wash, vaatwasser: I.dish, kookplaat: I.hob }[a]}<span>${APPLIANCES[a].name}</span><b></b>${I.next}</button>`).join('')}
        ${things.map((g) => `<button class="use" data-gadget="${g}" aria-haspopup="dialog">${{ printer: I.print, scale: I.scale }[g]}<span>${GADGETS[g].name}</span><b></b>${I.next}</button>`).join('')}
        ${cam ? `<button class="wide with-icon" data-cam="${cam}">${I.cam}Camera bekijken</button>` : ''}`;
    }
    for (const row of el.querySelectorAll('[data-appliance]')) row.querySelector('b').textContent = short(row.dataset.appliance);
    for (const row of el.querySelectorAll('[data-gadget]')) row.querySelector('b').textContent = brief(row.dataset.gadget);
    if ($('r-temp')) $('r-temp').textContent = [t && `${nl(t.state)}°`, h && `${nl(h.state, 0)}%${t ? ' vocht' : ''}`].filter(Boolean).join(', ');
    $('r-facts').textContent = (t || h || lights.length || entities[climate] || entities[airco] || entities[cover] || cam || plugs.length || apps.length || things.length ? '' : 'In deze kamer is nog niets gekoppeld.');
    for (const row of el.querySelectorAll('[data-row]')) {
      const id = row.dataset.row, on = isOn(id), v = on ? entities[id].attributes.brightness : 0, r = row.querySelector('input');
      row.classList.toggle('on', on); row.querySelector('.switch').setAttribute('aria-checked', String(on));
      row.querySelector('b').textContent = entities[id].state === 'unavailable' ? 'Niet bereikbaar' : !on ? 'Uit' : entities[id].attributes.dim === false ? 'Aan' : `${Math.round(v / 2.55)}%`;
      if (document.activeElement !== r || +r.value !== v) r.value = v;
      r.style.setProperty('--v', `${v / 2.55}%`);
      paintTones(row, id); paintFavs(row, id);
    }
    for (const s of el.querySelectorAll('.flipper .switch')) { const now = entities[s.dataset.toggle]?.state; s.setAttribute('aria-checked', String(now === 'on')); s.disabled = !['on', 'off'].includes(now); }
    for (const b of el.querySelectorAll('[data-meter]')) b.querySelector('b').textContent = lampText(b.dataset.meter);
    paintDials(el); for (const b of el.querySelectorAll('[data-plug]')) b.querySelector('b').textContent = plugText(b.dataset.plug);
    if ($('r-cover')) { const p = entities[cover].attributes.current_position; $('r-cover').textContent = p === 0 ? 'Dicht' : p === 100 ? 'Open' : `${p}% open`; const r = el.querySelector('[data-cover]'); r.value = p; r.style.setProperty('--v', `${p}%`); }
  }

  let blocks = []; // labels die als regels onder elkaar in één kader staan
  function buildLabels(m) {
    const f = m === 'buiten' ? -1 : m; tags = []; labels.innerHTML = '';
    for (const [k, r] of Object.entries(ROOMS)) if (r.f === f && r.label) {
      const el = document.createElement('button'); el.className = 'tag'; el.dataset.room = k; labels.append(el);
      tags.push({ el, room: k, at: [r.label[0], FLOOR_Y[f] + 0.1, r.label[1]] });
    }
    for (const [id, l] of Object.entries(LAMPS)) if (entities[id] && ROOMS[l.room].f === f) for (const x of [l.x, l.twin]) if (x != null) {
      const el = document.createElement('button'); el.className = l.stack ? 'tag use' : 'lamp'; el.dataset.lamp = id; el.innerHTML = l.stack ? '' : ['tree', 'string'].includes(l.kind) ? I.tree : I.bulb + (l.kind === 'tractor' ? '<i></i>' : ''); el.title = `${l.name}: klik voor aan of uit, rechtsklik voor meer`; labels.append(el);
      tags.push({ el, lamp: id, stack: l.stack, at: l.tag ? [l.tag[0], (f < 0 ? 0 : FLOOR_Y[f]) + l.tag[2], l.tag[1]] : [x, (f < 0 ? 0 : FLOOR_Y[f]) + l.h + (l.kind === 'wall' ? 0 : 0.1), l.d], low: l.kind === 'tractor' ? [l.x, FLOOR_Y[f] + 1.45, l.d] : l.kind === 'hex' && [l.x, FLOOR_Y[f] + 0.5, l.d], dodge: l.kind === 'tractor' || !!l.stack });
    }
    for (const [id, c] of Object.entries(CAMERAS)) if (entities[id] && ROOMS[c.room].f === f) {
      const el = document.createElement('button'), text = c.bell ? 'Deurbelcamera bekijken' : `Camera van ${ROOMS[c.room].name} bekijken`; el.className = 'cam'; el.dataset.cam = id; el.innerHTML = c.bell ? I.bell : I.cam; el.title = text; el.setAttribute('aria-label', text); labels.append(el);
      tags.push({ el, cam: id, at: [c.x, (f < 0 ? 0 : FLOOR_Y[f]) + c.h + (c.mount ? 0 : 0.1), c.d], low: c.mount && [c.x, FLOOR_Y[f] + 0.95, c.d] });
    }
    for (const [id, p] of Object.entries(PLUGS)) if (hasPlug(id) && ROOMS[p.room].f === f) {
      const el = document.createElement('button'); el.className = 'tag use'; el.dataset.plug = id; el.setAttribute('aria-haspopup', 'dialog'); el.title = id === PRINTER && hasBambu() ? 'Alles van de 3D-printer' : p.toggle ? `${p.name}: schakelen en stroomverbruik` : `Stroomverbruik ${p.name}`; labels.append(el);
      tags.push({ el, plug: id, stack: p.stack, dodge: true, at: [p.x, (f < 0 ? 0 : FLOOR_Y[f]) + p.h, p.d] });
    }
    for (const [a, p] of Object.entries(APPLIANCES)) if (has(a) && ROOMS[p.room].f === f) {
      const el = document.createElement('button'); el.className = 'tag use'; el.dataset.appliance = a; el.setAttribute('aria-haspopup', 'dialog'); el.title = `Alle gegevens van de ${p.name.toLowerCase()}`; labels.append(el);
      tags.push({ el, appliance: a, dodge: true, at: [p.x, FLOOR_Y[f] + p.h, p.d] });
    }
    for (const [g, p] of Object.entries(GADGETS)) if (hasGadget(g) && ROOMS[p.room].f === f) {
      const el = document.createElement('button'); el.className = 'tag use'; el.dataset.gadget = g; el.setAttribute('aria-haspopup', 'dialog'); el.title = `Alle gegevens van de ${p.name.toLowerCase()}`; labels.append(el);
      tags.push({ el, gadget: g, dodge: true, at: [p.x, FLOOR_Y[f] + p.h, p.d] });
    }
    for (const [id, a] of Object.entries(AIRCOS)) if ((entities[id] || (session.live && session.map[id])) && ROOMS[a.room].f === f) {
      const el = document.createElement('button'); el.className = 'tag use'; el.dataset.airco = id; el.setAttribute('aria-haspopup', 'dialog'); el.title = `Airco ${ROOMS[a.room].name}: bedienen en geschiedenis`; labels.append(el);
      tags.push({ el, airco: id, mount: a.mount, dodge: true, at: [a.x, FLOOR_Y[f] + a.h, a.d] });
    }
    if (m === 'buiten') {
      const el = document.createElement('button'); el.className = 'tag sun'; el.dataset.solar = ''; el.setAttribute('aria-haspopup', 'dialog'); el.title = 'Grafiek van de zonnepanelen'; labels.append(el);
      tags.push({ el, solar: true, at: SOLAR.at, low: SOLAR.low });
    }
    if (m === 'buiten') for (const [id, u] of Object.entries(UNITS)) if (entities[`${id}_temperatuur`] || entities[`${id}_energie`]) {
      const el = document.createElement('button'); el.className = 'tag use'; el.dataset.unit = id; el.setAttribute('aria-haspopup', 'dialog'); el.title = u.long; labels.append(el);
      tags.push({ el, unit: id, dodge: true, at: [u.x, UNIT_TOP[0], UNIT_TOP[1]] });
    }
    if (m === 'buiten') {
      const el = document.createElement('button'); el.className = 'tag use'; el.dataset.station = ''; el.setAttribute('aria-haspopup', 'dialog'); el.title = 'Weerstation van de buren'; labels.append(el);
      tags.push({ el, station: true, dodge: true, at: [STATION.x, STATION.h, STATION.d] });
    }
    if (m === 'buiten' && hasTesla()) { // binnen staan de gegevens op de kaart
      const el = document.createElement('button'); el.className = 'tag use'; el.dataset.tesla = ''; el.setAttribute('aria-haspopup', 'dialog'); el.title = 'Alle gegevens van de Tesla'; labels.append(el);
      tags.push({ el, tesla: true, dodge: true, at: [TESLA.x, TESLA.h, TESLA.d] });
    }
    if (m === 'buiten' && charger()) {
      const el = document.createElement('button'); el.className = 'tag'; el.dataset.charger = ''; el.setAttribute('aria-haspopup', 'dialog'); el.title = 'Alle gegevens van de laadpaal'; labels.append(el);
      tags.push({ el, charger: true, at: [CHARGER.x, CHARGER.h, CHARGER.d] });
    }
    blocks = [...new Set(tags.filter((t) => t.stack).map((t) => t.stack[0]))].map((name) => {
      const all = tags.filter((t) => t.stack?.[0] === name).sort((a, b) => a.stack[1] - b.stack[1]), frame = document.createElement('div'); frame.className = 'frame'; frame.setAttribute('aria-hidden', 'true'); labels.prepend(frame);
      const block = { all, lead: all[0], rest: all.slice(1), frame, seen: false, wide: 0, tall: 0, stale: true }; for (const t of all) { t.block = block; t.el.classList.add('joined'); t.el.classList.toggle('top', t === all[0]); } return block;
    });
    renderLabels();
  }
  function renderLabels() {
    const weer = stationText(), knop = `Weerstation buren: ${weer}`; if ($('station').textContent !== knop) $('station').textContent = knop;
    for (const t of tags) {
      if (t.charger) { // alleen lezen: het vermogen of de status bij de paal
        const ev = charger(), x = ev ? `<b>Laadpaal</b><span class="${ev.busy ? 'charge' : ''}">${ev.busy && ev.kw != null ? `${nl(ev.kw)} kW` : ev.text}</span>` : '';
        if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } t.el.hidden = !ev; continue;
      }
      if (t.solar) {
        const p = solarNow(), x = `<b>${I.sun}Zonnepanelen</b><span>${p == null ? 'Bekijk de grafiek' : `${nl(p, 2)} kW`}</span>`;
        if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue;
      }
      if (t.tesla) { const x = `<b>Tesla</b><span class="${tesla().busy ? 'charge' : ''}">${teslaLabel()}</span><i></i>`; if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue; }
      if (t.station) { const x = `<b>Weerstation</b><span>${weer}</span><i></i>`; if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue; }
      if (t.unit) { const a = entities[`${t.unit}_temperatuur`], e = entities[`${t.unit}_energie`], x = `<b>${UNITS[t.unit].name}</b><span>${[a && `${nl(a.state)}°`, e && `${nl(e.state, 0)} kWh`].filter(Boolean).join(' · ')}</span><i></i>`; if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue; }
      if (t.plug) { const x = hasPlug(t.plug) ? `<b>${PLUGS[t.plug].name}</b><span>${plugText(t.plug)}</span><i></i>` : ''; if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue; }
      if (t.appliance) { const x = has(t.appliance) ? `<b>${APPLIANCES[t.appliance].name}</b><span>${short(t.appliance)}</span><i></i>` : ''; if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue; }
      if (t.airco) { // gemeten temperatuur en wat hij doet, in de kleur van de stand
        const e = entities[t.airco], now = e?.attributes.current_temperature, x = `<b>Airco</b><span>${!e ? 'Niet bereikbaar' : `${now == null ? '' : `${nl(now)}°`}<em style="color:${(MODE[busy(e.state, e.attributes.hvac_action)] ?? MODE.off)[1]}">${doing(e)}</em>`}</span><i></i>`;
        if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue;
      }
      if (t.gadget) { const x = `<b>${GADGETS[t.gadget].name}</b><span>${brief(t.gadget)}</span><i></i>`; if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } continue; }
      if (t.cam) { t.el.classList.toggle('ring', !!CAMERAS[t.cam].bell && entities['binary_sensor.deurbel']?.state === 'on'); continue; }
      if (t.lamp && t.stack) { const a = entities[t.lamp], on = isOn(t.lamp), x = a ? `<b>${LAMPS[t.lamp].name}</b><span class="${on ? '' : 'out'}">${a.state === 'unavailable' ? 'Niet bereikbaar' : !on ? 'Uit' : a.attributes.dim === false ? 'Aan' : `Aan · ${Math.round(a.attributes.brightness / 2.55)}%`}</span><i></i>` : ''; if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; } }
      if (t.lamp) { t.el.classList.toggle('on', isOn(t.lamp)); t.el.setAttribute('aria-label', `${LAMPS[t.lamp].name} ${isOn(t.lamp) ? 'uit' : 'aan'}zetten`); }
      else {
        const temp = entities[`sensor.${t.room}_temperatuur`], h = entities[`sensor.${t.room}_vocht`];
        const x = `<b>${ROOMS[t.room].name}</b>${temp || h ? `<span>${temp ? `${nl(temp.state)}°` : ''}${h ? `<em>${nl(h.state, 0)}%</em>` : ''}</span>` : ''}`;
        if (t.shown !== x) { t.shown = x; t.el.innerHTML = x; }
      }
    }
  }

  function renderLink() { $('link').textContent = session.link === 'ok' && !session.control ? 'Alleen kijken' : LINK[session.link]; $('link').dataset.link = session.link; }
  function render() {
    if (version !== session.version) { const first = version < 0; version = session.version; if (!first) buildLabels(mode); }
    // Alleen melden als er net gebeld wordt, niet bij het openen van de app.
    const bell = entities['binary_sensor.deurbel']?.state ?? null;
    if (bell === 'on' && ringing === 'off') toast('Er wordt aangebeld bij de voordeur.');
    ringing = bell;
    renderLink(); renderHead(); renderCards(); renderLabels(); renderRoom();
  }
  return {
    room: () => room,
    openSetup: setup.open,
    render, buildLabels, tick() { renderHead(); renderLabels(); }, // ook de resterende tijd bij de apparaten
    setMode(m) { mode = m; ui.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === String(mode)))); },
    placeLabels(project, front, behindHouse, tall, hung) { // hung: hangt er nu iets zichtbaars aan die muur
      // tall: de muur tussen de tweede kinderkamer en de Game Room staat hoog
      const nav = ui.querySelector('.floors'), navBottom = innerWidth <= 760 ? nav.offsetTop + nav.offsetHeight : 0;
      const taken = [], leads = [], out = mode === 'buiten', bottom = ui.querySelector('.scenes').getBoundingClientRect().top;
      // Een label hoort bij zijn plek in huis: valt die buiten beeld of achter een balk, dan is het label weg. Het schuift nooit mee langs de rand.
      for (const t of tags) {
        // Zakt de voormuur weg, dan zakt het knopje van de camera mee.
        const [x, y, inView] = project(...(t.low && front > 0.1 && !(tall && t.dodge) ? t.low : t.at));
        const shown = inView && x >= 0 && x <= innerWidth && y >= navBottom && y <= bottom, loose = t.plug || t.station || t.tesla || t.charger || LAMPS[t.lamp]?.kind === 'garden'; // los van de gevel: te zien zolang het huis er niet voor staat
        // Buitenlampen alleen tonen aan de kant van het huis die je ziet.
        const ok = shown && !(t.mount && !hung(t.mount)) && !(tall && front > 0.1 && t.lamp && !t.stack && LAMPS[t.lamp].kind === 'hex') && !(out && loose && behindHouse(...t.at)) && (!out || t.solar || loose || (t.at[2] < 0 ? front > -0.1 : front < 0.1));
        t.spot = [x, y]; t.el.style.visibility = ok ? 'visible' : 'hidden'; if (!ok) continue;
        const key = `${innerWidth} ${t.shown}`; const round = !t.stack && (t.lamp || t.cam); if (t.size?.[0] !== key) { if (t.stack) { t.el.style.minWidth = ''; t.block.stale = true; } t.size = [key, round ? 34 : t.el.offsetWidth, round ? 34 : t.stack ? t.el.getBoundingClientRect().height : t.el.offsetHeight]; } // alleen meten als de tekst veranderde
        if (!t.dodge) taken.push([x, y, t.size[1], t.size[2]]);
      }
      // Het blok telt bij het uitwijken als één groot label. De andere kaders gaan mee met het bovenste en zijn even breed.
      for (const b of blocks) {
        b.seen = b.lead.el.style.visibility === 'visible'; b.frame.style.visibility = b.seen ? 'visible' : 'hidden'; for (const t of b.rest) t.el.style.visibility = b.seen ? 'visible' : 'hidden'; if (!b.seen) continue;
        for (const t of b.rest) if (!t.size) { t.size = ['', t.el.offsetWidth, t.el.getBoundingClientRect().height]; b.stale = true; }
        if (!b.stale) continue; b.stale = false; b.wide = Math.max(...b.all.map((t) => t.size[1])); b.tall = b.all.reduce((n, t) => n + t.size[2], 0);
        for (const t of b.all) t.el.style.minWidth = `${b.wide}px`; b.frame.style.width = `${b.wide}px`; b.frame.style.height = `${b.tall}px`;
      }
      // Stroomlabels (en de tractor) wijken uit voor de andere labels en knoppen, met een lijntje naar het apparaat. De vorige plek gaat voor, zodat ze niet heen en weer springen.
      for (const t of tags) {
        if (t.block && t !== t.block.lead) continue;
        let [x, y] = t.spot; const top = t.block?.seen && t.block, sink = top ? (top.tall - t.size[2]) / 2 : 0;
        if (t.dodge && t.el.style.visibility === 'visible') {
          const w = top ? top.wide : t.size[1], h = top ? top.tall : t.size[2]; y += sink; const free = ([a, b]) => !((t.airco || t.gadget) && y + b - h / 2 < navBottom + 2) && taken.every(([X, Y, W, H]) => Math.abs(x + a - X) >= (w + W) / 2 + 2 || Math.abs(y + b - Y) >= (h + H) / 2 + 2);
          // Bij de huishoudelijke apparaten kruisen de lijntjes elkaar liever niet.
          const open = [t.moved, ...DODGE, ...(t.appliance || t.plug ? FAR : [])].filter((o) => o && free(o)), go = (t.appliance && open.find((o) => !leads.some((l) => crosses(l, [[x, y], [x + o[0], y + o[1]]])))) || (open[0] ?? (top ? ROOMY.find(free) : undefined) ?? DODGE[0]); leads.push([[x, y], [x + go[0], y + go[1]]]);
          t.moved = FAR.includes(go) || (go !== DODGE[0] && free([go[0] * 0.5, go[1] * 0.5])) ? null : go;
          const far = Math.hypot(...go), rim = far && Math.min(Math.abs(w / 2 * far / (go[0] || 1e-3)), Math.abs((h / 2 + (go[1] < 0 ? sink : -sink)) * far / (go[1] || 1e-3))); // van het midden tot de rand van het label
          t.el.classList.add('led'); t.el.style.setProperty('--line', `${Math.max(0, far - rim).toFixed(0)}px`); t.el.style.setProperty('--turn', `${Math.atan2(-go[1], -go[0]).toFixed(3)}rad`); t.el.style.setProperty('--edge-at', `${rim.toFixed(0)}px`);
          x += go[0]; y += go[1]; taken.push([x, y, w, h]); y -= sink;
          if (top) { top.frame.style.transform = `translate(${x.toFixed(1)}px,${(y + sink).toFixed(1)}px) translate(-50%,-50%)`; let under = y + t.size[2] / 2; for (const r of top.rest) { r.el.style.transform = `translate(${x.toFixed(1)}px,${(under + r.size[2] / 2).toFixed(1)}px) translate(-50%,-50%)`; under += r.size[2]; } }
        }
        t.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
      }
    },
  };
}
