// Verbinding met Home Assistant. Inloggen gebeurt op de eigen inlogpagina van Home Assistant;
// deze app ziet nooit een wachtwoord. De toegang staat alleen in deze browser.
import { getAuth, createConnection, subscribeEntities, callService, ERR_INVALID_AUTH, ERR_INVALID_AUTH_CALLBACK, ERR_INVALID_HTTPS_TO_HTTP } from 'home-assistant-js-websocket';
import { atHome } from './home.js';
import { findTesla } from './tesla.js';
import { findWallbox, findEarlier } from './wallbox.js';
import { findGadgets } from './gadgets.js';
import { findBambu, bambuIds } from './bambu.js';
import { season, applySeason } from './season.js';
import { tariffs, clean } from './tariffs.js';
import { session, goLive, feed, rebuild, notify, hooks } from './store.js';
import { LAMPS } from './plan.js';

const KEY = { url: 'thuis.ha-adres', tokens: 'thuis.ha-toegang', map: 'thuis.koppeling', control: 'thuis.bedienen', tariffs: 'thuis.tarieven' };
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => (v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)));

let auth = null, conn = null;
// Staat de app op Home Assistant zelf (/local/...), dan is het adres al bekend.
export const address = () => read(KEY.url) ?? (location.pathname.startsWith('/local/') ? location.origin : '');
const options = () => ({ hassUrl: address(), limitHassInstance: true, saveTokens: (t) => write(KEY.tokens, t), loadTokens: () => read(KEY.tokens), redirectUrl: location.origin + location.pathname });

