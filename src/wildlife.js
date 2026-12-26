// Leven buiten, alleen in de stand Buiten: vleermuizen die in de zomerschemering insecten vangen, en in de winter, als het vriest, een pinguïn op een ijsschots in de sloot.
// Hier nooit rnd() uit textures.js gebruiken: dat is één vaste reeks, waar alle planten van afhangen.
import * as THREE from 'three';
import { season, SUMMER } from './season.js';

const { lerp, clamp, smoothstep: smooth } = THREE.MathUtils, TAU = Math.PI * 2;
const between = (a, b) => a + Math.random() * (b - a);
const flat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

// ---------------------------------------------------------------- vleermuizen
// Waar de insecten zweven: boven de achtertuin, boven de voortuin en rond de straatlantaarn. Vrij van gevels, schuur en bomen.
const SWARMS = [
  { min: [-1, 3.1, -21], max: [7, 5.6, -13], n: 34, bats: 4 },
  { min: [-4, 3.6, 3.5], max: [9, 7.6, 8.5], n: 34, bats: 4 },
  { min: [-8.6, 3.4, 5.8], max: [-6.2, 5.2, 7.8], n: 18, bats: 1 },
];

function wing(side) { // vlieghuid met drie punten; scharniert bij het lijf
  const s = new THREE.Shape(); s.moveTo(0, 0.05); s.lineTo(0.16, 0.13); s.lineTo(0.4, 0.05); s.quadraticCurveTo(0.31, 0.0, 0.29, -0.1); s.quadraticCurveTo(0.21, -0.03, 0.17, -0.12); s.quadraticCurveTo(0.09, -0.05, 0, -0.08);
  const geo = new THREE.ShapeGeometry(s, 5); geo.rotateX(Math.PI / 2); if (side < 0) geo.scale(-1, 1, 1); return geo; // plat, neus naar +z
}

export function makeBats(areas = SWARMS) {
  const group = new THREE.Group(); group.name = 'vleermuizen';
  const fur = flat('#6b5145', 1, { emissive: '#3a2a22', emissiveIntensity: 0.5 }), skin = flat('#93705f', 0.9, { side: THREE.DoubleSide, emissive: '#4a342a', emissiveIntensity: 0.6 }), wings = [wing(-1), wing(1)], ball = new THREE.SphereGeometry(1, 12, 8), ear = new THREE.ConeGeometry(0.022, 0.07, 6);
  const bats = [], bugs = [];
  for (const area of areas) {
    const spot = () => new THREE.Vector3(...area.min.map((v, k) => between(v, area.max[k]))), own = [];
    for (let i = 0; i < area.n; i++) { const b = { home: spot(), at: new THREE.Vector3(), a: between(0, 99), gone: 0, spot }; own.push(b); bugs.push(b); }
    for (let i = 0; i < area.bats; i++) {
      const g = new THREE.Group(), body = new THREE.Mesh(ball, fur), head = new THREE.Mesh(ball, fur); body.scale.set(0.05, 0.045, 0.11); head.scale.setScalar(0.045); head.position.set(0, 0.015, 0.12); g.add(body, head);
      for (const s of [-1, 1]) { const e = new THREE.Mesh(ear, fur); e.position.set(s * 0.026, 0.065, 0.12); e.rotation.z = -s * 0.25; g.add(e); }
      const pair = wings.map((geo) => { const w = new THREE.Mesh(geo, skin); g.add(w); return w; });
      g.scale.setScalar(1.6); g.rotation.order = 'YXZ'; g.position.copy(spot()); group.add(g); // wat groter dan echt: anders zie je ze niet
      bats.push({ g, pair, own, prey: null, v: new THREE.Vector3(between(-1, 1), 0, between(-1, 1)).normalize().multiplyScalar(3), beat: between(0, 9), roll: 0 });
    }
  }
  const pos = new Float32Array(bugs.length * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; const c = dot.getContext('2d'), r = c.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 32, 32);
  const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: '#ffe3a6', size: 0.17, transparent: true, opacity: 0.95, depthWrite: false })); cloud.name = 'insecten'; cloud.frustumCulled = false; group.add(cloud);

  const want = new THREE.Vector3(); let time = 0, caught = 0;
  function step(dt) {
    time += dt;
    bugs.forEach((b, i) => {
      if (b.gone > 0 && (b.gone -= dt) <= 0) b.home.copy(b.spot());
      const t = time * 1.3 + b.a; b.at.set(b.home.x + Math.sin(t) * 0.35 + Math.sin(t * 3.7) * 0.1, b.home.y + Math.sin(t * 1.6) * 0.25, b.home.z + Math.cos(t * 0.8) * 0.35);
      pos.set(b.gone > 0 ? [0, -50, 0] : b.at.toArray(), i * 3); // gevangen: even weg
    });
    geo.attributes.position.needsUpdate = true;
    for (const b of bats) {
      if (!b.prey || b.prey.gone > 0 || (b.left -= dt) < 0) { const free = b.own.filter((x) => x.gone <= 0 && x !== b.prey); b.prey = free[Math.floor(Math.random() * free.length)] ?? null; b.left = 4; } // lukt het niet, dan een ander
      if (b.prey) {
        want.subVectors(b.prey.at, b.g.position); const far = want.length();
        if (far < 0.32) { b.prey.gone = between(1.5, 4); b.prey = null; caught++; }
        want.normalize().multiplyScalar(far < 1.2 ? 2.6 : 4.2);
      }
      const old = Math.atan2(b.v.x, b.v.z); b.v.lerp(want, 1 - Math.exp(-dt * 3.2));
      b.g.position.addScaledVector(b.v, dt); b.beat += dt * (b.v.y > 0.2 ? 34 : 26);
      const now = Math.atan2(b.v.x, b.v.z), turn = Math.atan2(Math.sin(now - old), Math.cos(now - old)) / Math.max(dt, 1e-3); b.roll = lerp(b.roll, clamp(-turn * 0.25, -0.9, 0.9), 0.2);
      b.g.rotation.set(-Math.atan2(b.v.y, Math.hypot(b.v.x, b.v.z)) * 0.6, now, b.roll);
      const up = Math.sin(b.beat) * 0.75 + 0.15; b.pair[0].rotation.z = -up; b.pair[1].rotation.z = up;
    }
  }
  step(0.01);
  return { group, step, get caught() { return caught; } };
}

