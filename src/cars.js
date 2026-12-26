// De twee auto's, als gladde vormen langs dwarsdoorsneden. Voorkant = +z, wielen op y = 0. Op de platen staat een naam, nooit een echt kenteken.
import * as THREE from 'three';
import cupraUrl from './models/cupra.bin?url';

// Vloeiende vorm langs doorsneden [z, halve breedte, onderkant, bovenkant]; taper = naar boven smaller.
function shape(stations, power, taper = 0) {
  const at = (k, t) => { // Catmull-Rom per getal
    const x = t * (stations.length - 1), i = Math.min(stations.length - 2, Math.floor(x)), f = x - i, p = (j) => stations[THREE.MathUtils.clamp(j, 0, stations.length - 1)][k];
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
  };
  const point = (t, a) => {
    const [z, w, lo, hi] = [0, 1, 2, 3].map((k) => at(k, t)), c = Math.cos(a), s = Math.sin(a), e = 2 / power, v = Math.sign(s) * Math.abs(s) ** e;
    return [Math.sign(c) * Math.abs(c) ** e * w * (1 - taper * (v + 1) / 2), (lo + hi) / 2 + v * (hi - lo) / 2, z];
  };
  const when = (z) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (at(0, m) < z) a = m; else b = m; } return (a + b) / 2; };
  // Stuk van de huid tussen z0..z1 en hoek a0..a1 (0 = opzij, 90 graden = boven), iets naar buiten geschoven.
  const skin = (z0, z1, a0, a1, out = 0, n = 10, m = 8) => {
    const pos = [], idx = [], t0 = when(z0), t1 = when(z1);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) pos.push(...point(t0 + (t1 - t0) * i / n, a0 + (a1 - a0) * j / m));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1; idx.push(a, b, c, b, c + 1, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (out) { const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + q.getX(i) * out, p.getY(i) + q.getY(i) * out, p.getZ(i) + q.getZ(i) * out); }
    return g;
  };
  const cap = (end) => { // dichte voor- of achterkant
    const R = 48, pos = [...point(end, 0)], idx = []; pos[0] = 0; pos[1] = (at(2, end) + at(3, end)) / 2;
    for (let j = 0; j < R; j++) { pos.push(...point(end, j / R * Math.PI * 2)); const a = j + 1, b = (j + 1) % R + 1; idx.push(...(end ? [a, b, 0] : [b, a, 0])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  return { skin, whole: () => [skin(stations[0][0], stations.at(-1)[0], 0, Math.PI * 2, 0, 60, 56), cap(0), cap(1)] };
}

function car(M, o) {
  const g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: o.color, metalness: 0.5, roughness: 0.3 }), glass = new THREE.MeshStandardMaterial({ color: '#0b0e12', metalness: 0.3, roughness: 0.1 });
  const put = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const block = (mat, w, h, d, x, y, z) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const body = shape(o.body, 4.5, 0.05), cabin = shape(o.cabin, 3.2, 0.24), PI = Math.PI;
  for (const x of body.whole()) put(x, paint); for (const x of cabin.whole()) put(x, glass);
  if (o.roof) for (const x of shape(o.roof, 3.2, 0.1).whole()) put(x, paint);
  const red = new THREE.MeshStandardMaterial({ color: '#a3161a', emissive: '#7a0d10', emissiveIntensity: 0.5, roughness: 0.25 }), light = new THREE.MeshStandardMaterial({ color: '#dfe7ec', roughness: 0.15, metalness: 0.2 });
  // Beide zijden: links is de gespiegelde hoek.
  const both = (part, mat, z0, z1, a0, a1, out = 0.004, n, m) => { put(part.skin(z0, z1, a0, a1, out, n, m), mat).castShadow = false; put(part.skin(z0, z1, PI - a1, PI - a0, out, n, m), mat).castShadow = false; };
  const [rear, front] = [o.body[0][0], o.body.at(-1)[0]], [c0, c1] = [o.cabin[0][0], o.cabin.at(-1)[0]];
  both(cabin, paint, c0 + 0.02, c1 - 0.02, ...o.rail, 0.006, 40, 4); // stijlen en dakrand in de kleur van de auto
  both(cabin, paint, ...o.pillar, -0.2, o.rail[0], 0.006, 4, 8);
  for (const z of o.doors) both(body, M.black, z - 0.005, z + 0.005, -0.45, 0.5, 0.002, 1, 14); // deurnaden
  both(body, light, front - 0.36, front - 0.07, ...o.lamps, 0.005); both(body, red, rear + 0.01, rear + 0.3, ...o.tail, 0.005);
  both(body, M.black, front - 0.2, front - 0.01, -0.9, -0.08, 0.004); both(body, M.black, rear + 0.01, rear + 0.28, -1.1, -0.12, 0.004);
  const tyre = new THREE.CylinderGeometry(o.wheel, o.wheel, 0.2, 32), arch = new THREE.CylinderGeometry(o.wheel + 0.05, o.wheel + 0.05, 0.14, 32), rim = new THREE.CylinderGeometry(o.wheel * 0.74, o.wheel * 0.74, 0.02, 32);
  for (const x of [-1, 1]) {
    for (const z of o.axles) {
      for (const [geo, mat, out] of [[arch, M.black, o.w - 0.066], [tyre, M.dark, o.w - 0.09], [rim, M.metal, o.w + 0.012]]) put(geo, mat, x * out, geo === arch ? o.wheel + 0.02 : o.wheel, z).rotation.z = PI / 2;
      for (let k = 0; k < 5; k++) block(M.black, 0.012, o.wheel * 1.28, 0.035, x * (o.w + 0.02), o.wheel, z).rotation.x = k * PI / 5;
    }
    block(M.black, 0.05, 0.12, o.axles[0] - o.axles[1] - 2 * o.wheel - 0.1, x * (o.w - 0.035), 0.27, (o.axles[0] + o.axles[1]) / 2); // dorpel
    put(new THREE.SphereGeometry(0.1, 16, 12), paint, x * (o.w + 0.02), o.mirror[0], o.mirror[1]).scale.set(1.1, 0.72, 0.65); block(M.black, 0.22, 0.03, 0.06, x * (o.w - 0.1), o.mirror[0] - 0.05, o.mirror[1]);
    for (const z of o.handles) block(M.black, 0.01, 0.022, 0.17, x * (o.w - 0.01), o.handle, z);
  }
  o.details({ block, red, light, black: M.black, plate: M.yellow });
  return g;
}