// "192.168.1.20" -> "http://192.168.1.20:8123"
export function cleanAddress(text) {
  let t = text.trim(); if (!t) return null;
  if (!/^https?:\/\//i.test(t)) t = `http://${t}`;
  let u; try { u = new URL(t); } catch { return null; }
  if (u.username || u.password) return null;
  const local = /^[\d.]+$/.test(u.hostname) || u.hostname.endsWith('.local') || !u.hostname.includes('.');
  if (u.protocol === 'http:' && !u.port && local) u.port = '8123';
  return u.origin;
}

// Geeft een foutmelding terug, of gaat door naar de inlogpagina.
export async function login(text) {
  const url = cleanAddress(text);
  if (!url) return 'Dit adres klopt niet. Een voorbeeld: http://192.168.1.20:8123';
  if (location.protocol === 'https:' && url.startsWith('http:')) return 'Deze pagina gebruikt https, dus het adres van Home Assistant moet ook met https beginnen.';
  try { await fetch(`${url}/manifest.json`, { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(6000) }); }
  catch { return `Geen antwoord van ${url}. Klopt het adres, en zit dit apparaat op hetzelfde netwerk?`; }
  write(KEY.url, url); write(KEY.tokens, null);
  await getAuth(options()); return null;
}

export async function logout() {
  try { await auth?.revoke(); } catch { /* server niet bereikbaar: dan alleen hier wissen */ }
  conn?.close();
  for (const k of [KEY.tokens, KEY.map, KEY.control, KEY.tariffs]) write(k, null);
  location.replace(location.pathname);
}

export function setControl(on) { if (session.away) return; session.control = on; write(KEY.control, on); notify(); }

// De koppeling staat ook bij je gebruiker in Home Assistant, zodat iPhone en iPad dezelfde gebruiken.
export async function saveMap(map) {
  session.map = map; write(KEY.map, map); rebuild();
  try { await conn.sendMessagePromise({ type: 'frontend/set_user_data', key: 'thuis_dashboard', value: { map } }); return true; } catch { return false; }
}
// Een lamp die kleur kan, hangt per ongeluk aan de schakelaar van iets anders. Staat er in Home Assistant precies één kleurenlamp
// met zijn naam, dan nemen we die. Een schakelaar die alleen voor deze lamp gekozen is, blijft staan.
function mend() {
  for (const [slot, l] of Object.entries(LAMPS)) {
    const now = session.map[slot]; if (!l.colors || !now?.startsWith('switch.') || Object.values(session.map).filter((id) => id === now).length < 2) continue;
    const fit = Object.entries(session.raw).filter(([id, e]) => id.startsWith('light.') && `${id} ${e.attributes.friendly_name ?? ''}`.toLowerCase().includes(l.words) && e.attributes.supported_color_modes?.some((m) => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(m)));
    if (fit.length === 1) { saveMap({ ...session.map, [slot]: fit[0][0] }); hooks.toast(`${l.name} is nu gekoppeld aan de kleurenlamp in Home Assistant.`); }
  }
}
async function loadMap() {
  try { const r = await conn.sendMessagePromise({ type: 'frontend/get_user_data', key: 'thuis_dashboard' }); if (r?.value?.map) { write(KEY.map, r.value.map); return r.value.map; } } catch { /* dan de kopie op dit apparaat */ }
  return read(KEY.map) ?? {};
}

// Het seizoen staat apart bij je gebruiker, zodat al je apparaten hetzelfde huis tonen.
const SEASON = 'thuis_dashboard_seizoen';
export async function chooseSeason(key) { // geeft een foutmelding terug, of herlaadt de app
  if (key === season) return null;
  if (session.live) try { await conn.sendMessagePromise({ type: 'frontend/set_user_data', key: SEASON, value: key }); } catch { return 'Het seizoen kon niet worden opgeslagen. Is er verbinding met Home Assistant?'; }
  return applySeason(key) ? null : 'Het seizoen kon op dit apparaat niet worden bewaard.';
}
async function loadSeason() { try { return (await conn.sendMessagePromise({ type: 'frontend/get_user_data', key: SEASON }))?.value; } catch { return null; } }

// Energieprijzen: ook bij je gebruiker, met een kopie op dit apparaat.
const TARIFFS = 'thuis_dashboard_tarieven';
const putTariffs = async (list) => { if (session.live) await session.ask({ type: 'frontend/set_user_data', key: TARIFFS, value: { list } }); };
tariffs.list = clean(read(KEY.tariffs));
export async function loadTariffs() {
  if (!session.live) return;
  const r = await session.ask({ type: 'frontend/get_user_data', key: TARIFFS });
  if (r?.value?.list) { tariffs.list = clean(r.value.list); write(KEY.tariffs, tariffs.list); } else if (tariffs.list.length) await putTariffs(tariffs.list); // eerder in de demo ingevuld
}
// Eerst de nieuwste prijzen ophalen, dan pas wijzigen: zo raakt niets kwijt dat op een ander apparaat is ingevuld.
export async function changeTariffs(change) { // geeft een foutmelding terug
  try { await loadTariffs(); const next = clean(change(tariffs.list)); await putTariffs(next); tariffs.list = next; } catch { return 'De prijzen konden niet worden opgeslagen. Is er verbinding met Home Assistant?'; }
  try { write(KEY.tariffs, tariffs.list); } catch { if (!session.live) return 'De prijzen konden op dit apparaat niet worden bewaard.'; } return null;
}

// Ruimte per apparaat, voor het voorstel bij het koppelen. `extra` = instellingen van apparaten, geen dingen om te bedienen.
export const extra = new Set();
// Per apparaat: kamer, merk, model en koppeling (bijvoorbeeld hue), om op te kunnen zoeken.
export const info = {};
export async function loadAreas() {
  try {
    const [areas, devices, list] = await Promise.all(['area', 'device', 'entity'].map((k) => conn.sendMessagePromise({ type: `config/${k}_registry/list` })));
    const name = Object.fromEntries(areas.map((a) => [a.area_id, a.name])), dev = Object.fromEntries(devices.map((d) => [d.id, d]));
    for (const e of list) {
      if (e.entity_category || e.hidden_by) extra.add(e.entity_id);
      const d = dev[e.device_id]; info[e.entity_id] = { area: name[e.area_id ?? d?.area_id], maker: d?.manufacturer, model: d?.model, device: d?.name_by_user ?? d?.name, source: e.platform };
    }
    return Object.fromEntries(list.map((e) => [e.entity_id, info[e.entity_id].area]).filter(([, a]) => a));
  } catch { return {}; }
}

hooks.printerIds = bambuIds;
// Welke gegevens van de Tesla, de 3D-printer, de printer en de weegschaal zijn, staat in de lijst van apparaten van Home Assistant.
async function loadOwn() {
  try { const list = (await session.ask({ type: 'config/entity_registry/list_for_display' }))?.entities, found = findTesla(list), more = findGadgets(list), wall = findWallbox(list);
    const at = {}; for (const e of list ?? []) if (e.di && /^(switch|light|sensor)\./.test(e.ei)) (at[e.di] ??= []).push(e.ei); // welke metingen horen bij dezelfde stekker
    const kin = {}; for (const l of Object.values(at)) { const m = l.filter((x) => x.startsWith('sensor.')); if (m.length > 1 && l.length > m.length) for (const x of l) kin[x] = m; }
    const guards = {}; for (const c of list ?? []) if (c.di && c.ei.startsWith('climate.')) { const own = list.filter((e) => e.di === c.di && e.tk === 'child_lock' && e.ei.startsWith('switch.')); if (own.length === 1) guards[c.ei] = own[0].ei; } // kinderslot van de thermostaat
    const devices = list?.some((e) => e.pl === 'bambu_lab' || e.pl === 'tesla_wall_connector') ? await session.ask({ type: 'config/device_registry/list' }).catch(() => []) : []; // alleen voor de naam van elke AMS en van de oude meter bij de laadpaal
    const maker = findBambu(list, devices), earlier = findEarlier(list, devices, wall);
    if (JSON.stringify([found, more, maker, kin, wall, earlier, guards]) === JSON.stringify([session.tesla, session.gadgets, session.bambu, session.kin, session.wallbox, session.earlier, session.guards])) return; session.tesla = found; session.gadgets = more; session.bambu = maker; session.kin = kin; session.wallbox = wall; session.earlier = earlier; session.guards = guards; session.version++; rebuild(); } catch { /* bij de volgende verbinding opnieuw */ }
}

const link = (state) => { if (session.link !== state) { session.link = state; notify(); } };
function expired() {
  write(KEY.tokens, null); link('uit'); hooks.toast('Je bent uitgelogd bij Home Assistant. Log opnieuw in.');
}

// Bij het openen van de app. Geeft true als de verbinding net gelukt is en er nog niets gekoppeld is.
export async function start() {
  const back = new URLSearchParams(location.search).has('auth_callback');
  if (!back && !read(KEY.tokens)) return false;
  if (!address()) { history.replaceState(null, '', location.pathname); return false; }
  goLive(); session.base = address(); session.away = !(atHome(session.base) && atHome(location.origin)); session.control = !session.away && read(KEY.control) === true; // buitenshuis altijd alleen kijken
  session.send = (domain, service, data, id) => {
    if (session.away || !session.control) return Promise.reject(new Error('Alleen kijken'));
    if (session.link !== 'ok' || !conn?.connected) return Promise.reject(new Error('Geen verbinding'));
    return callService(conn, domain, service, data, { entity_id: id });
  };
  session.ask = (msg) => (conn?.connected ? conn.sendMessagePromise(msg) : Promise.reject(new Error('Geen verbinding'))); // alleen om gegevens op te vragen
  session.follow = (msg, fn, options) => (conn?.connected ? conn.subscribeMessage(fn, msg, options) : Promise.reject(new Error('Geen verbinding')));
  try { auth = await getAuth(options()); }
  catch (err) {
    history.replaceState(null, '', location.pathname);
    link('uit');
    hooks.toast(err === ERR_INVALID_AUTH_CALLBACK || err === ERR_INVALID_AUTH ? 'Het inloggen is niet gelukt. Probeer het opnieuw.' : err === ERR_INVALID_HTTPS_TO_HTTP ? 'Home Assistant moet hier een https-adres hebben.' : 'Home Assistant gaf geen toegang. Probeer het opnieuw.');
    return false;
  }
  if (back) history.replaceState(null, '', location.pathname);
  for (;;) {
    try { conn = await createConnection({ auth }); break; }
    catch (err) {
      if (err === ERR_INVALID_AUTH) { expired(); return false; }
      link('weg'); await new Promise((r) => setTimeout(r, 5000));
    }
  }
  conn.addEventListener('ready', () => { link('ok'); loadOwn(); });
  conn.addEventListener('disconnected', () => link('weg'));
  conn.addEventListener('reconnect-error', expired);
  const [map, shared] = await Promise.all([loadMap(), loadSeason(), loadTariffs().catch(() => {})]); // zonder antwoord: de kopie op dit apparaat
  if (shared && applySeason(shared)) return false; // op een ander apparaat gekozen: opnieuw openen
  session.map = map;
  await new Promise((done) => subscribeEntities(conn, (raw) => { feed(raw); done(); }));
  rebuild(); if (conn.connected) link('ok'); loadOwn(); mend();
  // Een iPhone zet de verbinding stil in de achtergrond: bij terugkomen controleren of ze nog leeft.
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !conn.connected) return;
    const dead = Symbol('dead');
    const r = await Promise.race([conn.ping().catch(() => dead), new Promise((ok) => setTimeout(() => ok(dead), 3000))]);
    if (r === dead) conn.reconnect(true);
  });
  return !Object.keys(session.map).length;
}