// ---------------------------------------------------------------- pinguïn
const FLOE = [-7.4, -26.85], WATER = -0.85, LOOP = 44, SIZE = 1.3; // ijsschots (x, z) en de duur van één rondje in seconden

function penguinModel() {
  const o = new THREE.Group(), black = new THREE.Color('#20242c'), white = new THREE.Color('#f4f3ee'), gold = new THREE.Color('#f2b134'), mix = new THREE.Color();
  // Kleur per punt: wit van voren, zwart van achteren, geel bij de hals.
  const paint = (geo, fn) => { const p = geo.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) fn(Math.atan2(p.getX(i), p.getZ(i)), p.getY(i)).toArray(col, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo; };
  const coat = flat('#fff', 0.7, { vertexColors: true }), orange = flat('#e98a2b', 0.6), dark = flat('#20242c', 0.7), eye = flat('#fff', 0.4), wool = flat('#b8322c', 1);
  const add = (geo, mat, x = 0, y = 0, z = 0, to = o) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
  const line = [[0, 0.05], [0.13, 0.055], [0.2, 0.12], [0.235, 0.26], [0.235, 0.42], [0.205, 0.58], [0.16, 0.7], [0.125, 0.77], [0, 0.8]].map(([r, y]) => new THREE.Vector2(r, y));
  add(paint(new THREE.LatheGeometry(new THREE.SplineCurve(line).getPoints(30), 48), (a, y) => mix.copy(black).lerp(white, 1 - smooth(Math.abs(a), 0.85 - y * 0.25, 1.0 - y * 0.25)).lerp(gold, Math.abs(a) < 1 ? smooth(y, 0.58, 0.74) * 0.75 : 0)), coat);
  const head = new THREE.Group(); head.position.y = 0.86; o.add(head);
  add(paint(new THREE.SphereGeometry(0.135, 32, 24), (a, y) => mix.copy(black).lerp(gold, smooth(Math.abs(a), 1.0, 1.2) * (1 - smooth(Math.abs(a), 1.75, 1.95)) * (1 - smooth(y, 0.0, 0.05)))), coat, 0, 0, 0, head);
  const beak = add(new THREE.ConeGeometry(0.034, 0.17, 12), orange, 0, -0.015, 0.19, head); beak.rotation.x = Math.PI / 2 + 0.12; beak.scale.x = 0.8;
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.021, 12, 8), eye, s * 0.066, 0.035, 0.108, head); add(new THREE.SphereGeometry(0.012, 10, 8), dark, s * 0.071, 0.036, 0.123, head); }
  const scarf = add(new THREE.TorusGeometry(0.135, 0.036, 10, 28), wool, 0, 0.745, 0); scarf.rotation.x = Math.PI / 2; const end = add(new THREE.BoxGeometry(0.07, 0.24, 0.025), wool, 0.09, 0.62, 0.185); end.rotation.set(-0.12, 0.3, 0.12);
  const flippers = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.19, 0.62, 0); o.add(p); const m = add(new THREE.SphereGeometry(1, 14, 10), dark, s * 0.02, -0.18, 0, p); m.scale.set(0.022, 0.2, 0.075); p.userData.s = s; return p; });
  const feet = [-1, 1].map((s) => { const m = add(new THREE.SphereGeometry(1, 12, 8), orange, s * 0.09, 0.025, 0.07); m.scale.set(0.065, 0.025, 0.11); return m; });
  const tail = add(new THREE.ConeGeometry(0.07, 0.18, 8), dark, 0, 0.09, -0.21); tail.rotation.x = -2.1;
  return { o, head, flippers, feet };
}