// Leest een .bin uit src/models: onderdelen met punten, richtingen en driehoeken in korte getallen.
async function readParts(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const buf = await res.arrayBuffer(), len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), at = 4 + len;
  return { head, geos: head.parts.map((p) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf, at + p.pos, p.count * 3), 3, true)); geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, at + p.nor, p.count * 3), 3, true));
    if (p.uv != null) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, at + p.uv, p.count * 2), 2)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, at + p.idx, p.index), 1)); return [p.name, geo];
  }) };
}
// Gele plaat met een naam erop, zoals een Nederlands kenteken met blauwe strook.
function namePlate(M, name) {
  const c = document.createElement('canvas'); c.width = 520; c.height = 110; const x = c.getContext('2d');
  x.fillStyle = '#e8b21a'; x.fillRect(0, 0, 520, 110); x.fillStyle = '#1b3f94'; x.fillRect(0, 0, 46, 110);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '700 26px Arial, sans-serif'; x.fillText('NL', 23, 84);
  x.fillStyle = '#14120c'; x.font = '700 92px Arial, sans-serif'; x.fillText(name, 283, 60, 440);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map, roughness: 0.6 }); return [M.yellow, M.yellow, M.yellow, M.yellow, face, M.yellow];
}
// In deze openbare versie zit het gedownloade Tesla-model niet (de licentie staat verspreiden als los bestand niet toe): dit is de eigen, eenvoudige Model Y met kentekenplaten.
export async function loadModelY(M, { color, name } = {}) {
  const g = modelY(M, color); if (!name) return g; const geo = new THREE.BoxGeometry(0.52, 0.11, 0.012), mat = namePlate(M, name);
  const rear = new THREE.Mesh(geo, mat); rear.position.set(0, 0.72, -2.392); rear.rotation.y = Math.PI; g.add(rear);
  const front = new THREE.Mesh(geo, mat); front.position.set(0, 0.47, 2.385); g.add(front); return g;
}

