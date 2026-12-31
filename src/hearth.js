// De sierhaard met keramische houtblokken, en de vaas met droogbloemen en veren ernaast. Nagebouwd van foto's van de gebruiker.
// Eigen toevalsreeks: rnd() uit textures.js is één gedeelde reeks, extra aanroepen verschuiven daar andere dingen in huis.
// Kijkrichting in dit bestand: x = naar rechts, z = naar de kijker toe, y = omhoog.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 7; const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c), UP = V(0, 1, 0), wob = (a) => (rand() - 0.5) * a;

// Verzamelt losse driehoeken met een kleur per punt.
function heap() {
  const p = [], n = [], c = [], one = (v, m, k) => { p.push(v.x, v.y, v.z); n.push(m.x, m.y, m.z); c.push(k.r, k.g, k.b); };
  return {
    tri(a, b, d, na, nb, nd, ca, cb, cd) { one(a, na, ca); one(b, nb, cb); one(d, nd, cd); },
    geo(g, m, k) { const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position, b = q.attributes.normal, r = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < a.count; i++) one(V().fromBufferAttribute(a, i).applyMatrix4(m), V().fromBufferAttribute(b, i).applyMatrix3(r).normalize(), k); },
    // Dun sliertje: breed bij het begin, puntig aan het eind.
    strand(a, b, d, w, c0, c1) { const s = b.clone().sub(a).cross(V(0.3, 0.2, 1)).normalize().multiplyScalar(w / 2), m = d.clone().sub(a).setY(0).normalize().multiplyScalar(0.6).add(V(0, 0.7, 0.4)).normalize(), l = b.clone().sub(s), r = b.clone().add(s), mid = c0.clone().lerp(c1, 0.5); this.tri(a, l, r, m, m, m, c0, mid, mid); this.tri(l, d, r, m, m, m, mid, c1, mid); },
    mesh(o) { const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, ...o })); m.castShadow = m.receiveShadow = true; return m; },
  };
}

// Houtblok met diepe schorsgroeven; de zaagvlakken zijn lichter, met ringen.
function log(H, pts, r0, r1, ends = 3) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), S = 18, N = 22, k0 = rand() * 9, k1 = rand() * 9, rows = [], dark = C('#262422'), mid = C('#4b4846'), ash = C('#8b8782'), f = curve.computeFrenetFrames(S);
  for (let i = 0; i <= S; i++) {
    const t = i / S, o = curve.getPointAt(t), row = [];
    for (let j = 0; j <= N; j++) {
      const a = j / N * Math.PI * 2, groove = Math.abs(Math.sin(a * 4 + k0 + Math.sin(t * 5 + k1) * 0.45)) * 0.6 + Math.abs(Math.sin(a * 9 + Math.sin(t * 13 + k0) * 0.8 + k1)) * 0.4, knot = 0.12 * Math.sin(t * 9 + k0) * Math.cos(a + k1);
      const r = (r0 + (r1 - r0) * t) * (0.84 + 0.2 * groove + knot + (j % N ? wob(0.05) : 0)), dir = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a));
      const col = groove < 0.5 ? dark.clone().lerp(mid, groove * 2) : mid.clone().lerp(ash, (groove - 0.5) * 1.5 * Math.max(0.15, dir.y)); row.push([o.clone().addScaledVector(dir, r), dir, col]);
    }
    row[N] = row[0]; rows.push(row);
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) { const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]]; H.tri(a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]); H.tri(a[0], c[0], d[0], a[1], c[1], d[1], a[2], c[2], d[2]); }
  for (const [e, i, s] of [[1, 0, -1], [2, S, 1]]) if (ends & e) {
    const o = curve.getPointAt(i / S), m = f.tangents[i].clone().multiplyScalar(s), ring = (k) => rows[i].map(([p]) => o.clone().lerp(p, k)), tone = [C('#5b4c3b'), C('#8a7660'), C('#665646'), C('#857260'), C('#3f3a35')], at = [0, 0.28, 0.52, 0.8, 1].map(ring);
    for (let k = 0; k < 4; k++) for (let j = 0; j < N; j++) { const [a, b, c, d] = [at[k][j], at[k][j + 1], at[k + 1][j + 1], at[k + 1][j]]; H.tri(a, b, c, m, m, m, tone[k], tone[k], tone[k + 1]); H.tri(a, c, d, m, m, m, tone[k], tone[k + 1], tone[k + 1]); }
  }
}

