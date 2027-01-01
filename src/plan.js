// De plattegrond van het huis in meters, opgemeten uit de bouwtekeningen.
// x = van links (0) naar rechts (5,70) gezien vanaf de straat.
// d = diepte vanaf de binnenkant van de voorgevel (0) naar de achtertuin.

import { XMAS } from './season.js';

export const W = 5.7;
export const FLOOR_Y = [0, 2.9, 5.65];
export const WALL_H = [2.65, 2.75, 3.8];
export const RIDGE_D = 3.35;
export const RIDGE_Y = 9.4;

// Hoogte van het dak boven een punt (het hoofddak en de punt aan de voorkant).
export const mainRoof = (d) => RIDGE_Y - 1.08 * Math.abs(d - RIDGE_D);
export const gableRoof = (x) => RIDGE_Y - 1.26 * Math.abs(x - W / 2);
export const roofAt = (x, d) => (d < RIDGE_D ? Math.max(mainRoof(d), gableRoof(x)) : mainRoof(d));

const door = (s0, s1, y1 = 2.1, extra = {}) => ({ type: 'door', s0, s1, y0: 0, y1, ...extra });
const win = (s0, s1, y0, y1, extra = {}) => ({ type: 'window', s0, s1, y0, y1, ...extra });

// axis 'x': muur evenwijdig aan de straat op diepte `at`. axis 'd': muur van voor naar achter op x = `at`.
// at = hart van de muur, t = dikte, side = buitenmuur aan die kant.
export const WALLS = [
  // ---- begane grond
  { f: 0, axis: 'x', at: -0.175, t: 0.35, from: -0.15, to: 5.85, side: 'front', open: [
    door(1.03, 2.05, 2.35, { type: 'frontdoor', room: 'hal' }),
    door(3.26, 4.56, 2.35, { type: 'french', room: 'keuken' })] },
  { f: 0, axis: 'x', at: 10.7, t: 0.35, from: -0.15, to: 5.85, side: 'back', mount: 'back', open: [
    door(0.5, 5.2, 2.35, { type: 'sliding', room: 'woonkamer' })] },
  { f: 0, axis: 'd', at: -0.075, t: 0.15, from: 0, to: 5.15, side: 'left', open: [] },
  { f: 0, axis: 'd', at: -0.075, t: 0.15, from: 5.15, to: 10.53, side: 'left', inner: 'blue', mount: 'left', open: [] },
  { f: 0, axis: 'd', at: 5.775, t: 0.15, from: 0, to: 10.53, side: 'right', mount: 'right', open: [] },
  // Muur met de airco: blijft hoog als je vanaf de tuinkant kijkt.
  { f: 0, axis: 'x', at: 5.15, t: 0.1, from: 0, to: 1.35, mount: 'closet', tallFrom: 'back', open: [] },
  { f: 0, axis: 'd', at: 1.3, t: 0.1, from: 3.35, to: 5.1, open: [door(4.18, 5.0, 2.1, { out: true, far: true, id: 'trapkast' })] },
  { f: 0, axis: 'x', at: 3.85, t: 0.08, from: 0, to: 0.95, open: [] },
  { f: 0, axis: 'x', at: 2.27, t: 0.08, from: 0, to: 1.01, skins: ['plaster', 'wallTile'], open: [] },
  { f: 0, axis: 'd', at: 0.97, t: 0.08, from: 0.92, to: 2.23, skins: ['plaster', 'wallTile'], open: [door(1.05, 1.9, 2.1, { out: true, id: 'wc' })] },
  { f: 0, axis: 'x', at: 0.92, t: 0.08, from: 0, to: 1.01, skins: ['wallTile', 'plaster'], open: [] },
  { f: 0, axis: 'd', at: 0.82, t: 0.06, from: 0, to: 0.88, open: [door(0.06, 0.82, 2.1, { out: true, id: 'meterkast' })] },
  { f: 0, axis: 'x', at: 3.4, t: 0.1, from: 1.3, to: 3.06, open: [door(1.42, 2.32, 2.1, { id: 'woonkamer' })] },
  { f: 0, axis: 'd', at: 2.42, t: 0.1, from: 0, to: 3.35, skins: ['plaster', 'wallpaper'], open: [] },
  // ---- 1e verdieping (per kamer een eigen wandafwerking)
  { f: 1, axis: 'x', at: -0.175, t: 0.35, from: -0.15, to: 2.68, roof: true, side: 'front', inner: 'bigTile', open: [
    win(0.98, 2.32, 0.6, 2.05, { room: 'badkamer', blind: true })] },
  { f: 1, axis: 'x', at: -0.175, t: 0.35, from: 2.68, to: 5.85, roof: true, side: 'front', open: [
    win(3.51, 4.84, 0.6, 2.05, { room: 'slaapkamer2', shutter: true })] },
  { f: 1, axis: 'x', at: 8.6, t: 0.2, from: -0.15, to: 5.85, roof: true, side: 'back', inner: 'beige', open: [] },
  { f: 1, axis: 'd', at: -0.075, t: 0.15, from: 0, to: 2.25, roof: true, side: 'left', inner: 'bigTile', mount: 'l1', open: [] },
  { f: 1, axis: 'd', at: -0.075, t: 0.15, from: 2.25, to: 5.25, roof: true, side: 'left', open: [] },
  { f: 1, axis: 'd', at: -0.075, t: 0.15, from: 5.25, to: 8.5, roof: true, side: 'left', inner: 'beige', open: [] },
  { f: 1, axis: 'd', at: 5.775, t: 0.15, from: 0, to: 3.17, roof: true, side: 'right', inner: 'mural', open: [] },
  { f: 1, axis: 'd', at: 5.775, t: 0.15, from: 3.17, to: 5.25, roof: true, side: 'right', open: [] },
  { f: 1, axis: 'd', at: 5.775, t: 0.15, from: 5.25, to: 8.5, roof: true, side: 'right', inner: 'rosettes', open: [] },
  { f: 1, axis: 'x', at: 5.25, t: 0.1, from: 0, to: 2.35, roof: true, skins: ['beige', 'plaster'], open: [door(1.32, 2.3, 2.1, { id: 'slaapkamer1' })] },
  { f: 1, axis: 'x', at: 5.25, t: 0.1, from: 2.35, to: 3.7, roof: true, skins: ['beige', 'plaster'], mount: 'art1', tallFrom: 'back', open: [] },
  { f: 1, axis: 'x', at: 5.25, t: 0.1, from: 4.71, to: 5.7, roof: true, skins: ['beige', 'plaster'], open: [] },
  { f: 1, axis: 'd', at: 2.68, t: 0.1, from: 0, to: 1.95, roof: true, skins: ['plaster', 'bigTile'], open: [] },
  { f: 1, axis: 'd', at: 2.68, t: 0.1, from: 1.95, to: 5.2, roof: true, skins: ['plaster', 'fans'], open: [door(2.16, 3.08, 2.1, { id: 'slaapkamer2' })] },
  { f: 1, axis: 'x', at: 3.17, t: 0.1, from: 2.73, to: 5.7, roof: true, open: [] },
  { f: 1, axis: 'x', at: 2.25, t: 0.1, from: 0, to: 1.35, roof: true, skins: ['plaster', 'bigTile'], open: [] },
  { f: 1, axis: 'x', at: 1.95, t: 0.1, from: 1.25, to: 2.63, roof: true, skins: ['plaster', 'bigTile'], open: [door(1.42, 2.32, 2.1, { id: 'badkamer' })] },
  { f: 1, axis: 'd', at: 1.3, t: 0.1, from: 1.95, to: 2.3, roof: true, skins: ['plaster', 'bigTile'], open: [] },
  // ---- zolder
  { f: 2, axis: 'x', at: -0.175, t: 0.35, from: -0.15, to: 5.85, side: 'front', mount: 'f2', roof: true, open: [
    win(2.5, 3.28, 0.95, 1.85, { room: 'zolderkamer', shutter: true })] },
  { f: 2, axis: 'x', at: 5.95, t: 0.1, from: 0, to: 5.7, side: 'back', mount: 'b2', roof: true, open: [] },
  { f: 2, axis: 'd', at: -0.075, t: 0.15, from: 0, to: 5.9, side: 'left', mount: 'l2', roof: true, open: [] },
  { f: 2, axis: 'd', at: 5.775, t: 0.15, from: 0, to: 5.9, side: 'right', mount: 'r2', roof: true, open: [] },
  { f: 2, axis: 'd', at: 1.97, t: 0.1, from: 0, to: 3.73, roof: true, skins: ['farm', 'plaster'], open: [] },
  { f: 2, axis: 'x', at: 3.7, t: 0.1, from: 1.92, to: 3.4, roof: true, open: [door(2.32, 3.28, 2.1, { id: 'zolderkamer' })] },
  // Muur met de lichtpanelen: blijft hoog als je vanaf de tuinkant kijkt.
  { f: 2, axis: 'x', at: 3.7, t: 0.1, from: 3.4, to: 5.7, roof: true, mount: 'hex', tallFrom: 'back', open: [] },
];

