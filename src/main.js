import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildHouse } from './house.js';
import { FLOOR_Y, W, ROOMS, DOORS } from './plan.js';
import { HouseControls } from './controls.js';
import { sunAt, makeSky, makeRain } from './sky.js';
import { entities, isOn, subscribe, charger, chargingCar, linkOf, unplugged } from './store.js';
import { makeDownlights } from './downlights.js';
import { makeUI } from './ui.js';
import { start } from './ha.js';
import { checkUpdate } from './update.js';
import { makeWildlife } from './wildlife.js';
import { makeSnow } from './snow.js';
import { makeMist } from './mist.js';
import { makeHalloween, isHalloween } from './halloween.js';
import { snowAhead } from './forecast.js';
import { SUMMER } from './season.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#0a0d12', 40, 85);
const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 200);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

const house = buildHouse(), zones = house.root.getObjectByName('kookzones');
scene.add(house.root);
const sky = makeSky(); scene.add(sky.mesh);
const fall = makeRain(); scene.add(fall.group);
const wild = makeWildlife(house.outside, camera, (...at) => behindHouse(...at)), snow = makeSnow(house), mist = makeMist(house.outside, () => invalidate()), party = makeHalloween(house.outside, house.neighbours.getObjectByName('kerst'), () => invalidate());

