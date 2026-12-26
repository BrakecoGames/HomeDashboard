// Halloween: pompoenen, spoken, spinnen, grafstenen, een heksenketel en een heks op een bezem. Alles staat aan de voorkant, in de stand Buiten.
// Verschijnt vanzelf eind oktober, in elk seizoen; de kerstverlichting buiten gaat dan even weg. Hier geen rnd(): dat is één vaste reeks voor de planten.
import * as THREE from 'three';
import { makeBats } from './wildlife.js';
import pumpkinUrl from './models/pumpkin.glb?url';
import witchUrl from './models/witch.glb?url';

const TAU = Math.PI * 2, { lerp, clamp, smoothstep: smooth } = THREE.MathUtils;
export const isHalloween = (now = new Date()) => now.getMonth() === 9 && now.getDate() >= 24; // 24 tot en met 31 oktober

const WALL = 0.36, flat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const draw = (w, h, fn, srgb = true) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const put = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };

// ---------------------------------------------------------------- pompoenen
// Eén uitgeholde pompoen (patrakeevasveta op Sketchfab, CC-BY-4.0, verkleind met tools/pumpkin.mjs), op meerdere plekken in andere maten en tinten.
// lit zegt per punt hoeveel kaarslicht erop valt: de binnenkant gloeit en schijnt door de gaten naar buiten.
function pumpkins(spots, redraw) {
  const group = new THREE.Group(), u = { time: { value: 0 }, power: { value: 0 } }; group.name = 'pompoenen';
  const ready = (async () => {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { scene } = await new GLTFLoader().loadAsync(pumpkinUrl), src = scene.getObjectByProperty('isMesh', true), geo = src.geometry;
    geo.setAttribute('lit', geo.attributes.color); geo.deleteAttribute('color');
    const mat = new THREE.MeshStandardMaterial({ map: src.material.map, normalMap: src.material.normalMap, roughness: 0.5, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { candle: u.time, power: u.power });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 lit; uniform float candle; varying vec2 vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x * 5. + instanceMatrix[3].z * 3.; vLit = vec2(lit.r, .84 + .1 * sin(candle * 9. + ph) + .06 * sin(candle * 23. + ph * 2.));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float power; varying vec2 vLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mix(vec3(1., .13, .0), vec3(1., .33, .02), vLit.x) * vLit.x * vLit.y * power;');
    };
    const m = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D(), c = new THREE.Color(); m.name = 'pompoen'; m.receiveShadow = true; m.raycast = () => {};
    const ball = new THREE.InstancedMesh(new THREE.SphereGeometry(0.92, 16, 10).scale(1, 0.8, 1).translate(0, 0.76, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), spots.length); ball.castShadow = true; ball.raycast = () => {}; // schaduw van een simpele bol: scheelt een kwart miljoen driehoeken per beeld
    spots.forEach(([x, y, z, size, tint, turn], i) => { o.position.set(x, y - 0.01, z); o.rotation.y = turn; o.scale.set(size, size * [1, 0.9, 1.1][i % 3], size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); ball.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(tint)); });
    group.add(m, ball); redraw?.();
  })().catch((e) => console.warn('pompoenen laden lukt niet', e));
  return { group, u, ready };
}