// Vloeren per kamer: [x0, d0, x1, d1]
export const FLOORS = [
  { f: 0, mat: 'herringbone', r: [[0, 2.27, 5.7, 10.53], [0.97, 0, 5.7, 2.27], [0, 0, 0.97, 0.92]] },
  { f: 0, mat: 'darkTile', r: [[0, 0.92, 0.97, 2.27]] },
  { f: 1, mat: 'planks', r: [[0, 5.1, 5.7, 8.5], [1.27, 1.95, 2.68, 5.1], [2.68, 0, 5.7, 5.1]] },
  { f: 1, mat: 'darkTile', r: [[0, 0, 2.68, 1.95], [0, 1.95, 1.27, 2.25]] },
  { f: 2, mat: 'planks', r: [[1.27, 2.2, 5.7, 5.9], [0, 5.12, 1.27, 5.9], [1.97, 0, 5.7, 2.2]] },
  { f: 2, mat: 'planks', r: [[0, 0, 1.97, 2.2]] },
];

export const ROOMS = {
  woonkamer: { name: 'Woonkamer', f: 0, label: [4.5, 7.3] },
  keuken: { name: 'Keuken', f: 0, label: [4.1, 1.6] },
  hal: { name: 'Hal', f: 0, label: [1.75, 0.7] },
  wc: { name: 'Wc', f: 0 },
  kast: { name: 'Trapkast', f: 0 },
  slaapkamer1: { name: 'Slaapkamer', f: 1, label: [4.4, 7.7] },
  inloopkast: { name: 'Inloopkast', f: 1 },
  slaapkamer2: { name: 'Kinderkamer 1', f: 1, label: [4.5, 0.7] },
  badkamer: { name: 'Badkamer', f: 1, label: [0.8, 0.5] },
  overloop: { name: 'Overloop', f: 1 },
  zolderkamer: { name: 'Kinderkamer 2', f: 2, label: [3.9, 2.9] },
  zolder: { name: 'Zolder', f: 2, label: [2.35, 4.7] },
  // De werkplek achter de muur met de lichtpanelen; open naar de zolder.
  gameroom: { name: 'Game Room', f: 2, label: [4.6, 5.2] },
  buiten: { name: 'Buiten', f: -1 },
};