// --- licht: zon, hemel, 7 lampen binnen (met schaduw) en 3 buiten (gloed op de grond).
const hemi = new THREE.HemisphereLight('#bcd3ea', '#5b5140', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff', 2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
sun.shadow.autoUpdate = false; scene.add(sun, sun.target);
const pool = Array.from({ length: 7 }, () => {
  const l = new THREE.PointLight('#ffcf9e', 0, 13, 1.7);
  l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.003; l.shadow.normalBias = 0.03; l.shadow.radius = 3;
  l.shadow.camera.near = 0.08; l.shadow.autoUpdate = false;
  house.root.add(l); return l;
});
const outdoor = ['light.voordeur', 'light.achtertuin'].flatMap((id) => house.lamps[id].spots.map((at) => [id, at])).map(([id, at]) => {
  const l = new THREE.PointLight('#ffcf9e', 0, 5, 1.6); l.position.copy(at); l.userData.id = id; house.root.add(l); return l;
});

const down = makeDownlights(house.root), downs = Object.entries(house.lamps).filter(([, l]) => l.at); // inbouwspots in woonkamer en keuken

// Kastlampjes: klein licht zonder schaduw, alleen op de verdieping die je bekijkt.
const cabinets = Object.entries(house.lamps).filter(([, l]) => l.pucks).map(([id, l]) => {
  const p = new THREE.PointLight('#ffcf9e', 0, 2.4, 1.6); p.position.copy(l.pos); p.userData.id = id; house.root.add(p); return p;
});

// Kerstbomen: drie zachte lichtjes zonder schaduw, die meegaan naar de boom op de verdieping die je bekijkt.
const gleams = Object.values(house.lamps).some((l) => l.gleam) ? [0, 1, 2].map(() => { const p = new THREE.PointLight('#ffbf7a', 0, 3, 1.4); p.name = 'boomgloed'; house.root.add(p); return p; }) : [];

// Buiten zie je de lampen binnen alleen als gloed in de ramen. Ze daar niet meerekenen scheelt de helft van het werk per beeldpunt.
const inside = [...pool, down.light, ...cabinets, ...gleams], lit = (on) => { for (const l of inside) l.visible = on; };

const state = { mode: 'buiten', hour: null, weather: null, party: null }; // party: Halloween zelf aan- of uitgezet, null = vanzelf
let dirty = 3;
const invalidate = () => { dirty = 3; };
const controls = new HouseControls(camera, canvas, document.getElementById('labels'), invalidate);

// --- camerastanden, aangepast aan staand of liggend scherm
function viewFor(mode) {
  const portrait = innerWidth < innerHeight;
  if (mode === 'buiten') return { theta: 0.42, phi: 1.27, r: portrait ? 45 : 36, x: portrait ? -1 : -0.6, y: portrait ? 3.6 : 2.7, z: 2 };
  const long = mode === 0;
  return { theta: portrait ? 0.24 : 0.62, phi: portrait ? 0.62 : 0.72, r: portrait ? (long ? 40 : 35) : long ? 25.5 : 21.5, x: portrait ? [-0.9, 0, 0.7][mode] : 0, y: FLOOR_Y[mode] - 0.4, z: long ? -0.6 : mode === 1 ? (portrait ? -0.2 : 0.3) : 1.9 }; // op een telefoon zo dat de labels aan de zijkant heel in beeld staan
}

function setMode(mode) {
  state.mode = mode;
  const out = mode === 'buiten', f = out ? 2 : mode;
  house.floors.forEach((g, i) => { g.visible = i <= f; });
  house.furniture.forEach((g, i) => { g.visible = !out && i === f; });
  house.stairs.forEach((g, i) => { g.visible = !out && (i === f || i === f - 1); });
  house.roofFull.visible = house.neighbours.visible = out;
  house.roofLow.forEach((g, i) => { if (g) g.visible = !out && i === f; });
  house.extRoof.visible = house.upDecor.visible = f > 0;
  house.lamps['light.wolk'].group.visible = !out; // anders steekt de wolk door het dak
  lit(!out); controls.limits.xMin = out ? -25 : -9;
  const active = Object.entries(house.lamps).filter(([, l]) => l.f === (out ? 0 : f)), big = active.filter(([, l]) => !l.pucks && l.kind !== 'tree');
  down.light.shadow.needsUpdate = true;
  pool.forEach((l, i) => { l.userData.id = big[i]?.[0]; if (big[i]) { l.position.copy(big[i][1].pos); l.color.set(big[i][1].color ?? '#ffcf9e'); } l.shadow.needsUpdate = true; });
  const tree = active.find(([, l]) => !out && l.gleam);
  gleams.forEach((p, i) => {
    p.userData.id = tree?.[0]; if (!tree) return;
    const { x, d, gleam: q } = tree[1], a = q.dirs[i] * Math.PI / 180; p.position.set(x + Math.cos(a) * q.r, FLOOR_Y[f] + q.h, -d + Math.sin(a) * q.r); p.distance = q.reach;
  });
  // Buiten vallen ook de schuur en de schutting binnen de schaduw van de zon.
  const reach = out ? 21 : 16; Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.needsUpdate = true;
  haze(); controls.fly(viewFor(mode));
  updateWalls(true);
  updateLights(); ui.setMode(mode); ui.buildLabels(mode);
}

// --- muren aan de kant van de camera zakken
const normals = { front: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };
function updateWalls(reset) {
  const out = state.mode === 'buiten', cx = Math.sin(controls.now.theta), cz = Math.cos(controls.now.theta);
  // De muur met de tractor blijft hoog als je de tweede kinderkamer opent of er dichtbij kijkt: anders zie je het licht boven de tractor niet.
  const near = controls.now.r < 7 && controls.now.z > 0.9 && controls.now.x > -0.5;
  for (const w of house.walls) {
    let goal = w.full;
    if (!out && w.f === state.mode) {
      if (w.side) { const [a, b] = normals[w.side], dot = a * cx + b * cz; goal = dot > (w.goal < 2 ? 0.05 : 0.15) ? 0.85 : 2.6; } else goal = w.tallFrom === 'back' && (cz < -0.1 || near || ui.room() === 'zolderkamer') ? 2.5 : 1.25;
    }
    w.goal = goal;
    if (reset) house.setWall(w, goal);
  }
}
function animateWalls(dt) {
  let busy = false;
  for (const w of house.walls) {
    const diff = w.goal - w.h;
    if (Math.abs(diff) > 0.004) { house.setWall(w, w.h + diff * (1 - Math.exp(-dt * 8))); busy = true; } else if (diff) house.setWall(w, w.goal);
  }
  return busy;
}

// --- deuren volgen hun sensor: dicht = dicht, open = op een kier. Geeft een gekoppelde sensor niets door, dan blijft de deur staan zoals hij stond.
const swing = (d) => { d.hinge.rotation.y = d.ajar * (1 - THREE.MathUtils.smoothstep(d.shut, 0, 1)); if (d.shade) d.shade.rotation.y = d.hinge.rotation.y; };
function updateDoors() {
  for (const [id, { door }] of Object.entries(DOORS)) {
    const d = house.doors[door], s = entities[id]?.state;
    if (s === 'off') d.goal = 1; else if (s === 'on' || !linkOf(id)) d.goal = 0;
    if (d.f !== state.mode && d.shut !== d.goal) { d.shut = d.goal; swing(d); } // niet in beeld: meteen goed zetten
  }
}
function animateDoors(dt) {
  let busy = false;
  for (const d of Object.values(house.doors)) {
    if (d.shut === d.goal) continue;
    d.shut = d.goal > d.shut ? Math.min(d.goal, d.shut + dt / 1.1) : Math.max(d.goal, d.shut - dt / 1.1); swing(d); busy = true;
    if (d.shade) for (const l of pool) if (l.userData.id === 'light.trapkast' && l.intensity) l.shadow.needsUpdate = true; // de lichtbaan op de vloer beweegt mee met de deur
    if (d.shut === d.goal) { sun.shadow.needsUpdate = true; for (const l of pool) l.shadow.needsUpdate = true; } // schaduwen één keer aan het eind, dat scheelt veel rekenwerk
  }
  return busy;
}

// --- lampen volgen de status
let daylight = 1;
const BLUE = new THREE.Color('#5fa0b0'); // zo kaatst de blauwe muur warm licht terug
function updateLights() {
  const level = (id) => (isOn(id) ? 0.15 + 0.85 * (entities[id].attributes.brightness ?? 255) / 255 : 0);
  const boost = 1 - daylight * 0.45;
  for (const l of [...pool, ...outdoor, ...cabinets]) { const id = l.userData.id; l.intensity = id && (!house.lamps[id].pucks || state.mode === house.lamps[id].f) ? level(id) * house.lamps[id].power * boost : 0; }
  // Gekleurde lampen krijgen de echte kleur uit Home Assistant. Wit oogt veel feller dan blauw, dus dat dimmen we wat.
  const tint = (color, id, fallback) => {
    const a = isOn(id) ? entities[id].attributes : {}, c = a.color ?? (house.lamps[id].color ? a.white : house.lamps[id].colors && a.kelvin > 3000 ? [255, 236, 214] : null);
    if (!c) { color.set(fallback); return 1; }
    color.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
    return Math.min(1, 0.6 / (0.3 + 1.2 * (0.21 * color.r + 0.72 * color.g + 0.07 * color.b)));
  };
  for (const l of [...pool, ...outdoor, ...cabinets]) { const id = l.userData.id; if (id) l.intensity *= tint(l.color, id, house.lamps[id].color ?? house.lamps[id].tone ?? '#ffcf9e'); }
  gleams.forEach((p, i) => { const id = p.userData.id, l = house.lamps[id]; p.intensity = id ? level(id) * l.gleam.power * boost * tint(p.color, id, l.leds?.[i % l.leds.length] ?? '#ffbf7a') : 0; });
  for (const [id, l] of Object.entries(house.lamps)) {
    if (l.bulbs) { for (const m of l.bulbs) m.emissiveIntensity = level(id) * 2; continue; }
    const k = tint(l.bulb.emissive, id, l.color ?? '#ffbf7a');
    l.bulb.emissiveIntensity = level(id) * (l.color ? 1.1 * k : 2.6);
    if (l.beam) { // rode steen slokt groen en blauw op; iets bijmengen geeft de warme gloed van de echte lamp
      const c = l.beam.color.copy(l.bulb.emissive).multiplyScalar(level(id) * k * (4 - daylight * 1.5)); c.g *= 2.6; c.b *= 1.8;
    }
    if (l.wall) { // gloed van de tractorlamp op de muur, en het lichtgroene plankje achter de tractor
      l.wall.color.copy(l.bulb.emissive).multiplyScalar(level(id) * k * (1.5 - daylight * 0.7)); l.board.emissive.copy(l.bulb.emissive).multiply(l.board.color); l.board.emissiveIntensity = level(id) * 2.2 * k; l.bulb.emissiveIntensity *= k;
    }
    if (l.glow) { const own = tint(l.glow.emissive, id, '#ff5a2a'); l.glow.emissiveIntensity = level(id) * 1.6 * own; }
  }
  down.set(state.mode === 0 ? downs.map(([id, l]) => { const color = new THREE.Color(), k = tint(color, id, '#ffd3a0'); return { at: l.at, level: level(id) * k, color }; }) : [], 11 - daylight * 5);
  for (const [id, l] of downs) { const k = level(id) * tint(l.cone, id, '#ffcf9e'); l.cone.multiplyScalar(k * (0.34 - daylight * 0.2)); if (l.wash) { tint(l.wash.color, id, '#ffcf9e'); l.wash.color.multiplyScalar(k * (0.9 - daylight * 0.4)).multiply(BLUE); } }
  for (const [room, mat] of Object.entries(house.glassByRoom)) {
    const v = Math.max(0, ...Object.entries(house.lamps).filter(([, l]) => l.room === room && !l.plug && !l.pucks).map(([id]) => level(id)));
    const out = state.mode === 'buiten';
    mat.emissiveIntensity = out ? v * (1.15 - daylight * 0.8) : 0;
    mat.opacity = out ? 0.92 : 0.35;
  }
  let moved = false; // kerstbomen en trapslinger: weg als hun stekker offline is
  for (const [id, g] of Object.entries(house.mounts.festive)) { const show = !unplugged(id); if (g.visible === show) continue; g.visible = show; if (house.lamps[id]) house.lamps[id].group.visible = show; moved = true; }
  if (moved) for (const l of [sun, down.light, ...pool]) l.shadow.needsUpdate = true;
  house.charger.led.emissiveIntensity = charger()?.busy ? 1.6 : 0; house.charger.handle.visible = !charger()?.busy;
  house.charger.night(1 - THREE.MathUtils.smoothstep(daylight, 0.3, 0.8)); // buurt- en kerstverlichting gaat aan in de schemering
  house.charger.string(isOn('light.achtertuin'), daylight); // de lichtslinger gaat mee met de buitenlampen achter
  house.charger.spots(level(entities['light.tuinspots'] ? 'light.tuinspots' : 'light.achtertuin'), daylight); // nog niet gekoppeld: dan gaan ze mee met de buitenlampen achter
  zones.visible = ['run', 'pause', 'actionrequired'].includes(entities['sensor.kookplaat']?.state);
  for (const [car, cable] of Object.entries(house.charger.cables)) { const on = !!charger()?.busy && chargingCar() === car; if (cable.visible !== on) { cable.visible = on; sun.shadow.needsUpdate = true; } }
  for (const [id, mesh] of Object.entries(house.covers)) mesh.scale.y = Math.max(0.03, 1 - (entities[id]?.attributes.current_position ?? 100) / 100);
  invalidate();
}

// --- tijd en weer
const CLOUD = { sunny: 0.12, cloudy: 0.75, rainy: 1, snowy: 0.95, foggy: 0.9 };
const lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
// Binnen kijk je van dichtbij van bovenaf: daar geen dichte waas over de kamers.
function haze() { const thick = mist.on && state.mode === 'buiten'; scene.fog.near = thick ? 24 : 40; scene.fog.far = thick ? 72 : 85; }
// Vriest het? Dezelfde temperatuur als linksboven in beeld; onbekend telt niet als vorst.
const freezing = () => { const t = entities['weather.thuis']?.attributes?.temperature; return typeof t === 'number' && t < 0; };
function updateSky() {
  const now = new Date(), hour = state.hour ?? now.getHours() + now.getMinutes() / 60;
  const weather = state.weather ?? entities['weather.thuis']?.state ?? 'cloudy', cloud = CLOUD[weather] ?? 0.5;
  const { elevation, dir } = sunAt(hour), deg = elevation * 180 / Math.PI;
  daylight = smooth(deg, -6, 7);
  const dusk = smooth(deg, -8, 0) * (1 - smooth(deg, 3, 14)) * (1 - cloud * 0.6);
  sky.u.day.value = daylight; sky.u.dusk.value = dusk; sky.u.cloud.value = cloud; sky.u.sun.value.copy(dir);
  // 's Nachts neemt zacht maanlicht het over.
  const night = deg < -2, d = night ? new THREE.Vector3(-0.5, 0.75, 0.45) : dir.clone().setY(Math.max(dir.y, 0.2));
  sun.position.copy(d.normalize().multiplyScalar(40));
  sun.color.set(night ? '#7f9cc9' : '#ffd9a8').lerp(new THREE.Color('#fff6e8'), night ? 0 : smooth(deg, 4, 25));
  sun.intensity = night ? 0.3 : lerp(3.4, 0.7, cloud) * smooth(deg, -2, 10);
  hemi.intensity = lerp(0.14, 1.0 + cloud * 0.5, daylight);
  hemi.color.set('#5f7ba8').lerp(new THREE.Color('#d3e0ec'), daylight);
  scene.environmentIntensity = lerp(0.09, 0.42, daylight);
  scene.fog.color.set('#0a0d13').lerp(new THREE.Color('#9fb0bb'), daylight);
  // Mistig: lichtere waas die dichterbij begint; de lucht loopt erin over.
  const foggy = weather === 'foggy'; if (foggy) scene.fog.color.set('#3b4654').lerp(new THREE.Color('#c2cbd1'), daylight).lerp(new THREE.Color('#c79a86'), dusk * 0.3);
  party.set(state.party ?? isHalloween()); party.night(1 - smooth(daylight, 0.3, 0.8)); if (party.on) snow.man.visible = false;
  mist.set(foggy, party.on && !foggy ? new THREE.Color('#5b4480').lerp(new THREE.Color('#c2cbd1'), daylight) : scene.fog.color, party.on); haze(); sky.u.mist.value = foggy ? 1 : 0; sky.u.haze.value.copy(scene.fog.color).convertLinearToSRGB();
  renderer.toneMappingExposure = lerp(1.15, 0.95, daylight);
  fall.rain.visible = weather === 'rainy'; fall.snow.visible = weather === 'snowy';
  wild.sky(deg, weather === 'sunny' || weather === 'cloudy'); wild.frost(freezing());
  // Sneeuw blijft liggen zolang het sneeuwt of er sneeuw is opgegeven; zelf een ander weer gekozen gaat voor. Niet in de zomertuin.
  snow.set(!SUMMER && (weather === 'snowy' || (!state.weather && snowAhead().white)));
  sun.shadow.needsUpdate = true;
  updateLights();
}

const ui = makeUI({
  roomChanged() { updateWalls(); invalidate(); },
  setMode,
  setTime(h) { state.hour = h; updateSky(); },
  setWeather(w) { state.weather = w; updateSky(); },
  setParty(v) { state.party = v; updateSky(); },
  partyOn: () => state.party ?? isHalloween(),
});
let skyNow = null;
subscribe(() => { const w = `${entities['weather.thuis']?.state} ${snowAhead().white} ${freezing()}`; if (w !== skyNow) { skyNow = w; updateSky(); } else updateLights(); updateDoors(); ui.render(); });

// --- scherpte: kan het apparaat de beweging niet bijhouden, dan tekenen we die minder scherp. Staat het beeld stil, dan weer op volle scherpte.
const pace = { scale: 1, now: 1, gaps: [] };
function sharp(scale) { if (pace.now === scale) return; pace.now = scale; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * scale); }
function measure(gap) { // gap = tijd sinds het vorige beeld van dezelfde beweging
  if (gap > 3000) { pace.gaps = []; return; } // app stond op de achtergrond
  if (pace.gaps.push(gap) < 7) return;
  const each = pace.gaps.sort((a, b) => a - b)[3], least = Math.max(0.5, 0.8 / Math.min(devicePixelRatio, 2)); pace.gaps = []; // de middelste: één hapering bij het laden telt niet mee
  if (each > 48 && pace.scale > least) { pace.scale = Math.max(least, pace.scale * Math.max(0.6, Math.min(0.85, Math.sqrt(36 / each)))); document.body.classList.add('slow'); }
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * pace.now);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // Het midden van het beeld ligt in de vrije ruimte boven de kaarten.
  const foot = document.querySelector('footer').offsetHeight;
  camera.setViewOffset(innerWidth, innerHeight, 0, foot * 0.45, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
  invalidate();
}
let lastPortrait = innerWidth < innerHeight;
addEventListener('resize', () => {
  resize();
  const p = innerWidth < innerHeight;
  if (p !== lastPortrait) { lastPortrait = p; controls.fly(viewFor(state.mode)); }
});

