// Vuilnisbakken op wielen, naar foto: taps toelopende bak met ribbels en een dikkere rand met gebogen onderkant, bol deksel met verhoogd vlak, handgrepen en beugel.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const smooth = THREE.MathUtils.smoothstep, YELLOW = new THREE.MeshStandardMaterial({ color: '#f0cc1e', roughness: 0.45 });

// Omtrek van een rechthoek met ronde hoeken: per punt de plek, de richting naar buiten en hoe ver het van het midden van zijn kant ligt (-1..1).
function outline(w, l, r, n = 9) {
  const out = [], a = w / 2 - r, b = l / 2 - r;
  for (const [nx, nz, half, off] of [[0, 1, a, l / 2], [1, 0, b, w / 2], [0, -1, a, l / 2], [-1, 0, b, w / 2]]) {
    for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * half; out.push([nx * off + nz * t, nz * off - nx * t, nx, nz, i / n * 2 - 1]); }
    const c = Math.atan2(nx, nz), ex = nx * b * 0 + (nx ? nx * a : nz * a), ez = nx ? -nx * b : nz * b;
    for (const k of [1, 2]) { const q = c + k * Math.PI / 6; out.push([ex + Math.sin(q) * r, ez + Math.cos(q) * r, Math.sin(q), Math.cos(q), 1]); }
  }
  return out;
}
// Vlak over een stapel omtrekken: rows = [y, breedte, diepte, hoekstraal], push(y, punt) = extra dikte naar buiten.
function loft(rows, push = () => 0) {
  const pos = [], idx = []; let m = 0;
  for (const [y, w, l, r] of rows) { const ring = outline(w, l, r); m = ring.length; for (const p of ring) { const e = push(y, p); pos.push(p[0] + p[2] * e, y, p[1] + p[3] * e); } }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < m; i++) { const a = j * m + i, b = j * m + (i + 1) % m, c = a + m, d = b + m; idx.push(a, b, d, a, d, c); }
  const top = pos.length / 3; pos.push(0, rows.at(-1)[0] + 0.004, 0); for (let i = 0; i < m; i++) idx.push((rows.length - 1) * m + i, (rows.length - 1) * m + (i + 1) % m, top);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const TOP = 0.9; let parts = null;
function shapes() {
  const at = (g, x, y, z, rx = 0, rz = 0) => g.rotateX(rx).rotateZ(rz).translate(x, y, z), join = (list) => mergeGeometries(list.map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; }));
  const rows = Array.from({ length: 27 }, (_, i) => { const t = i / 26; return [0.03 + t * (TOP - 0.03), 0.43 + t * 0.1, 0.48 + t * 0.14, 0.05]; });
  const body = loft(rows, (y, [, , nx, nz, s]) => { const edge = 0.47 + 0.17 * smooth(Math.abs(s), 0.25, 0.95), rim = smooth(y, edge, edge + 0.028), flat = Math.abs(nx) + Math.abs(nz) < 1.01; return rim * 0.036 + (flat ? (1 - rim) * 0.005 * Math.cos(s * Math.PI * 4) : 0) + smooth(y, TOP - 0.05, TOP - 0.035) * 0.012; });
  const lid = loft([[TOP, 0.575, 0.7, 0.06], [TOP + 0.045, 0.59, 0.72, 0.07], [TOP + 0.06, 0.55, 0.68, 0.07], [TOP + 0.068, 0.47, 0.58, 0.07], [TOP + 0.092, 0.44, 0.54, 0.07], [TOP + 0.102, 0.36, 0.44, 0.06]]);
  const bar = (r, l) => new THREE.CylinderGeometry(r, r, l, 10), block = (w, h, l) => new THREE.BoxGeometry(w, h, l), side = Math.PI / 2;
  return {
    body: join([body, at(bar(0.017, 0.5), 0, TOP - 0.03, -0.4, 0, side), ...[-0.23, 0.23].map((x) => at(block(0.035, 0.06, 0.1), x, TOP - 0.03, -0.36)), at(bar(0.028, 0.006), 0.308, 0.69, -0.17, 0, side), at(bar(0.028, 0.006), -0.308, 0.69, -0.17, 0, side)]),
    lid: join([lid, ...[-0.2, -0.07, 0.07, 0.2].map((x) => at(block(0.045, 0.045, 0.08), x, TOP + 0.035, -0.375)), at(bar(0.012, 0.46), 0, TOP + 0.035, -0.4, 0, side), // scharnier met beugel
      ...[-0.2, 0.2].map((x) => at(block(0.13, 0.03, 0.07), x, TOP + 0.045, 0.375, 0.25)), ...[-0.2, 0.2].map((x) => at(bar(0.016, 0.13), x, TOP + 0.035, 0.41, 0, side)), at(block(0.2, 0.012, 0.035), 0, TOP + 0.104, 0.1)]),
    wheels: join([...[-1, 1].flatMap((s) => [at(bar(0.1, 0.05).toNonIndexed(), s * 0.265, 0.1, -0.24, 0, side), at(bar(0.045, 0.06).toNonIndexed(), s * 0.265, 0.1, -0.24, 0, side)]), at(bar(0.012, 0.52), 0, 0.1, -0.24, 0, side)]),
  };
}
let sticker = {};
function digits(text) {
  if (sticker[text]) return sticker[text]; const cv = document.createElement('canvas'); cv.width = 320; cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.font = '900 250px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 160, 140, 310);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return (sticker[text] = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
}

// kind: 'gft' (groen), 'pmd' (geel deksel) of 'rest'. turn: 0 = voorkant naar de straat. number: witte cijfers op voorkant en zijkanten.
export function bin(parent, M, kind, x, y, d, turn = 0, number = '') {
  parts ??= shapes(); const g = new THREE.Group(); g.position.set(x, y, -d); g.rotation.y = turn; g.name = `container-${kind}`; parent.add(g);
  const mat = kind === 'gft' ? M.binGreen : M.dark, put = (geo, m) => { const k = new THREE.Mesh(geo.clone(), m); k.castShadow = k.receiveShadow = true; g.add(k); };
  put(parts.body, mat); put(parts.lid, kind === 'pmd' ? YELLOW : mat); put(parts.wheels, M.black);
  if (number) for (const [px, pz, a, w] of [[0, 0.338, 0, 0.42], [0.293, 0, Math.PI / 2, 0.42], [-0.293, 0, -Math.PI / 2, 0.42]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.8), digits(number)); m.rotation.set(0.07, a, 0, 'YXZ'); m.position.set(px, 0.68, pz); m.name = 'huisnummer'; m.receiveShadow = true; g.add(m); }
  return g;
}