export function hearth(M, wide = 0.82, deep = 0.4) {
  const g = new THREE.Group(); g.name = 'haard'; const box = (mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); };
  const tray = new THREE.MeshStandardMaterial({ color: '#1d1c1c', roughness: 0.75 });
  box(tray, wide, 0.008, deep, 0, 0, 0); for (const k of [-1, 1]) { box(tray, wide, 0.016, 0.018, 0, 0, k * (deep / 2 - 0.009)); box(tray, 0.018, 0.016, deep, k * (wide / 2 - 0.009), 0, 0); }
  box(tray, wide - 0.05, 0.012, 0.012, 0, 0, deep / 2 - 0.04);
  const H = heap();
  // Achterste laag, dan de blokken die er schuin overheen naar voren liggen, dan de takken bovenop.
  log(H, [[-0.3, 0.035, -0.1], [-0.08, 0.05, -0.12], [0.1, 0.045, -0.1]], 0.03, 0.026); log(H, [[0.02, 0.045, -0.13], [0.2, 0.06, -0.1], [0.34, 0.04, -0.09]], 0.032, 0.028);
  log(H, [[-0.13, 0.035, 0.12], [-0.2, 0.05, 0.05], [-0.29, 0.06, -0.03]], 0.032, 0.029); log(H, [[-0.045, 0.038, 0.13], [-0.12, 0.07, 0.03], [-0.21, 0.1, -0.06]], 0.036, 0.03);
  log(H, [[0.035, 0.036, 0.125], [-0.02, 0.075, 0.03], [-0.07, 0.12, -0.06]], 0.032, 0.026); log(H, [[-0.02, 0.08, 0.03], [-0.07, 0.1, -0.01], [-0.13, 0.105, -0.04]], 0.022, 0.018, 2);
  log(H, [[0.11, 0.032, 0.115], [0.075, 0.06, 0.06], [0.05, 0.1, 0.0]], 0.03, 0.02); log(H, [[0.19, 0.032, 0.09], [0.15, 0.06, 0.03], [0.12, 0.09, -0.04]], 0.03, 0.026);
  log(H, [[0.3, 0.036, 0.07], [0.21, 0.085, 0.0], [0.1, 0.125, -0.07]], 0.03, 0.028); log(H, [[0.21, 0.035, 0.12], [0.24, 0.045, 0.08], [0.31, 0.05, 0.05]], 0.024, 0.022);
  log(H, [[0.37, 0.036, 0.02], [0.28, 0.09, -0.04], [0.19, 0.135, -0.09]], 0.032, 0.027); log(H, [[0.02, 0.12, 0.0], [0.09, 0.15, -0.05], [0.13, 0.215, -0.08]], 0.017, 0.022); log(H, [[0.12, 0.19, -0.07], [0.19, 0.185, -0.07], [0.26, 0.18, -0.06]], 0.02, 0.021);
  log(H, [[-0.24, 0.07, -0.07], [-0.15, 0.12, -0.09], [-0.09, 0.17, -0.09]], 0.02, 0.022);
  // Leisteentjes: platte brokjes, vooral voor en links.
  for (let i = 0; i < 120; i++) {
    const s = new THREE.DodecahedronGeometry(0.02 + rand() * 0.012, 0), a = s.attributes.position; for (let j = 0; j < a.count; j++) { const q = Math.sin(a.getX(j) * 190 + i) * 0.16 + 1; a.setXYZ(j, a.getX(j) * q, a.getY(j) * 0.32, a.getZ(j) * q * 0.8); } s.computeVertexNormals();
    const x = i < 45 ? -0.38 + rand() * 0.2 : wob(0.76), z = i < 45 ? wob(0.28) : i < 95 ? 0.06 + rand() * 0.09 : wob(0.3);
    H.geo(s, new THREE.Matrix4().compose(V(x, 0.013 + rand() * 0.008, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(wob(0.6), rand() * 6, wob(0.6))), V(1, 1, 1)), C('#3a3938').multiplyScalar(0.7 + rand() * 0.8));
  }
  g.add(H.mesh({})); return g;
}