// Binnendeuren met een plek voor een deursensor (id van de deur in WALLS). auto: een sensor die in Home Assistant zo heet, komt vanzelf mee.
export const DOORS = {
  'binary_sensor.deur_trapkast': { door: 'trapkast', room: 'kast', name: 'Deur trapkast', auto: 'trapkast' },
  'binary_sensor.deur_wc': { door: 'wc', room: 'wc', name: 'Deur wc', auto: 'wc|toilet' },
  'binary_sensor.deur_meterkast': { door: 'meterkast', room: 'hal', name: 'Deur meterkast', auto: 'meterkast' },
  'binary_sensor.deur_woonkamer': { door: 'woonkamer', room: 'hal', name: 'Deur van hal naar woonkamer' },
  'binary_sensor.deur_slaapkamer1': { door: 'slaapkamer1', room: 'slaapkamer1', name: 'Deur slaapkamer' },
  'binary_sensor.deur_slaapkamer2': { door: 'slaapkamer2', room: 'slaapkamer2', name: 'Kamerdeur' },
  'binary_sensor.deur_badkamer': { door: 'badkamer', room: 'badkamer', name: 'Deur badkamer', auto: 'badkamer' },
  'binary_sensor.deur_zolderkamer': { door: 'zolderkamer', room: 'zolderkamer', name: 'Kamerdeur' },
};