export const modelY = (M, color = '#173683') => car(M, {
  color, w: 0.955, wheel: 0.355, axles: [1.45, -1.44], mirror: [1.02, 0.74], handle: 0.84, handles: [-0.12, -1.0], doors: [0.86, -0.2, -1.02], rail: [0.72, 0.98], pillar: [-1.95, -1.5], lamps: [0.3, 0.62], tail: [0.16, 0.62],
  body: [[-2.37, 0.8, 0.4, 0.88], [-2.28, 0.89, 0.32, 1.02], [-2.05, 0.935, 0.26, 1.08], [-1.45, 0.955, 0.22, 1.06], [-0.4, 0.955, 0.2, 1.0], [0.8, 0.955, 0.2, 0.98], [1.45, 0.95, 0.22, 0.93], [1.95, 0.91, 0.25, 0.84], [2.25, 0.83, 0.29, 0.75], [2.37, 0.7, 0.34, 0.66]],
  cabin: [[-2.08, 0.7, 0.9, 1.07], [-1.6, 0.79, 0.86, 1.27], [-1.0, 0.83, 0.85, 1.49], [-0.35, 0.85, 0.85, 1.61], [0.2, 0.84, 0.85, 1.59], [0.75, 0.8, 0.85, 1.36], [1.3, 0.76, 0.82, 0.98]],
  details({ block, black, plate }) { block(black, 1.35, 0.14, 0.02, 0, 0.45, -2.368); block(plate, 0.5, 0.11, 0.015, 0, 0.72, -2.375); block(black, 1.1, 0.1, 0.02, 0, 0.42, 2.367); },
});

export const raval = (M) => car(M, {
  color: '#56676d', w: 0.89, wheel: 0.345, axles: [1.28, -1.32], mirror: [1.0, 0.64], handle: 0.86, handles: [-0.1, -0.85], doors: [0.75, -0.18, -0.95], rail: [0.72, 0.92], pillar: [-1.75, -1.3], lamps: [0.34, 0.56], tail: [0.4, 0.62],
  body: [[-2.02, 0.78, 0.4, 0.9], [-1.94, 0.85, 0.32, 1.0], [-1.72, 0.88, 0.26, 1.03], [-1.3, 0.89, 0.22, 1.02], [-0.3, 0.885, 0.2, 0.98], [0.7, 0.885, 0.2, 0.98], [1.25, 0.885, 0.22, 0.96], [1.65, 0.86, 0.25, 0.9], [1.92, 0.79, 0.29, 0.82], [2.02, 0.68, 0.34, 0.74]],
  cabin: [[-1.86, 0.7, 0.88, 1.06], [-1.6, 0.75, 0.86, 1.32], [-1.1, 0.78, 0.85, 1.46], [-0.4, 0.8, 0.85, 1.51], [0.1, 0.79, 0.85, 1.48], [0.6, 0.76, 0.85, 1.28], [1.1, 0.72, 0.82, 0.98]],
  roof: [[-1.78, 0.56, 1.33, 1.38], [-1.3, 0.6, 1.4, 1.455], [-0.4, 0.62, 1.47, 1.53], [0.05, 0.6, 1.45, 1.51], [0.3, 0.54, 1.38, 1.42]],
  details({ block, red, black, plate }) { block(red, 1.3, 0.03, 0.02, 0, 0.83, -2.016); block(black, 1.35, 0.24, 0.02, 0, 0.5, -2.018); block(plate, 0.5, 0.11, 0.015, 0, 0.56, -2.032); block(black, 1.1, 0.16, 0.02, 0, 0.45, 2.017); },
});

