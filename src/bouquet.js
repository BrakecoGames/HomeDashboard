// Vazen met bloemen, nagebouwd van foto's. Eén boeket is één mesh met kleur per punt, dus licht om te tekenen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
const petals = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });

// Verzamelt losse vormen. De kleur loopt van c0 (onderkant) naar c1 (top), met wat verschil per vorm.
function collector() {
  const parts = [];
  const put = (geo, matrix, c0, c1 = c0, high = 1) => {
    const g = geo.clone(), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(c0), b = new THREE.Color(c1), c = new THREE.Color(), v = 0.82 + rnd() * 0.3;
    for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, THREE.MathUtils.clamp(p.getY(i) / high, 0, 1)).multiplyScalar(v); c.toArray(col, i * 3); }
    g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.applyMatrix4(matrix); parts.push(g);
  };
  return { put, mesh: () => { const m = new THREE.Mesh(mergeGeometries(parts), petals); m.castShadow = m.receiveShadow = true; return m; } };
}

// Bloemblad van 1 hoog en 1 breed. sharp: puntig in plaats van rond, cup: hoe hol.
function leaf(sharp, cup, fine = true) {
  const g = new THREE.PlaneGeometry(1, 1, 2, fine ? 5 : 2).translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i), x = p.getX(i), w = sharp ? Math.sin(Math.PI * Math.pow(t, 0.75)) + 0.04 : Math.sin(Math.PI * (0.06 + 0.8 * Math.pow(t, 1.3)));
    p.setX(i, x * w); p.setZ(i, cup * (t * t * 0.5 - Math.abs(x) * 0.5 * w));
  }
  g.computeVertexNormals(); return g;
}
const ROUND = leaf(false, 0.35), SHARP = leaf(true, 0.3), TINY = leaf(true, 0.2, false), BALL = new THREE.IcosahedronGeometry(1, 1);
for (const g of [BALL]) if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);

function builder() {
  const { put, mesh } = collector();
  const frame = (at, dir, roll = 0) => new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, roll)), V(1, 1, 1));
  // Blad in een bloem: a = richting rondom, open = hoek met de steel.
  const blade = (F, geo, a, open, w, l, c0, c1, from = V(0, 0, 0)) => put(geo, F.clone().multiply(new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromEuler(new THREE.Euler(open, a, 0, 'YXZ')), V(w, l, l))), c0, c1);
  const ball = (at, r, c, flat = 1, F = new THREE.Matrix4()) => put(BALL, F.clone().multiply(new THREE.Matrix4().compose(at, new THREE.Quaternion(), V(r, r * flat, r))), c);
  const stem = (to, c = '#4a4428', from = V((rnd() - 0.5) * 0.05, -0.06, (rnd() - 0.5) * 0.05), thick = 0.003) => {
    const mid = V(from.x * 0.5 + to.x * 0.35, from.y + (to.y - from.y) * 0.6, from.z * 0.5 + to.z * 0.35);
    put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 6, thick, 4), new THREE.Matrix4(), c);
  };
  const dirs = (n, down = -1) => Array.from({ length: n }, (_, i) => { const y = 1 - (1 - down) * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return V(Math.cos(a) * r, y, Math.sin(a) * r); });
  return {
    mesh, stem, ball, frame, blade, V,
    // Open bloem met geel hart.
    cosmos(at, dir, r, c0, c1, n = 8) {
      stem(at); const F = frame(at, dir, rnd() * 6);
      for (let i = 0; i < n; i++) blade(F, ROUND, i / n * 6.283, 1.25 + (i % 2) * 0.12, r * 5.2 / n, r, c0, c1);
      ball(V(0, r * 0.08, 0), r * 0.24, '#e0a21c', 0.55, F);
    },
    // Volle bol van smalle blaadjes (dahlia, chrysant).
    pompon(at, dir, r, c0, c1, n = 90) {
      stem(at); const F = frame(at, dir); ball(V(0, 0, 0), r * 0.45, c0, 1, F);
      for (const d of dirs(n, -0.7)) put(ROUND, F.clone().multiply(frame(d.clone().multiplyScalar(r * 0.3), d, rnd() * 6)).multiply(new THREE.Matrix4().makeScale(r * 0.36, r * 0.75, r * 0.7)), c0, c1);
    },
    // Hortensia: een bol van kleine bloempjes met vier blaadjes.
    hydrangea(at, r, c0, c1) {
      stem(at);
      for (const d of dirs(64, -0.6)) { const F = frame(at.clone().addScaledVector(V(d.x, d.y * 0.8, d.z), r * (0.9 + rnd() * 0.15)), d, rnd() * 6); for (let i = 0; i < 4; i++) blade(F, TINY, i * 1.571, 1.3, r * 0.3, r * 0.27, c0, c1); }
      ball(at, r * 0.82, c0, 0.8);
    },
    // Hoge aar vol kleine bloemen, met knoppen in de punt.
    spike(at, dir, high, r, c0, c1, bud) {
      const d = dir.clone().normalize(); stem(at.clone().addScaledVector(d, high * 0.95), bud); const F = frame(at, d);
      for (let i = 0; i < 150; i++) {
        const t = i / 150, a = i * 2.4, k = t < 0.72 ? 1 - t * 0.45 : 0, from = V(0, t * high, 0);
        if (k) for (const s of [-0.35, 0, 0.35]) blade(F, TINY, a + s, 1.15, r * 0.45, r * k * (0.8 + rnd() * 0.4), c0, c1, from);
        else blade(F, TINY, a, 0.5, r * 0.22, r * 0.5 * (1.25 - t), bud, c0, from);
      }
    },
    // Herfstblad met vijf punten.
    maple(at, dir, r, c0, c1) {
      stem(at, '#7a4a24'); const F = frame(at, dir, rnd() * 6);
      [[0, 1], [0.85, 0.85], [-0.85, 0.85], [1.75, 0.55], [-1.75, 0.55]].forEach(([a, l]) => blade(F, SHARP, a, 1.35, r * 0.34, r * l, c0, c1));
    },
    berries(at, n, spread, c) {
      stem(at, '#5a3a26'); for (let i = 0; i < n; i++) { const p = at.clone().add(V((rnd() - 0.5) * spread, (rnd() - 0.3) * spread, (rnd() - 0.5) * spread)); stem(p, '#5a3a26', at.clone().multiplyScalar(0.8), 0.0015); ball(p, 0.009 + rnd() * 0.004, c); }
    },
    foliage(at, dir, w, l, c0, c1) { stem(at); const F = frame(at, dir, rnd() * 6); blade(F, SHARP, 0, 0.25, w, l, c0, c1); },
  };
}