// at = inbouwspots van één groep, [x, d] per spot, geteld op foto's (downlights.js); power is dan alleen het zachte strooilicht in de kamer.
// tone = kleur van het licht als de lamp zelf geen kleur doorgeeft. auto = een lamp die in Home Assistant zo heet, komt vanzelf mee.
// Lichtpunten: de plek komt van de symbolen op de bouwtekening. h = hoogte boven de vloer. tag = andere plek voor het knopje.
export const LAMPS = {
  'light.woonkamer': { room: 'woonkamer', name: 'Spots woonkamer', words: 'zithoek', x: 2.7, d: 8.1, h: 2.4, kind: 'spot', power: 4.5, at: [[0.62, 5.9], [0.62, 7.18], [0.62, 8.46], [0.62, 9.75], [2.07, 9.75], [3.52, 9.75], [4.97, 9.75]] },
  'light.eettafel': { room: 'woonkamer', name: 'Eettafel', x: 3.95, d: 5.1, h: 1.75, kind: 'wire', power: 9 },
  'light.keuken': { room: 'keuken', name: 'Keuken', x: 4.0, d: 1.65, h: 2.35, kind: 'spot', power: 3.5, at: [[3.3, 0.85], [4.55, 0.85], [3.3, 2.4], [4.55, 2.4]] },
  'light.hal': { room: 'hal', name: 'Hal', x: 1.7, d: 1.5, h: 2.4, kind: 'drum', power: 6 },
  'light.wc': { room: 'wc', name: 'Wc', x: 0.45, d: 1.55, h: 2.4, kind: 'drum', power: 3.5 },
  'light.trapkast': { room: 'kast', name: 'Trapkast', x: 0.6, d: 4.7, h: 1.8, kind: 'spot', power: 17, tone: '#ffcb8c', auto: 'trapkast' },
  'light.slaapkamer': { room: 'slaapkamer1', name: 'Slaapkamer', x: 2.6, d: 6.5, h: 2.3, kind: 'bigdrum', power: 11 },
  'light.inloopkast': { room: 'inloopkast', name: 'Inloopkast', x: 4.2, d: 4.45, h: 2.3, kind: 'spot', power: 6 },
  'light.overloop': { room: 'overloop', name: 'Overloop', x: 1.95, d: 3.65, h: 2.35, kind: 'drum', power: 5 },
  'light.badkamer': { room: 'badkamer', name: 'Badkamer', x: 1.35, d: 1.0, h: 2.35, kind: 'drum', power: 7 },
  'light.slaapkamer_2': { room: 'slaapkamer2', name: 'Kinderkamer 1', x: 4.2, d: 1.6, h: 1.8, kind: 'kids', power: 8 },
  'light.zolder': { room: 'zolder', name: 'Spots zolder', x: 1.65, d: 3.6, h: 2.45, kind: 'spot', power: 6 },
  'light.wolk': { room: 'gameroom', name: 'Wolk', x: 4.75, d: 5.0, h: 1.75, kind: 'cloud', color: '#3a2bff', power: 8 },
  'light.lichtpanelen': { room: 'gameroom', name: 'Lichtpanelen', stack: ['bureau', 2], x: 4.45, d: 3.78, h: 1.6, kind: 'hex', color: '#0f7dff', power: 2, mount: 'hex', tag: [4.45, 3.78, 1.5] },
  'light.ledstrip': { room: 'gameroom', name: 'Ledstrip kasten', x: 3.5, d: 5.27, h: 1.4, kind: 'strip', color: '#fff0b8', power: 1.5, mount: 'b2' },
  'light.zolderkamer': { room: 'zolderkamer', name: 'Spots Kinderkamer 2', x: 3.3, d: 1.9, h: 2.6, kind: 'spot', power: 8 },
  'light.wasruimte': { room: 'zolder', name: 'Wasruimte', x: 1.78, d: 1.0, h: 1.5, kind: 'drum', power: 4.5 },
  // Houten tractor aan de muur boven het bureau. Zakt de muur, dan zakt hij mee (zie setWall in house.js). Moet voor de kerstboom staan: dan krijgt hij echt licht.
  'light.tractor': { room: 'zolderkamer', name: 'Tractorlamp', words: 'tractor', x: 4.68, d: 3.645, h: 1.62, kind: 'tractor', colors: true, power: 1.3, tag: [4.68, 3.645, 2.02] },
  // Spotjes in de kasten (pucks: x, hoogte, diepte). Ze staan na de kamerlampen: alleen de eerste zeven per verdieping geven schaduw.
  'light.vitrinekast': { room: 'woonkamer', name: 'Vitrinekast', x: 0.72, d: 5.42, h: 1.2, kind: 'pucks', power: 5, pucks: [[0.86, 1.205, 5.42], [0.46, 1.205, 5.42]], shine: [0.74, 1.08, 5.58] },
  'light.vakkenkast': { room: 'woonkamer', name: 'Kast naast keuken', words: 'vakkenkast', x: 5.48, d: 3.6, h: 1.6, kind: 'pucks', power: 6, mount: 'right', pucks: [[5.46, 1.905, 3.9], [5.46, 1.563, 3.9], [5.46, 1.653, 3.3], [5.46, 1.243, 3.3]], shine: [5.2, 1.4, 3.6], tag: [5.4, 3.6, 0.85] },
  'light.voordeur': { room: 'buiten', name: 'Voordeur', x: 0.72, d: -0.35, h: 1.95, kind: 'wall', power: 2.5 },
  // Twee lampen, links en rechts van de schuifpui, die samen aan en uit gaan (twin = x van de tweede).
  'light.achtertuin': { room: 'buiten', name: 'Achtertuin', x: 0.16, twin: 5.54, d: 10.875, h: 1.95, kind: 'wall', power: 2.5 },
  // Vier grondspots op de schuttingen en de lantaarn aan de schuur, samen aan één schakelaar (src/spots.js). Het knopje hangt boven de lantaarn.
  'light.tuinspots': { room: 'buiten', name: 'Tuinspots en schuurlamp', words: 'tuinspots', x: 2.36, d: 18.8, h: 1.82, kind: 'garden', tag: [2.36, 18.8, 2.3] },
};