// ---------------------------------------------------------------- spoken, spinnen, heks
function ghost(size) {
  const pts = [[0, 1.02], [0.1, 1.01], [0.2, 0.96], [0.28, 0.86], [0.31, 0.72], [0.33, 0.52], [0.38, 0.3], [0.46, 0.05]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(26), 48), p = geo.attributes.position; // laken met golvende zoom
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = smooth(0.75 - y, 0, 0.75), k = 1 + low * 0.2 * Math.cos(a * 6); p.setXYZ(i, x * k, y + low * 0.09 * Math.cos(a * 6 + 1.5), z * k); } geo.computeVertexNormals();
  const g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: '#eef1fb', emissive: '#aab8ff', emissiveIntensity: 0.1, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }), black = flat('#15151d', 0.5); g.name = 'spook'; g.scale.setScalar(size); put(g, geo, cloth).renderOrder = 6;
  for (const s of [-1, 1]) { put(g, new THREE.SphereGeometry(1, 16, 12), black, s * 0.105, 0.78, 0.272).scale.set(0.045, 0.065, 0.03); const arm = put(g, new THREE.CapsuleGeometry(0.07, 0.17, 6, 12), cloth, s * 0.37, 0.58, 0.1); arm.rotation.set(-0.5, 0, s * 1.0); }
  put(g, new THREE.SphereGeometry(1, 16, 12), black, 0, 0.63, 0.31).scale.set(0.045, 0.06, 0.025); return { g, cloth };
}
function spider(size) {
  const g = new THREE.Group(), hair = flat('#1c1820', 0.8), eye = flat('#ff3b2f', 0.4, { emissive: '#ff2a1a', emissiveIntensity: 1.6 }), legs = []; g.scale.setScalar(size); // kop omlaag, rug naar +z
  put(g, new THREE.SphereGeometry(1, 24, 18), hair, 0, 0.26, 0.1).scale.set(0.24, 0.3, 0.2); put(g, new THREE.SphereGeometry(0.15, 18, 14), hair, 0, -0.08, 0.08);
  const mark = put(g, new THREE.OctahedronGeometry(0.07), flat('#e8641b', 0.6), 0, 0.3, 0.29); mark.scale.set(0.8, 1.6, 0.3); for (const [x, y] of [[-0.05, -0.15], [0.05, -0.15], [-0.03, -0.09], [0.03, -0.09]]) put(g, new THREE.SphereGeometry(0.021, 8, 6), eye, x, y, 0.21);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.5, v = (r, z) => new THREE.Vector3(s * Math.cos(a) * r, Math.sin(a) * r * 1.15 - 0.03, z), leg = put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(0.08, 0.06), v(0.34, 0.27), v(0.56, 0.12), v(0.78, 0)]), 14, 0.02, 6), hair); legs.push({ leg, s, i }); }
  return { g, legs };
}
function web(cx, cy, r, z) { // draden als dunne lijnen: spaken met doorhangende ringen
  const pts = [], N = 12, at = (i, k) => { const a = i / N * TAU + 0.12 * Math.sin(i * 7), q = r * k * (1 + 0.14 * Math.sin(i * 5.3)); return new THREE.Vector3(cx + Math.cos(a) * q, cy + Math.sin(a) * q, z); };
  for (let i = 0; i < N; i++) { pts.push(at(i, 0), at(i, 1.12)); for (let k = 0.16; k <= 1.01; k += 0.14) { const a = at(i, k), b = at((i + 1) % N, k), m = a.clone().add(b).multiplyScalar(0.5); m.lerp(new THREE.Vector3(cx, cy, z), 0.1); pts.push(a, m, m, b); } }
  const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#e9eef5', transparent: true, opacity: 0.75 })); l.name = 'web'; return l;
}
// Heks op een bezem (Sand Witch van zachwise op Sketchfab, CC-BY-4.0, verkleind en gekleurd met tools/witch.mjs). Vliegt naar +z.
function witch(redraw) {
  const g = new THREE.Group(), wind = { value: 0 }; g.name = 'heks'; g.rotation.order = 'YXZ';
  const ready = (async () => {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { scene } = await new GLTFLoader().loadAsync(witchUrl);
    scene.traverse((o) => {
      if (!o.isMesh) return; o.raycast = () => {}; const m = o.material; if (m.name !== 'heks') return;
      m.emissiveMap = m.map; m.emissive.set('#3a3350'); m.emissiveIntensity = 0.5; // net zichtbaar tegen de nachtlucht
      m.onBeforeCompile = (s) => { // de achterkant van haar rok wappert
        s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat flap = smoothstep(.45, -.3, position.z) * smoothstep(-.62, -.3, position.z); transformed.y += sin(wind * 9. + position.z * 11. + position.x * 4.) * .022 * flap;');
      };
    });
    g.add(scene); redraw?.();
  })().catch((e) => console.warn('heks laden lukt niet', e));
  return { g, wind, ready };
}