const turned = (points, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 36), mat); m.castShadow = m.receiveShadow = true; return m; };

// Het grote boeket op de eettafel: taupe vaas, herfstkleuren en de hoge rode aar.
export function tableBouquet() {
  const g = new THREE.Group(), B = builder(), { V } = B;
  g.add(turned([[0, 0], [0.075, 0], [0.088, 0.02], [0.1, 0.2], [0.102, 0.25], [0.09, 0.285], [0.062, 0.3], [0.058, 0.31], [0.05, 0.31], [0.05, 0.26]], new THREE.MeshStandardMaterial({ color: '#94857b', roughness: 0.75, side: THREE.DoubleSide })));
  const wine = ['#3d0a1c', '#8a1732'], hot = ['#8c1035', '#e2345f'], orange = ['#b9540f', '#f29a2e'], fire = ['#e8a02c', '#d23f22'];
  B.spike(V(0.08, 0.16, -0.02), V(0.42, 1, -0.12), 0.4, 0.055, '#a3142f', '#e0405a', '#7a5a34');
  B.hydrangea(V(0.0, 0.09, 0.15), 0.082, '#a85a72', '#e3a2ab'); B.hydrangea(V(-0.15, 0.09, -0.02), 0.075, '#a86a62', '#e6b0a2'); B.hydrangea(V(0.1, 0.1, -0.13), 0.07, '#a85a72', '#dd97a6');
  B.pompon(V(-0.08, 0.03, 0.14), V(-0.5, 0.35, 1), 0.075, '#26060f', '#64142b', 120); B.pompon(V(0.15, 0.04, 0.08), V(1, 0.4, 0.5), 0.062, '#26060f', '#5a1128', 100);
  for (const [x, y, z, r] of [[0.02, 0.27, 0.06, 0.06], [-0.13, 0.24, 0.08, 0.05], [0.19, 0.15, 0.02, 0.048], [-0.06, 0.24, -0.13, 0.055], [0.12, 0.2, 0.13, 0.045]]) B.pompon(V(x, y, z), V(x * 2, 0.7, z * 3), r, ...orange, 70);
  for (const [x, y, z, r] of [[-0.05, 0.17, 0.17, 0.065], [-0.22, 0.1, 0.07, 0.06], [-0.13, 0.32, -0.04, 0.055], [0.04, 0.2, -0.19, 0.06]]) B.cosmos(V(x, y, z), V(x * 4, 0.8, z * 5), r, ...wine);
  for (const [x, y, z, r] of [[0.07, 0.16, 0.19, 0.04], [0.2, 0.22, 0.07, 0.042], [0.24, 0.1, -0.05, 0.045], [-0.16, 0.16, 0.13, 0.038], [0.12, 0.29, 0.03, 0.04], [-0.2, 0.17, -0.1, 0.042], [0.14, 0.15, -0.17, 0.04], [-0.03, 0.13, -0.2, 0.038], [0.17, 0.04, 0.17, 0.042]]) B.cosmos(V(x, y, z), V(x * 4, 0.7, z * 4), r, ...hot, 7);
  for (const [x, y, z, r] of [[-0.18, 0.4, 0.02, 0.11], [-0.1, 0.37, 0.08, 0.09], [0.06, 0.33, 0.1, 0.085], [0.22, 0.26, 0.12, 0.08], [0.25, 0.17, 0.08, 0.075], [-0.12, 0.28, -0.15, 0.09], [0.1, 0.32, -0.14, 0.08]]) B.maple(V(x, y, z), V(x * 1.5, 1, z * 2), r, ...fire);
  for (const [x, y, z, l] of [[-0.2, 0.25, -0.05, 0.17], [-0.16, 0.3, 0.05, 0.15], [0.02, 0.28, -0.14, 0.15], [0.17, 0.27, 0.0, 0.13], [-0.1, 0.12, 0.2, 0.12]]) B.foliage(V(x, y, z), V(x * 4, 0.9, z * 4), 0.06, l, '#2a1512', '#4a2a22');
  for (const [x, y, z, n] of [[-0.06, 0.45, -0.02, 8], [-0.25, 0.14, 0.02, 8], [0.0, 0.41, 0.08, 6], [0.13, 0.36, 0.1, 6], [0.03, 0.4, -0.12, 6]]) B.berries(V(x, y, z), n, 0.12, '#a83a44');
  for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 0.1 + rnd() * 0.08; B.foliage(V(Math.cos(a) * r, 0.02 + rnd() * 0.12, Math.sin(a) * r), V(Math.cos(a), 0.7, Math.sin(a)), 0.03, 0.09, '#3a3a1e', '#6a5a2c'); }
  const m = B.mesh(); m.position.y = 0.3; g.add(m); return g;
}