// --- tekenen: alleen als er iets verandert (spaart de accu)
const v = new THREE.Vector3();
const shared = house.walls.find((w) => w.mount === 'hex');
let last = performance.now(), drawn = 0, frames = 0, flowing = false;
// Staat een punt buiten achter het huis, gezien vanuit de camera? Snijdt de lijn ernaartoe het blok van het huis tot en met de gekozen verdieping.
function behindHouse(x, y, d) {
  const from = camera.position, to = [x - W / 2, y, 5 - d], out = state.mode === 'buiten', min = [out ? -W * 1.5 : -W / 2, 0, 5 - 9.4], max = [out ? W * 2.5 : W / 2, out ? 6.5 : FLOOR_Y[state.mode] + 2.4, 5]; // buiten telt het hele blok mee, zonder de punt van het dak
  let a = 0, b = 1;
  for (let k = 0; k < 3; k++) {
    const p = from.getComponent(k), r = to[k] - p; if (Math.abs(r) < 1e-6) { if (p < min[k] || p > max[k]) return false; continue; }
    const t = [(min[k] - p) / r, (max[k] - p) / r]; a = Math.max(a, Math.min(...t)); b = Math.min(b, Math.max(...t));
  }
  return a < b;
}
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  const moving = controls.update(dt);
  if (moving) updateWalls();
  const walls = [animateWalls(dt), animateDoors(dt)].some(Boolean);
  const wet = (fall.rain.visible || fall.snow.visible) && (fall.group.visible = state.mode === 'buiten');
  if (wet) fall.time.value = t / 1000;
  const out = state.mode === 'buiten', live = [wild.alive(out), mist.alive(out), party.alive(out), wet].some(Boolean);
  // Alleen neerslag, mist of dieren in beeld: 30 beelden per seconde is genoeg en spaart accu en videokaart.
  const flow = moving || walls || live;
  if (!flow && dirty <= 0) { flowing = false; if (pace.now === 1) return; } // stil: nog één keer op volle scherpte
  else if (!moving && !walls && dirty <= 0 && t - drawn < 32) return;
  if (flow && flowing) measure(t - drawn); else pace.gaps = [];
  flowing = flow; sharp(flow ? pace.scale : 1);
  if (live) { const s = Math.min(0.1, (t - drawn) / 1000); wild.step(s); mist.step(s); party.step(s); }
  drawn = t;
  dirty--; frames++;
  renderer.render(scene, camera);
  ui.placeLabels((x, y, d) => {
    v.set(x - W / 2, y, 5 - d).project(camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z < 1];
  }, Math.cos(controls.now.theta), behindHouse, shared.h > 1.9, (wall) => house.mounts[wall].visible);
}

ui.render();
resize();
updateSky();
setMode('buiten');
controls.fly(viewFor('buiten'), true);
house.charger.ready.then(() => { snow.refresh(); sun.shadow.needsUpdate = true; invalidate(); }); // de Tesla wordt apart geladen
setInterval(() => { ui.tick(); if (state.hour === null) updateSky(); }, 60000);
requestAnimationFrame(frame);
// De eerste keer naar binnen vraagt andere rekenregels van de videokaart, omdat daar meer lampen branden: alvast klaarzetten.
setTimeout(() => { if (state.mode !== 'buiten') return; lit(true); const ready = renderer.compileAsync(scene, camera); lit(false); ready.catch(() => {}); }, 2500);
start().then((empty) => { if (empty) ui.openSetup(); checkUpdate(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
// Voor de tests.
window.__thuis = { pace, party, wild, snow, mist, controls, camera, state, setMode, house, renderer, ROOMS, get frames() { return frames; }, invalidate };