function build(redraw) {
  const group = new THREE.Group(); group.name = 'halloween';
  const pots = pumpkins([[2.58, -0.12, 1.45, 0.42, '#ffffff', 0.35], [2.12, -0.12, 2.0, 0.2, '#ffd9b0', 0.1], [0.62, -0.12, 0.95, 0.28, '#fff0dc', 0.5], [0.22, -0.12, 1.25, 0.19, '#ffd2a0', 0.6], [0.88, -0.12, 1.42, 0.15, '#ffffff', 0.3], // bij de voordeur
    [3.7, -0.12, 3.15, 0.3, '#fff4e6', 0.35], [3.05, 0.81, 4.4, 0.21, '#ffe0bd', 0.3], [5.45, 0.81, 4.4, 0.21, '#ffffff', 0.5], [-0.2, 0.81, 4.4, 0.22, '#ffd9b0', 0.2], [5.1, 0.9, 0.9, 0.18, '#ffffff', 0.3]], redraw); group.add(pots.group); // in de voortuin, op de heg en op de container
  const stone = flat('#8b8f93', 1), moss = flat('#5f7350', 1), slab = new THREE.Shape(); slab.moveTo(-0.25, 0); slab.lineTo(-0.25, 0.5); slab.absarc(0, 0.5, 0.25, Math.PI, 0, true); slab.lineTo(0.25, 0); slab.closePath();
  const tomb = new THREE.ExtrudeGeometry(slab, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  [['R.I.P.', 'BOE!', 3.1, 2.3, 0.06], ['HIER LIGT', 'NIEMAND', 3.78, 2.45, -0.09], ['R.I.P.', 'OEPS', 4.42, 2.2, 0.08]].forEach(([a, b, x, z, tilt]) => {
    const g = new THREE.Group(); g.name = 'grafsteen'; g.position.set(x, -0.14, z); g.rotation.set(-0.06, 0.25, tilt); group.add(g); const m = put(g, tomb, stone, 0, 0, -0.05); m.castShadow = m.receiveShadow = true; put(g, new THREE.SphereGeometry(1, 14, 8), moss, 0.05, 0.02, 0.05).scale.set(0.36, 0.06, 0.2);
    const text = draw(256, 256, (c) => { c.fillStyle = '#26282b'; c.textAlign = 'center'; c.font = `bold ${a.length > 7 ? 40 : 66}px Georgia, serif`; c.fillText(a, 128, 100); c.font = `bold ${b.length > 5 ? 44 : 58}px Georgia, serif`; c.fillText(b, 128, 172); }); put(g, new THREE.PlaneGeometry(0.44, 0.44), new THREE.MeshStandardMaterial({ map: text, transparent: true, roughness: 1 }), 0, 0.45, 0.073);
  });
  // Skelethand die uit de grond komt.
  const hand = new THREE.Group(), bone = flat('#ece7d6', 0.7); hand.position.set(3.05, -0.15, 2.95); hand.rotation.y = 0.3; group.add(hand); put(hand, new THREE.CapsuleGeometry(0.028, 0.22, 4, 8), bone, 0, 0.12, 0); put(hand, new THREE.SphereGeometry(1, 12, 8), bone, 0, 0.3, 0).scale.set(0.075, 0.07, 0.03);
  const fingers = [-2, -1, 0, 1, 2].map((i) => { const f = new THREE.Group(); f.position.set(i * 0.033, 0.33, 0); f.rotation.z = -i * 0.2; hand.add(f); put(f, new THREE.CapsuleGeometry(0.013, 0.07, 4, 6), bone, 0, 0.05, 0); const tip = new THREE.Group(); tip.position.y = 0.1; f.add(tip); put(tip, new THREE.CapsuleGeometry(0.011, 0.055, 4, 6), bone, 0, 0.035, 0); return { f, tip }; });
  // Heksenketel met groene brij en bellen.
  const pot = new THREE.Group(); pot.name = 'ketel'; pot.position.set(0.62, -0.12, 2.75); group.add(pot); const iron = flat('#25262b', 0.55, { metalness: 0.4 }), slime = flat('#79d63a', 0.3, { emissive: '#58ff2a', emissiveIntensity: 0.5 });
  const bowl = put(pot, new THREE.LatheGeometry([[0, 0.1], [0.2, 0.12], [0.33, 0.27], [0.34, 0.42], [0.27, 0.56], [0.31, 0.6], [0.29, 0.62], [0.25, 0.56]].map(([r, y]) => new THREE.Vector2(r, y)), 36), iron); bowl.castShadow = true; bowl.material.side = THREE.DoubleSide; put(pot, new THREE.CylinderGeometry(0.26, 0.26, 0.02, 32), slime, 0, 0.55, 0); for (let i = 0; i < 3; i++) put(pot, new THREE.CylinderGeometry(0.03, 0.02, 0.18, 8), iron, Math.cos(i * 2.1) * 0.2, 0.06, Math.sin(i * 2.1) * 0.2);
  const bubbles = Array.from({ length: 9 }, (_, i) => ({ m: put(pot, new THREE.SphereGeometry(0.05, 12, 10), slime), a: i / 9, x: Math.cos(i * 2.4) * 0.15, z: Math.sin(i * 2.4) * 0.15 }));

  // Lampjes langs de punt van het dak en slingers onder de witte band: oranje, paars en groen.
  const lamps = [['#ff8a1e', 0], ['#a24dff', 1], ['#5dff4a', 2]].map(([c, n]) => ({ mat: flat(c, 0.5, { emissive: c, emissiveIntensity: 0 }), pts: [], n })), string = []; let count = 0; const bulb = (x, y, z) => lamps[count++ % 5 === 4 ? 2 : count % 2].pts.push([x, y, z]);
  for (const s of [-1, 1]) for (let q = 0.05; q <= 3.2; q += 0.13) bulb(2.85 + s * q, 9.4 - 1.26 * q - 0.12, 0.83);
  for (let i = 0; i < 4; i++) { const a = 0.75 + i * 1.05, curve = Array.from({ length: 13 }, (_, k) => new THREE.Vector3(a + k / 12 * 1.05, 2.5 - Math.sin(k / 12 * Math.PI) * 0.2, 0.5)); string.push(curve); curve.slice(0, 12).forEach((p) => bulb(p.x, p.y - 0.03, p.z)); }
  for (const c of string) put(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 24, 0.005, 5), iron);
  for (const l of lamps) { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.036, 1), l.mat, l.pts.length), o = new THREE.Object3D(); l.pts.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.name = 'lampjes'; group.add(m); }

  // Webben met een grote spin op de gevel, en een kleine die aan een draad op en neer gaat.
  const big = spider(1.05), small = spider(0.6), thread = put(group, new THREE.CylinderGeometry(0.006, 0.006, 1, 5), flat('#e9eef5'), 4.5, 0, 0.72); group.add(web(1.42, 6.15, 0.82, WALL + 0.06), web(0.95, 2.2, 0.32, WALL + 0.05), big.g, small.g); big.g.position.set(1.42, 6.15, WALL + 0.08); small.g.position.set(4.5, 6, 0.72); big.g.name = 'spin';

  // Spoken zweven langzaam rond een eigen plek.
  const ghosts = [[2.9, 1.15, 2.6, 1.0, 1.15, 0.5], [-2.6, 1.7, 2.6, 1.15, 1.5, 0.8], [6.6, 3.7, 1.7, 0.95, 1.0, 0.35]].map(([x, y, z, size, dx, dz], i) => { const q = ghost(size); group.add(q.g); return { ...q, x, y, z, dx, dz, a: i * 2.2 }; });

  // Heks in een grote ronde om het huis, met een spoor van vonken.
  const hag = witch(redraw), w = hag.g, SPARKS = 46, trail = new Float32Array(SPARKS * 3), tgeo = new THREE.BufferGeometry(); tgeo.setAttribute('position', new THREE.BufferAttribute(trail, 3)); group.add(w);
  const dot = draw(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  const sparks = new THREE.Points(tgeo, new THREE.PointsMaterial({ map: dot, color: '#c58bff', size: 0.24, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sparks.frustumCulled = false; group.add(sparks);
  const route = (t, v) => { const a = t / 24 * TAU, front = Math.max(0, Math.cos(a)); return v.set(2.85 + Math.sin(a) * 9.5, lerp(11.6, 8.3, smooth(front, 0, 0.9)) + Math.sin(a * 5) * 0.2, -3 + Math.cos(a) * 8.5); }; // hoog over het dak, voor het huis langs lager

  const bats = makeBats([{ min: [-3, 4, 3], max: [9, 8.4, 9], n: 24, bats: 6 }]); bats.group.name = 'halloweenvleermuizen'; bats.group.getObjectByName('insecten').visible = false; group.add(bats.group);
  const glows = [['#ff8a2a', 1.5, 0.75, 1.75, 7], ['#ff7a1a', 3.35, 0.7, 4.0, 6], ['#6bff3a', 0.62, 0.95, 2.75, 4]].map(([c, x, y, z, power]) => { const l = new THREE.PointLight(c, 0, 5, 1.6); l.position.set(x, y, z); l.userData.power = power; group.add(l); return l; });

  const here = new THREE.Vector3(), next = new THREE.Vector3(); let time = 21, dark = 1;
  function step(dt) {
    time += dt; const t = time; hag.wind.value = t; const fire = (a) => 0.82 + 0.1 * Math.sin(t * 9 + a * 5) + 0.08 * Math.sin(t * 23 + a * 3);
    pots.u.time.value = t; pots.u.power.value = lerp(0.2, 1.25, dark);
    glows.forEach((l, i) => { l.intensity = dark * l.userData.power * fire(i); }); lamps.forEach((l, i) => { l.mat.emissiveIntensity = dark * (0.85 + 0.35 * Math.sin(t * 1.6 + i * 2.1)); });
    slime.emissiveIntensity = lerp(0.25, 0.45, dark); for (const b of bubbles) { const k = (t * 0.35 + b.a) % 1; b.m.position.set(b.x * (1 - k * 0.3) + Math.sin(t * 2 + b.a * 9) * 0.03, 0.54 + k * 0.6, b.z * (1 - k * 0.3)); b.m.scale.setScalar(Math.max(0.01, Math.sin(k * Math.PI) * (0.5 + b.a))); }
    fingers.forEach(({ f, tip }, i) => { const k = 0.5 + 0.5 * Math.sin(t * 1.7 - i * 0.5); f.rotation.x = k * 0.5; tip.rotation.x = k * 0.9; }); hand.position.y = -0.17 + 0.05 * Math.sin(t * 0.6);
    for (const q of ghosts) { const s = t * 0.35 + q.a; q.g.position.set(q.x + Math.sin(s) * q.dx, q.y + Math.sin(t * 1.3 + q.a) * 0.14, q.z + Math.sin(s * 2) * q.dz); q.g.rotation.set(0, 0.35 + Math.cos(s) * 0.5, Math.sin(t * 1.1 + q.a) * 0.09); q.cloth.emissiveIntensity = lerp(0.08, 0.5, dark); }
    big.g.rotation.z = Math.sin(t * 0.5) * 0.12; for (const { leg, s, i } of [...big.legs, ...small.legs]) leg.rotation.z = Math.sin(t * 2.4 + i * 1.6 + s) * 0.07;
    const y = 6.05 + Math.sin(t * 0.55) * 0.62; small.g.position.y = y; small.g.rotation.y = Math.sin(t * 0.8) * 0.5; thread.scale.y = 7.35 - y; thread.position.y = (7.35 + y) / 2 + 0.1;
    route(t, here); route(t + 0.1, next); w.position.copy(here); w.rotation.set(-Math.atan2(next.y - here.y, Math.hypot(next.x - here.x, next.z - here.z)), Math.atan2(next.x - here.x, next.z - here.z), 0.18 + Math.sin(t * 1.4) * 0.06);
    for (let i = 0; i < SPARKS; i++) { route(t - 0.55 - i * 0.055, next); const k = i / SPARKS; trail.set([next.x + Math.sin(i * 12.9 + t * 3) * 0.3 * k, next.y - k * 0.5 + Math.sin(i * 7.7 + t * 4) * 0.25 * k, next.z + Math.sin(i * 4.1) * 0.3 * k], i * 3); } tgeo.attributes.position.needsUpdate = true;
    if (bats.group.visible) bats.step(dt);
  }
  step(0);
  return { group, step, night(v) { dark = v; bats.group.visible = v > 0.4; step(0); }, pose: () => ({ witch: w.position.toArray(), witchLoaded: w.children.length > 0, ghosts: ghosts.map((q) => q.g.position.toArray()), pumpkins: pots.group.children[0]?.count ?? 0, glow: pots.u.power.value }) };
}

export function makeHalloween(parent, xmas, redraw) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let made = null, on = false, dark = 0;
  return {
    get on() { return on; }, get made() { return made; },
    // Pas gebouwd als het nodig is: de rest van het jaar kost het niets. Geeft true als er iets wijzigde.
    set(value) { if (value === on) return false; on = value; if (on && !made) { made = build(redraw); parent.add(made.group); } if (made) { made.group.visible = on; made.night(dark); } if (xmas) xmas.visible = !on; return true; },
    night(v) { dark = clamp(v, 0, 1); if (on) made.night(dark); },
    alive(outside) { if (made) made.group.visible = on && outside; return on && outside && !calm.matches; },
    step(dt) { if (on) made.step(dt); },
  };
}