// Cupra Raval: carrosserie uit tools/cupra.mjs (rechterhelft, hier gespiegeld), met wielen, spiegels en logo's. Lukt laden niet, dan blijft de eenvoudige raval over.
export async function loadRaval(M, { name } = {}) {
  const { head, geos } = await readParts(cupraUrl), g = new THREE.Group(), mat = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    paint: mat({ color: '#4d5d60', metalness: 0.5, roughness: 0.3 }), trim: mat({ color: '#17191c', roughness: 0.55 }), glass: mat({ color: '#0a0d11', metalness: 0.3, roughness: 0.16 }), mesh: mat({ color: '#0b0c0e', roughness: 0.8 }),
    lamp: mat({ color: '#14181d', metalness: 0.3, roughness: 0.12 }), drl: mat({ color: '#f2f6fa', emissive: '#dfeaff', emissiveIntensity: 0.55, roughness: 0.3 }), red: mat({ color: '#6d1418', emissive: '#7d0a10', emissiveIntensity: 0.35, metalness: 0.2, roughness: 0.15 }),
  };
  const copper = mat({ color: '#c07a55', metalness: 0.65, roughness: 0.35 }), rubber = mat({ color: '#17181a', roughness: 0.92 }), rim = mat({ color: '#2b2e32', metalness: 0.6, roughness: 0.4 }), silver = mat({ color: '#a9aeb3', metalness: 0.8, roughness: 0.3 });
  const put = (geo, m, x = 0, y = 0, z = 0, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  for (const [name, geo] of geos) for (const k of [1, -1]) {
    let half = geo; if (k < 0) { half = new THREE.BufferGeometry(); const flip = (n) => { const a = geo.attributes[n].clone(); for (let i = 0; i < a.count; i++) a.array[i * 3] *= -1; half.setAttribute(n, a); }; flip('position'); flip('normal'); const ix = geo.index.clone(); for (let i = 0; i < ix.count; i += 3) { const t = ix.array[i]; ix.array[i] = ix.array[i + 1]; ix.array[i + 1] = t; } half.setIndex(ix); }
    put(half, mats[name]).scale.setScalar(head.scale);
  }
  // Wielen: band met ronde schouder, donkere velg en vijf dubbele spaken met een zilveren rand.
  const R = 0.332, tyre = new THREE.LatheGeometry([[0.232, -0.1], [0.29, -0.112], [0.318, -0.104], [R, -0.075], [R, 0.075], [0.318, 0.104], [0.29, 0.112], [0.236, 0.104], [0.232, 0.06]].map(([r, y]) => new THREE.Vector2(r, y)), 48);
  const flat = (pts, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
  const spoke = flat([[-0.02, 0.03], [-0.052, 0.12], [-0.078, 0.222], [-0.03, 0.232], [-0.016, 0.15], [0.016, 0.15], [0.03, 0.232], [0.078, 0.222], [0.052, 0.12], [0.02, 0.03]], 0.018), edge = flat([[-0.026, 0.05], [-0.056, 0.13], [-0.079, 0.222], [-0.062, 0.227], [-0.042, 0.13], [-0.016, 0.05]], 0.006), aero = flat([[-0.05, 0.15], [0.05, 0.15], [0.068, 0.218], [-0.068, 0.218]], 0.01);
  for (const side of [-1, 1]) for (const z of [1.27, -1.329]) {
    const w = new THREE.Group(); w.position.set(side * 0.772, R, z); w.rotation.y = side * Math.PI / 2; g.add(w); // lokaal: +z = naar buiten
    put(tyre, rubber, 0, 0, 0, w).rotation.x = Math.PI / 2; put(new THREE.CircleGeometry(0.235, 40), mats.mesh, 0, 0, 0.045, w); put(new THREE.TorusGeometry(0.232, 0.009, 8, 48), silver, 0, 0, 0.1, w); put(new THREE.CircleGeometry(0.15, 32), silver, 0, 0, 0.05, w);
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4 + 0.2; put(spoke, rim, 0, 0, 0.078, w).rotation.z = a; for (const f of [1, -1]) { const e = put(edge, silver, 0, 0, 0.093, w); e.rotation.z = a; e.scale.x = f; if (f < 0) e.material = silver; } put(aero, mats.trim, 0, 0, 0.074, w).rotation.z = a + Math.PI * 0.2; }
    put(new THREE.CylinderGeometry(0.036, 0.04, 0.03, 24), rim, 0, 0, 0.092, w).rotation.x = Math.PI / 2;
    const well = put(new THREE.CylinderGeometry(0.372, 0.372, 0.4, 40, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: 1, side: THREE.BackSide }), side * 0.66, 0.335, z); well.rotation.z = Math.PI / 2; const wall = put(new THREE.CircleGeometry(0.372, 40, -0.35, Math.PI + 0.7), mats.mesh, side * 0.47, 0.335, z); wall.rotation.y = side * Math.PI / 2;
  }
  put(new THREE.BoxGeometry(1.5, 0.04, 3.5), mats.mesh, 0, 0.2, 0);
  for (const side of [-1, 1]) { // spiegels
    const m = put(new THREE.SphereGeometry(0.1, 24, 16), mats.trim, side * 0.935, 1.075, 0.55); m.scale.set(1.0, 0.68, 0.75); m.rotation.y = side * 0.25; put(new THREE.BoxGeometry(0.16, 0.03, 0.07), mats.trim, side * 0.83, 1.02, 0.56).rotation.z = side * 0.35;
  }
  const finn = flat([[0, 0], [0.16, 0], [0.03, 0.06], [0, 0.06]], 0.016); put(finn, mats.trim, 0.008, 1.475, -1.3).rotation.y = -Math.PI / 2;
  // Logo (V-vorm) voor en achter, letters en gele platen. Alles valt precies op de carrosserie.
  g.updateMatrixWorld(true); const skins = g.children.filter((o) => Object.values(mats).includes(o.material)), hit = (y, z, x = 0.001) => { const r = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, -Math.sign(z))).intersectObjects(skins)[0]; return r ? { z: r.point.z, n: r.normal ?? r.face.normal } : { z: Math.sign(z) * 2, n: new THREE.Vector3(0, 0, Math.sign(z)) }; };
  const logo = (s) => new THREE.ShapeGeometry([[[-1, 0.62], [-0.18, 0.3], [-0.06, -0.72], [-0.42, -0.1], [-0.52, 0.22]], [[1, 0.62], [0.52, 0.22], [0.42, -0.1], [0.06, -0.72], [0.18, 0.3]]].map((p) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x * s, y * s)))));
  const stick = (geo, m, y, dir, out = 0.006) => { const h = hit(y, dir * 4), o = put(geo, m, h.n.x * 0, y + h.n.y * out, h.z + dir * out); o.lookAt(o.position.clone().add(new THREE.Vector3(0, h.n.y, h.n.z))); o.castShadow = false; return o; };
  for (const m of [copper, mats.red]) m.side = THREE.DoubleSide;
  stick(logo(0.075), copper, 0.775, 1); stick(logo(0.085), new THREE.MeshStandardMaterial({ color: '#b01a20', emissive: '#c0141c', emissiveIntensity: 0.6, side: THREE.DoubleSide }), 1.005, -1);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.font = '700 50px Arial'; c.textAlign = 'center'; [...'CUPRA'].forEach((l, i) => c.fillText(l, 66 + i * 95, 50));
  stick(new THREE.PlaneGeometry(0.42, 0.052), new THREE.MeshStandardMaterial({ color: '#c98a66', metalness: 0.5, roughness: 0.4, alphaMap: new THREE.CanvasTexture(cv), transparent: true }), 0.815, -1);
  const plate = name ? namePlate(M, name) : M.yellow; for (const [y, dir] of [[0.47, 1], [0.545, -1]]) stick(new THREE.BoxGeometry(0.52, 0.11, 0.012), plate, y, dir, 0.014);
  const grid = Array.from({ length: 4 }, (_, r) => Array.from({ length: 9 }, (_, i) => [(i - 4) * 0.118 + (r % 2 ? 0.03 : -0.03), 0.29 + r * 0.068])).flat().filter(([x, y]) => Math.abs(x) < 0.44 + (y - 0.255) * 0.3);
  const bars = new THREE.InstancedMesh(new THREE.TorusGeometry(0.05, 0.007, 4, 4), mat({ color: '#3b4046', roughness: 0.5 }), grid.length), o = new THREE.Object3D(); grid.forEach(([x, y], i) => { o.position.set(x, y, hit(y, 4, x).z + 0.003); o.scale.set(1.1, 0.72, 1); o.updateMatrix(); bars.setMatrixAt(i, o.matrix); }); g.add(bars);
  for (const x of [-0.62, -0.52, -0.42, 0.42, 0.52, 0.62]) put(new THREE.BoxGeometry(0.018, 0.1, 0.12), mats.trim, x, 0.29, -1.95); // vinnen onder de achterbumper
  return g;
}