// De kerstbomen horen bij het seizoen dat in de instellingen gekozen is.
export { XMAS };
if (XMAS) Object.assign(LAMPS, {
  'light.kerstboom': { room: 'woonkamer', name: 'Kerstboom', x: 4.85, d: 9.75, h: 1.2, kind: 'tree', power: 0, gleam: { r: 0.82, h: 0.75, dirs: [100, 170, 240], power: 1.1, reach: 2.9 } },
  // gleam = zachte gloed op de omgeving: drie lichtjes rond de boom (r = afstand, h = hoogte, dirs = richting in graden, 0 = rechts, 90 = straatkant).
  // Kleine bomen aan een slimme stekker: alleen aan en uit. string = lampjes in een spiraal (n, bocht per lampje, straal, onderkant, hoogte).
  'light.kerstboom_slaapkamer2': { room: 'slaapkamer2', name: 'Kerstboom', x: 5.38, d: 2.15, h: 1.0, kind: 'string', plug: true, power: 0, leds: ['#ffd9a0'], string: [24, 1.1, 0.27, 0.2, 0.7], gleam: { r: 0.36, h: 0.45, dirs: [100, 180, 260], power: 0.3, reach: 2.2 } },
  'light.kerstboom_zolderkamer': { room: 'zolderkamer', name: 'Kerstboom', x: 2.95, d: 0.8, h: 1.5, kind: 'string', plug: true, power: 0, leds: ['#ff2a2a', '#1dff5a', '#2a5cff'], string: [90, 2.4, 0.4, 0.27, 1.2], gleam: { r: 0.5, h: 0.6, dirs: [60, 180, 300], power: 0.42, reach: 2.6 } },
});