// Zwarte vaas met gouden voet, witte bloesem en goudkleurig blad (vakkenkast).
export function goldBouquet() {
  const g = new THREE.Group(), B = builder(), { V } = B;
  g.add(turned([[0, 0.05], [0.062, 0.05], [0.066, 0.18], [0.05, 0.215], [0.028, 0.23], [0.03, 0.25]], new THREE.MeshStandardMaterial({ color: '#1c1c1f', roughness: 0.7, side: THREE.DoubleSide })));
  g.add(turned([[0, 0], [0.045, 0], [0.058, 0.02], [0.063, 0.055]], new THREE.MeshStandardMaterial({ color: '#b89554', roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide })));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.04 + rnd() * 0.12, y = 0.08 + rnd() * 0.2; B.cosmos(V(Math.cos(a) * r * 0.75, y, Math.sin(a) * r), V(Math.cos(a), 0.6, Math.sin(a)), 0.022, '#cbbd94', '#f3ecd6', 5); }
  for (let i = 0; i < 12; i++) { const a = i * 1.9, r = 0.05 + rnd() * 0.07; B.foliage(V(Math.cos(a) * r * 0.7, 0.12 + i * 0.018, Math.sin(a) * r), V(Math.cos(a), 0.8, Math.sin(a)), 0.045, 0.07, '#8a7440', '#d9c68c'); }
  const m = B.mesh(); m.position.y = 0.24; g.add(m); return g;
}

// Witte vaas met een vrolijk bosje (op de piano).
export function pianoBouquet() {
  const g = new THREE.Group(), B = builder(), { V } = B;
  g.add(turned([[0, 0], [0.042, 0], [0.062, 0.05], [0.055, 0.1], [0.027, 0.15], [0.036, 0.18]], new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.4, side: THREE.DoubleSide })));
  const c = [['#7a1f52', '#c23f7c'], ['#b5202c', '#e23c3c'], ['#c8871a', '#f2bb3a'], ['#27418f', '#4b6fd0'], ['#4b2c7a', '#7f55b8']];
  for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.03 + rnd() * 0.08; B.cosmos(V(Math.cos(a) * r, 0.05 + rnd() * 0.15, Math.sin(a) * r), V(Math.cos(a), 0.9, Math.sin(a)), 0.028 + rnd() * 0.012, ...c[i % 5], 6); }
  for (let i = 0; i < 10; i++) { const a = i * 2.1; B.foliage(V(Math.cos(a) * 0.05, 0.02 + rnd() * 0.1, Math.sin(a) * 0.05), V(Math.cos(a), 0.9, Math.sin(a)), 0.02, 0.08, '#2f5a2c', '#5a8a3e'); }
  const m = B.mesh(); m.position.y = 0.17; g.add(m); return g;
}