// Amberkleurig glas met donkere vlekken (schildpad).
function tortoise() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d'), f = c.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#5a3a12'); f.addColorStop(0.25, '#b07a28'); f.addColorStop(1, '#a87024'); c.fillStyle = f; c.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 240; i++) { const x = rand() * 512, y = rand() * 256, w = 3 + rand() * 6, h = 8 + rand() * 17, light = i % 5 === 0; c.fillStyle = light ? 'rgba(224,176,84,.55)' : `rgba(${22 + rand() * 20 | 0},${12 + rand() * 8 | 0},6,.92)`; for (const k of [-512, 0, 512]) { c.beginPath(); c.ellipse(x + k, y, w, h, wob(0.5), 0, 7); c.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export function driedBouquet() {
  const g = new THREE.Group(); g.name = 'droogbloemen'; const TOP = 0.3;
  const body = new THREE.LatheGeometry([[0, 0], [0.066, 0], [0.074, 0.01], [0.076, 0.05], [0.076, 0.24], [0.07, 0.272], [0.055, 0.292], [0.05, 0.3], [0.045, 0.298], [0.045, 0.24]].map(([r, y]) => new THREE.Vector2(r, y)), 40), hold = body.attributes;
  for (let i = 0; i < hold.uv.count; i++) hold.uv.setY(i, hold.position.getY(i) / 0.3); // vlekken niet uitrekken
  const vase = new THREE.Mesh(body, new THREE.MeshPhysicalMaterial({ map: tortoise(), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }));
  vase.castShadow = vase.receiveShadow = true; g.add(vase);
  const H = heap(), G = heap();
  const path = (to, bend = 0.25) => { const a = V(wob(0.04), TOP - 0.04, wob(0.03)), b = V(...to), m = a.clone().lerp(b, 0.55); m.x -= (b.x - a.x) * bend; m.z -= (b.z - a.z) * bend; return new THREE.QuadraticBezierCurve3(a, m, b); };
  const shaft = (S, q, r, c) => S.geo(new THREE.TubeGeometry(q, 10, r, 5), new THREE.Matrix4(), C(c));
  // Pampasgras: honderden sliertjes langs de steel, onderaan lang en los, bovenaan smal.
  const pampas = (to, fat, n = 620) => {
    const q = path(to), a = C('#cf9a5c'), b = C('#ffdfb0'); shaft(H, q, 0.003, '#a5895f');
    for (let i = 0; i < n; i++) {
      const t = 0.3 + 0.7 * Math.pow(rand(), 0.85), o = q.getPoint(t), up = q.getTangent(t), w = rand() * 6.283, side = V(Math.cos(w), wob(0.4), Math.sin(w)), s = Math.sin(Math.PI * Math.min(1, 0.18 + (t - 0.3) * 1.05)), l = (0.09 + rand() * 0.07) * (0.75 + 0.35 * s), k = fat * s * (0.35 + rand() * 0.75);
      const m = o.clone().addScaledVector(up, l * 0.5).addScaledVector(side, k * 0.7), e = o.clone().addScaledVector(up, l * 0.95).addScaledVector(side, k * 1.15).add(V(wob(0.015), -rand() * 0.02, wob(0.015))), v = 0.75 + rand() * 0.4; H.strand(o, m, e, 0.0038, a.clone().multiplyScalar(v), b.clone().multiplyScalar(v));
    }
  };
  // Zwarte veer: baarden aan twee kanten, langer in het midden en doorhangend aan de punt.
  const feather = (to, wide, from = 0.35, n = 72, c0 = '#0f0e11', c1 = '#2b2730') => {
    const q = path(to, 0.35), a = C(c0), b = C(c1); shaft(H, q, 0.0018, '#1a1715');
    for (let i = 0; i < n; i++) { const t = from + (1 - from) * i / (n - 1), o = q.getPoint(t), up = q.getTangent(t), flat = up.clone().cross(V(0.15, 0.1, 1)).normalize(), l = wide * Math.sin(Math.PI * (0.14 + 0.78 * i / n)) * (0.85 + rand() * 0.3);
      for (const s of [-1, 1]) for (const z of [-0.18, 0.18]) { const d = flat.clone().multiplyScalar(s).addScaledVector(up, 0.75).add(V(0, 0, z + wob(0.2))).normalize(); H.strand(o, o.clone().addScaledVector(d, l * 0.55), o.clone().addScaledVector(d, l).add(V(0, -l * 0.22, 0)), 0.0036, a, b); } }
  };
  // Pauwenveer: kale steel, sliertjes en een oog aan het eind.
  const peacock = (to, tilt) => {
    const q = path(to, 0.3), e = q.getPoint(1), up = q.getTangent(1); shaft(H, q, 0.0016, '#2a2018'); const face = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, tilt, Math.atan2(-up.x, up.y)));
    for (const [r, z, c] of [[0.03, 0, '#17130f'], [0.021, 0.002, '#4a3418'], [0.012, 0.004, '#0b0a12']]) H.geo(new THREE.CircleGeometry(r, 18), new THREE.Matrix4().compose(e.clone().add(V(0, 0, z)), face, V(0.8, 1.15, 1)), C(c));
    for (let i = 0; i < 46; i++) { const t = i / 45, a = (t - 0.5) * 4.6, d = V(Math.sin(a), Math.cos(a), wob(0.2)).applyQuaternion(face), l = 0.058 + rand() * 0.018, o = e.clone().addScaledVector(d, 0.022); H.strand(o, o.clone().addScaledVector(d, l * 0.5).addScaledVector(up, 0.008), o.clone().addScaledVector(d, l * 0.8).addScaledVector(up, 0.03), 0.0032, C('#17130f'), C('#3a2f22')); }
    for (let i = 0; i < 26; i++) { const t = 0.35 + rand() * 0.6, o = q.getPoint(t), s = i % 2 ? 1 : -1, d = q.getTangent(t).add(V(s * 0.9, 0, wob(0.5))).normalize(); H.strand(o, o.clone().addScaledVector(d, 0.035), o.clone().addScaledVector(d, 0.07).add(V(0, -0.012, 0)), 0.0028, C('#1c1712'), C('#332a20')); }
  };
  // Gouden eucalyptus: ronde blaadjes in paren langs de tak.
  const eucalyptus = (to, n = 11) => {
    const q = path(to, 0.15); shaft(G, q, 0.0026, '#8a6426'); const disc = new THREE.SphereGeometry(1, 12, 8);
    for (let i = 0; i < n; i++) { const t = 0.38 + 0.62 * i / (n - 1), o = q.getPoint(t), up = q.getTangent(t), r = 0.027 * (1.05 - 0.55 * i / n); for (const s of [-1, 1]) { const w = i * 1.3 + (s > 0 ? Math.PI : 0), side = V(Math.cos(w), 0, Math.sin(w)).cross(up).normalize(), d = side.clone().addScaledVector(up, 0.55).normalize(); G.geo(disc, new THREE.Matrix4().compose(o.clone().addScaledVector(d, r * 0.95), new THREE.Quaternion().setFromUnitVectors(UP, up.clone().addScaledVector(side, -0.45).normalize()), V(r, r * 0.13, r)), C(rand() > 0.5 ? '#c9983f' : '#a87a2c')); } }
  };
  // Goudbruine besjes in trosjes.
  const berries = (to, n = 90) => { const q = path(to, 0.2), ball = new THREE.IcosahedronGeometry(1, 0); shaft(G, q, 0.0018, '#6d4f22'); for (let i = 0; i < n; i++) { const t = 0.45 + 0.55 * rand(), o = q.getPoint(t).add(V(wob(0.045), wob(0.04), wob(0.045)).multiplyScalar(1.25 - t)), r = 0.0035 + rand() * 0.003; G.geo(ball, new THREE.Matrix4().compose(o, new THREE.Quaternion(), V(r, r, r)), C(rand() > 0.4 ? '#a97a34' : '#75511f')); } };

  pampas([-0.27, 0.99, 0.0], 0.05); pampas([-0.07, 1.08, -0.05], 0.06); pampas([0.13, 1.16, -0.02], 0.062, 700); pampas([-0.03, 0.88, 0.07], 0.055);
  feather([0.03, 0.96, 0.05], 0.085); feather([0.17, 0.85, 0.1], 0.08); feather([-0.27, 0.68, 0.08], 0.075); feather([-0.29, 0.43, 0.1], 0.07); feather([-0.27, 0.3, 0.14], 0.07); feather([0.2, 0.62, 0.16], 0.08); feather([0.21, 0.4, 0.2], 0.07); feather([0.0, 0.2, 0.17], 0.055, 0.25); feather([0.26, 0.3, 0.2], 0.065);
  peacock([-0.23, 0.8, 0.08], 0.2); peacock([0.2, 0.71, 0.14], -0.2);
  eucalyptus([-0.3, 0.48, 0.12], 13); eucalyptus([0.26, 0.56, 0.18]); eucalyptus([-0.14, 0.82, 0.03], 9); berries([0.27, 0.93, 0.13], 120); berries([-0.17, 0.95, 0.08], 80); berries([0.05, 0.6, 0.12], 60);
  g.add(H.mesh({ roughness: 1 }), G.mesh({ roughness: 0.42, metalness: 0.55 })); return g;
}