// Camera's: mount = hangt aan die muur, anders staat hij los. De plek bij slaapkamer2 is een schatting. Het beeld zelf komt pas uit Home Assistant als je een camera opent.
export const CAMERAS = {
  'camera.slaapkamer2': { room: 'slaapkamer2', name: 'Camera', x: 3.05, d: 1.5, h: 1.76 },
  'camera.zolderkamer': { room: 'zolderkamer', name: 'Camera', x: 4.0, d: 0, h: 1.7, mount: 'f2' },
  'camera.voordeur': { room: 'buiten', name: 'Deurbel', x: 0.83, d: -0.37, h: 1.15, bell: true },
};

// Stekkers die het verbruik meten: label op de plek van het apparaat. Alleen uitlezen.
export const PLUGS = {
  // stack: labels met dezelfde naam staan als regels in één kader onder elkaar, in deze volgorde, op de plek van de eerste.
  'sensor.stekker_gamepc': { room: 'gameroom', name: 'Game-pc', stack: ['bureau', 1], words: 'game pc', x: 4.33, d: 4.05, h: 1.3, total: 'sensor.stekker_gamepc_energie', quiet: true },
  'sensor.stekker_printer': { room: 'zolder', name: '3D-printer', words: '3d printer', hint: true, x: 0.98, d: 1.88, h: 1.5, total: 'sensor.stekker_printer_energie', auto: 'sensor.3d_printer_' },
  'sensor.stekker_droger': { room: 'zolder', name: 'Droger', words: 'droger', x: 1.0, d: 0.36, h: 0.95, total: 'sensor.stekker_droger_energie', quiet: true },
  'sensor.stekker_ventilator': { room: 'zolder', name: 'Afzuiging', words: 'afzuiging ventilator', x: 0.4, d: 0.8, h: 1.0, total: 'sensor.stekker_ventilator_energie', quiet: true },
  // quiet: de kWh wel in de grafiek, niet op het label. De plek van deze twee in de kamer is een schatting.
  'sensor.stekker_voeten': { room: 'gameroom', name: 'Voetenverwarmer', stack: ['bureau', 3], x: 4.9, d: 4.3, h: 0.3, total: 'sensor.stekker_voeten_energie', quiet: true, auto: 'sensor.voeten_verwarmer_', toggle: 'switch.stekker_voeten', real: 'switch.voeten_verwarmer' },
  'sensor.stekker_vloerpomp': { room: 'kast', name: 'Vloerverwarming', x: 0.6, d: 4.9, h: 0.6, total: 'sensor.stekker_vloerpomp_energie', auto: 'sensor.trapkast_vloerverwarming_pomp_bg_', tail: '_energy_month' },
  // In de meterkast. total: heeft ook een eigen teller in kWh. auto: begin van de namen in Home Assistant, dan hoeft er niets gekozen te worden. temp en damp: de losse sensor die erbij ligt.
  'sensor.stekker_server': { room: 'hal', name: 'Server', words: 'server', x: 0.17, d: 0.45, h: 1.75, total: 'sensor.stekker_server_energie', auto: 'sensor.server_', temp: 'sensor.server_temperatuur', damp: 'sensor.server_vocht' },
  // In de schuur, aan de wand naar het huis toe. De teller begint elke maand opnieuw (tail). stay: ook laten zien als de stekker er 's winters uit is.
  'sensor.stekker_compressor': { room: 'buiten', name: 'Compressor', stack: ['schuur', 1], x: 0.4, d: 18.62, h: 1.3, total: 'sensor.stekker_compressor_energie', auto: 'sensor.tuin_compressor_', tail: '_energy_month', stay: true },
  'sensor.stekker_filterpomp': { room: 'buiten', name: 'Zwembad filterpomp', stack: ['schuur', 2], x: 0.4, d: 18.62, h: 1.3, total: 'sensor.stekker_filterpomp_energie', auto: 'sensor.tuin_zwembad_filterpomp_', tail: '_energy_month', stay: true },
  'sensor.stekker_warmtepomp': { room: 'buiten', name: 'Zwembad warmtepomp', stack: ['schuur', 3], x: 0.4, d: 18.62, h: 1.3, total: 'sensor.stekker_warmtepomp_energie', auto: 'sensor.tuin_zwembad_warmtepomp_', tail: '_energy_month', stay: true },
  // Bij de deur van de schuur. toggle (ook bij de voetenverwarmer): ook aan en uit te zetten. real: precies deze schakelaar, nooit het kinderslot of een andere instelling van de stekker.
  'sensor.stekker_fietsladers': { room: 'buiten', name: 'Fietsaccu-laders', x: 1.6, d: 20.6, h: 1.3, total: 'sensor.stekker_fietsladers_energie', auto: 'sensor.fiets_accu_opladers_', stay: true, toggle: 'switch.stekker_fietsladers', real: 'switch.fiets_accu_opladers' },
};
if (XMAS) PLUGS['sensor.stekker_slinger'] = { room: 'hal', name: 'Kerstslinger trap', x: 0.15, d: 3.3, h: 1.5, total: 'sensor.stekker_slinger_energie', auto: 'sensor.gang_kerst_slinger_trap_', tail: '_energy_month' };

