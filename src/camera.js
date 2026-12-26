// Camera in een venster: live met geluid als dat kan, anders losse beelden. Er wordt alleen iets opgehaald zolang
// het venster open is, rechtstreeks bij je eigen Home Assistant. Er wordt niets bewaard.
import { CAMERAS, ROOMS } from './plan.js';
import { session, snapshot, entities } from './store.js';
import { startLive } from './live.js';

const PAUSE = 1000, RETRY = 4000, TIMEOUT = 15000, AGAIN = 30000, KEY = 'thuis.camerageluid';
const icon = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500H4Z"/>${p}</svg>`;
const ON = icon('<path d="M15 9.200a4 4 0 0 1 0 5.600M17.500 6.500a8 8 0 0 1 0 11"/>'), OFF = icon('<path d="m15.500 9.500 5 5M20.500 9.500l-5 5"/>');

export function makeCamera(close) {
  const el = document.createElement('dialog'); el.id = 'cam'; el.setAttribute('aria-labelledby', 'cam-title');
  el.innerHTML = `<header><h2 id="cam-title"></h2><button class="x" aria-label="Sluiten">${close}</button></header><div class="view"></div><footer><p id="cam-state" role="status"></p><button class="act" id="cam-sound" hidden></button></footer>`;
  document.body.append(el);
  const view = el.querySelector('.view'), state = el.querySelector('#cam-state'), button = el.querySelector('#cam-sound');
  let slot = null, timer, retry, run = 0, stop = null, live = false, video = null, silent = false;
  let loud = false; try { loud = localStorage.getItem(KEY) === 'true'; } catch { /* dan steeds gedempt beginnen */ }
  const say = (text) => { if (state.textContent !== text) state.textContent = text; };

  function next(wait) { clearTimeout(timer); timer = setTimeout(load, wait); }
  function load() { // losse beelden: tijdens het opstarten van live, of als live niet kan
    if (!slot || document.hidden || live) return;
    const url = snapshot(slot), me = ++run;
    if (!url) {
      say(!session.live ? 'Dit is de demo. Na het koppelen zie je hier het beeld van de camera.' : session.link !== 'ok' ? 'Geen verbinding met Home Assistant.' : 'De camera is nu niet bereikbaar.');
      view.replaceChildren(); return next(RETRY);
    }
    const img = new Image(); img.alt = `Beeld van ${title()}`; img.referrerPolicy = 'no-referrer';
    let done = false;
    const finish = (ok) => {
      if (done || me !== run || !slot) return; done = true; clearTimeout(late);
      // Een oud beeld niet laten staan alsof het nu is.
      if (ok) { view.replaceChildren(img); say(stop ? 'Live beeld met geluid wordt gestart…' : 'Live lukt nu niet. Je ziet losse beelden zonder geluid, ongeveer elke seconde een nieuw.'); next(PAUSE); }
      else { view.replaceChildren(); say('Er komt geen beeld binnen. Ik probeer het opnieuw.'); next(RETRY); }
    };
    const late = setTimeout(() => finish(false), TIMEOUT);
    img.onload = () => finish(true); img.onerror = () => finish(false); img.src = url;
  }

  // ---------------------------------------------------------------- live
  function begin() {
    clearTimeout(retry); if (!slot || document.hidden || stop) return;
    if (!session.live || session.link !== 'ok' || !entities[slot] || entities[slot].state === 'unavailable') { retry = setTimeout(begin, RETRY); return; }
    video = document.createElement('video'); video.muted = true; video.autoplay = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('aria-label', `Live beeld van ${title()}`); silent = false;
    // Verborgen in het venster: sommige browsers starten een video die nergens staat niet.
    video.className = 'waiting'; el.append(video);
    stop = startLive(session.map[slot], video, {
      playing() { if (live) return; live = true; run++; clearTimeout(timer); video.className = ''; view.replaceChildren(video); video.play().catch(() => {}); sound(loud, false); },
      failed() { end(); if (!slot) return; next(0); retry = setTimeout(begin, AGAIN); },
      sound(ok) { silent = !ok; show(); },
    });
  }
  function end() { const s = stop; stop = null; live = false; s?.(); video?.remove(); video = null; button.hidden = true; }
  function show() {
    button.hidden = !live || silent; if (!live) return; const on = !video.muted;
    button.innerHTML = `${on ? ON : OFF}<span>${on ? 'Geluid uit' : 'Geluid aan'}</span>`; button.classList.toggle('on', on);
    say(silent ? 'Live. Deze camera stuurt geen geluid mee. Kijk in Home Assistant of ‘Geluid opnemen’ aanstaat.' : on ? 'Live, met geluid.' : 'Live, geluid staat uit.');
  }
  async function sound(on, keep) {
    const v = video; v.muted = !on;
    // Zonder tik mag een browser soms geen geluid geven: dan gedempt verder.
    if (on) try { await v.play(); } catch { v.muted = true; v.play().catch(() => {}); }
    if (keep) { loud = on; try { localStorage.setItem(KEY, String(on)); } catch { /* alleen voor nu */ } }
    if (v === video) show();
  }

  const title = () => { const c = CAMERAS[slot]; return c.bell ? c.name : ROOMS[c.room].name; };
  const halt = () => { run++; clearTimeout(timer); clearTimeout(retry); end(); view.replaceChildren(); };
  button.addEventListener('click', () => { if (live) sound(video.muted, true); });
  el.querySelector('.x').addEventListener('click', () => el.close());
  el.addEventListener('click', (e) => { if (e.target === el) el.close(); });
  el.addEventListener('close', () => { if (el.open) return; slot = null; halt(); });
  // Naar een andere app: beeld en geluid stoppen, bij terugkomst weer starten.
  document.addEventListener('visibilitychange', () => { if (!slot) return; if (document.hidden) halt(); else { say('Beeld ophalen…'); begin(); load(); } });
  return { open(id) { if (el.open) return; halt(); slot = id; el.querySelector('h2').textContent = title(); say('Beeld ophalen…'); el.showModal(); begin(); load(); } };
}