function makePenguin() {
  const group = new THREE.Group(); group.name = 'pinguin';
  // IJsschots: onregelmatige schijf.
  const s = new THREE.Shape(); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, r = 0.78 + 0.13 * Math.sin(i * 2.3) + 0.07 * Math.cos(i * 5.1); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const slab = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2 }); slab.rotateX(-Math.PI / 2);
  const floe = new THREE.Mesh(slab, [flat('#eef5f8', 0.55), flat('#a9cddb', 0.35)]); floe.receiveShadow = true; floe.position.set(FLOE[0], WATER - 0.07, FLOE[1]); group.add(floe);
  const p = penguinModel(), pivot = new THREE.Group(); pivot.name = 'zwemmer'; pivot.rotation.order = 'YXZ'; p.o.position.y = -0.45 * SIZE; p.o.scale.setScalar(SIZE); pivot.add(p.o); group.add(pivot); // draait om het midden van het lijf
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: '#dfeef3', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; group.add(m); return m; });

  const DECK = WATER + 0.1, STAND = DECK + 0.45 * SIZE, FLOAT = WATER + 0.02, A = 2.5, B = 0.62, mid = FLOE[0] + 1.25 + A;
  const swim = (t) => { const a = Math.PI + (t - 13) / 20 * 2 * TAU; return { x: mid + Math.cos(a) * A, z: FLOE[1] - Math.sin(a) * B, turn: Math.atan2(-Math.sin(a) * A, -Math.cos(a) * B), deep: smooth(t, 21, 21.8) * (1 - smooth(t, 24, 24.8)) }; }; // twee rondjes, met een duik
  let time = 3;
  function step(dt) {
    time = (time + dt) % LOOP; const t = time, w = performance.now() / 1000;
    floe.position.y = WATER - 0.07 + Math.sin(w * 0.9) * 0.012;
    let x = FLOE[0], z = FLOE[1], y = STAND, tilt = 0, turn = 0.5 * Math.sin(t * 0.5), roll = 0, flap = 0.12, look = 0, walk = 0;
    if (t < 12 || t >= 34.2) { // op de schots: rondkijken, fladderen en heen en weer waggelen
      look = Math.sin(t * 0.9) * 0.5; walk = smooth(t, 8, 9) * (1 - smooth(t, 11, 12)) + smooth(t, 35.5, 36) * (1 - smooth(t, 39, 40));
      if ((t > 3 && t < 5.5) || (t > 34.2 && t < 35.6)) flap = 0.75 + Math.sin(t * 22) * 0.55;
      roll = Math.sin(t * 8) * 0.11 * walk; x += t < 12 ? smooth(t, 8, 12) * 0.45 : 0.45 - smooth(t, 35.5, 40) * 0.45; turn = lerp(turn, Math.PI / 2, t < 12 ? smooth(t, 7, 8.5) : 1 - smooth(t, 34.6, 35.8)); if (t > 35.5 && t < 40) turn = lerp(turn, -Math.PI / 2, smooth(t, 35.4, 36) * (1 - smooth(t, 39, 40)));
    } else if (t < 13 || t > 33) { // de sprong erin of eruit
      const into = t < 13, k = into ? t - 12 : (t - 33) / 1.2, j = into ? k : 1 - k, q = swim(into ? 13 : 33);
      x = lerp(FLOE[0] + 0.45, q.x, j); z = lerp(FLOE[1], q.z, j); y = lerp(STAND, FLOAT, j) + Math.sin(k * Math.PI) * 0.4; tilt = (into ? smooth(k, 0.1, 0.8) : 1 - smooth(k, 0.3, 0.9)) * 1.45; turn = into ? lerp(Math.PI / 2, q.turn, smooth(j, 0.6, 1)) : lerp(q.turn, Math.PI / 2, smooth(k, 0, 0.5)); flap = 0.9;
    } else { const q = swim(t); x = q.x; z = q.z; turn = q.turn; tilt = 1.45 + 0.35 * Math.sin(q.deep * Math.PI); y = FLOAT + Math.sin(t * 3) * 0.02 - q.deep * 0.95; flap = 0.6 + Math.sin(t * 9) * 0.45; roll = Math.sin(t * 4.5) * 0.08; }
    pivot.position.set(x, y, z); pivot.rotation.set(tilt, turn, roll); p.head.rotation.set(-tilt * 0.55, look, 0);
    for (const f of p.flippers) f.rotation.z = f.userData.s * flap;
    p.feet.forEach((f, i) => { f.position.y = 0.025 + Math.max(0, Math.sin(t * 8 + i * Math.PI)) * 0.04 * walk; });
    rings.forEach((m, i) => { // kringen in het water achter de zwemmer
      const k = (t * 0.6 + i / 3) % 1, at = t - k / 0.6, q = swim(clamp(at, 13, 33)); m.visible = at > 13 && at < 33.4 && q.deep < 0.5; m.position.set(q.x, WATER + 0.012, q.z); m.scale.setScalar(0.2 + k * 0.4); m.material.opacity = (1 - k) * 0.5;
    });
  }
  step(0);
  return { group, step, at: (s) => { time = s; step(0); }, pose: () => ({ time, x: pivot.position.x, y: pivot.position.y, tilt: pivot.rotation.x }) };
}