// Apparaten met een eigen venster. slot = de status; de andere gegevens hebben in Home Assistant hetzelfde begin van de naam.
// tail = einde van de naam van de status, mark = een stand die alleen dit soort apparaat kent.
export const APPLIANCES = {
  wasmachine: { slot: 'sensor.wasmachine', name: 'Wasmachine', room: 'zolder', x: 1.61, d: 0.36, h: 1.1, tail: '', mark: 'program_ended' },
  kookplaat: { slot: 'sensor.kookplaat', name: 'Kookplaat', room: 'keuken', x: 2.78, d: 0.65, h: 0.98, tail: '_status', mark: 'actionrequired' },
  vaatwasser: { slot: 'sensor.vaatwasser', name: 'Vaatwasser', room: 'keuken', x: 3.1, d: 1.37, h: 0.5, tail: '_status', mark: 'actionrequired' },
};

// Airco's binnen met een label in huis: temperatuur en stand, een klik opent het venster. mount = de muur waar hij aan hangt; zakt die weg, dan is de airco met zijn label ook weg.
export const AIRCOS = {
  'climate.airco_woonkamer': { room: 'woonkamer', x: 0.62, d: 5.36, h: 2.3, mount: 'closet' },
  'climate.airco_slaapkamer1': { room: 'slaapkamer1', x: 0.18, d: 6.45, h: 2.32, mount: 'l1' },
};
// Buitendelen van de airco op de aanbouw, links en rechts gezien vanuit de tuin. De rechter is een duo-split voor twee kamers. Elk met een plek voor temperatuur en verbruikte stroom (kWh).
export const UNITS = {
  'sensor.buitenunit_links': { name: 'Airco kinderkamer', long: 'Airco kinderkamer, buitenunit links', x: 4.3 },
  'sensor.buitenunit_rechts': { name: 'Airco slaap- en woonkamer', long: 'Airco slaapkamer en woonkamer, buitenunit rechts', x: 1.7 },
};

// Weerstation op de schuur van de buren rechts, met de website waar de metingen vandaan komen.
export const STATION = { x: 9.65, d: 22.35, h: 3.15, url: 'https://www.knmi.nl/nederland-nu/weer/waarnemingen' };

// De laadpaal bij de ingang van de voortuin.
// Label van de zonnepanelen: midden op de panelen (achterdak), en van voren gezien op de nok.
export const SOLAR = { at: [3.16, 8.1, 4.9], low: [4.7, 8.9, 2.6] };
// Parkeervakken: vier voor het huis en vier bij de speeltuin (de laadpaal staat op de streep tussen de laatste twee).
export const BAY = { x0: -8.3, x1: 1.5, w: 2.45 }, PLAY = { x0: -28.3, x1: -18.5, w: 2.45, charger: -20.95 };
// De eigen Tesla op het parkeervak: plek van het label.
export const TESLA = { x: 0.275, d: -9.95, h: 1.5 };
export const CHARGER = { x: 1.23, d: -3.98, h: 1.55 };