// Witte kaarsen op pootjes van gesmolten was, een gouden kaars en een fotolijst met een neutraal plaatje (geen familiefoto).
export function mantelThings(M) {
  const g = new THREE.Group(), cream = new THREE.MeshStandardMaterial({ color: '#f4efe4', roughness: 0.5 }), put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const flame = (x, y, z) => { put(new THREE.SphereGeometry(0.0055, 10, 8), cream, x, y + 0.01, z).scale.y = 1.9; };
  for (const [x, z, h] of [[0.0, -0.03, 0.05], [0.055, 0.05, 0.04]]) { const y = 0.035; put(new THREE.CylinderGeometry(0.02, 0.02, h, 24), cream, x, y + h / 2, z); flame(x, y + h, z); for (let i = 0; i < 6; i++) { const a = i * 1.05, l = i % 2 ? 0.05 : 0.02; put(new THREE.CapsuleGeometry(0.0035, l, 3, 6), cream, x + Math.cos(a) * 0.017, y + 0.004 - l / 2 + (i % 2 ? 0.02 : 0), z + Math.sin(a) * 0.017); } }
  put(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 20), M.gold, -0.62, 0.12, 0.05); put(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 20), cream, -0.62, 0.01, 0.05); flame(-0.62, 0.22, 0.05);
  const frame = new THREE.Group(); frame.position.set(-0.27, 0, 0.09); frame.rotation.set(-0.08, 0.18, 0); g.add(frame);
  for (const [w, h, d, y, z, mat] of [[0.17, 0.22, 0.018, 0.11, 0, M.black], [0.135, 0.185, 0.004, 0.11, 0.009, M.linen], [0.09, 0.05, 0.004, 0.075, 0.012, M.terra], [0.09, 0.05, 0.004, 0.13, 0.012, M.greige]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(0, y, z); m.castShadow = true; frame.add(m); }
  return g;
}