// ---------------------------------------------------------------- samen
// Zien we het punt [x, y, z] (in de groep van het huis)? `hidden` = staat het achter het huis.
export function makeWildlife(parent, camera, hidden) {
  const group = new THREE.Group(); group.name = 'dieren'; parent.add(group);
  const bats = SUMMER ? makeBats() : null, penguin = season === 'winter' ? makePenguin() : null;
  for (const a of [bats, penguin]) if (a) group.add(a.group);
  for (const a of [bats, penguin]) if (a) a.group.visible = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), frustum = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 4);
  const center = [FLOE[0] + 2.5, WATER, FLOE[1]];
  const inView = () => { frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.center.set(...center); parent.localToWorld(ball.center); return frustum.intersectsSphere(ball) && !hidden(center[0], center[1], -center[2]); };
  return {
    bats, penguin,
    // Vleermuizen vliegen als het schemert (zon rond de horizon) en het droog is.
    sky(sunDeg, dry) { if (bats) bats.group.visible = dry && sunDeg > -11 && sunDeg < 1.5; },
    // Pinguïn en ijsschots alleen als het buiten onder nul is.
    frost(on) { if (penguin) penguin.group.visible = on; },
    // Beweegt er nu iets dat je kunt zien? Zo niet, dan hoeft er niet getekend te worden en blijft de accu gespaard.
    alive(outside) { group.visible = outside; return outside && !calm.matches && (bats ? bats.group.visible : !!penguin?.group.visible && inView()); },
    step(dt) { if (bats?.group.visible) bats.step(dt); if (penguin?.group.visible) penguin.step(dt); },
  };
}
