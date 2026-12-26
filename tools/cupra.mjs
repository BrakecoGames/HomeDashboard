// Maakt src/models/cupra.bin: de carrosserie van de Cupra Raval, zelf opgebouwd uit maten en aanzichten (4,046 x 1,784 x 1,514 m).
// Gebruik: node tools/cupra.mjs. Alleen de rechterhelft (x >= 0); cars.js spiegelt hem. Voorkant = +z, y = hoogte boven de grond.
import fs from 'node:fs';
const H = 0.02, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ss = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };
// Vloeiende lijn (monotoon, dus zonder doorschieten) door punten [x, y].
const curve = (p) => {
  const n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
  return (x) => { if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * p[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * p[i + 1][1] + (b - a) * h * m[i + 1]; };
};
const segDist = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
const poly = (pts) => (x, y) => { // afstand tot veelhoek, binnen negatief
  let d = 1e9, inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; d = Math.min(d, segDist(x, y, a, b)); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
  return inside ? -d : d;
};
const line = (pts) => (x, y) => { let d = 1e9, s = 1; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], e = segDist(x, y, a, b); if (e < d - 1e-9) { d = e; s = Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) || 1; } } return d * s; };
const round = (pts, n = 14) => pts.flatMap((_, i) => { const P = (k) => pts[(k + pts.length) % pts.length], [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; if (b[2]) return [[b[0], b[1]]]; // [.., .., 1] = recht stuk na dit punt
  return Array.from({ length: n }, (_, k) => { const t = k / n; return [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)); }); });

// --- de vorm: zijaanzicht (midden van de auto), breedte per hoogte en breedte per lengte
const outline = poly(round([
  [1.9, 0.17, 1], [2.0, 0.21], [2.023, 0.4], [2.005, 0.56], [2.01, 0.66], [1.985, 0.725], [1.87, 0.8], [1.68, 0.88], [1.4, 0.955], [1.1, 1.005], [0.9, 1.04],
  [0.55, 1.225], [0.25, 1.38], [0.0, 1.455], [-0.4, 1.497], [-0.85, 1.492], [-1.25, 1.465], [-1.55, 1.43], [-1.735, 1.4, 1], [-1.745, 1.355, 1], [-1.62, 1.325], [-1.78, 1.225], [-1.915, 1.1], [-1.985, 1.055], [-1.985, 0.995], [-1.945, 0.92], [-1.925, 0.8], [-1.955, 0.71], [-2.015, 0.63], [-2.02, 0.45], [-1.97, 0.28, 1], [-1.85, 0.2, 1],
]));
const W = curve([[0.1, 0.8], [0.2, 0.85], [0.35, 0.878], [0.55, 0.89], [0.72, 0.892], [0.84, 0.882], [0.93, 0.855], [1.0, 0.805], [1.06, 0.765], [1.2, 0.705], [1.34, 0.64], [1.43, 0.592], [1.6, 0.5]]);
const P = curve([[-2.06, 0.66], [-2.0, 0.755], [-1.9, 0.825], [-1.7, 0.878], [-1.35, 0.9], [-0.9, 0.888], [-0.2, 0.876], [0.6, 0.88], [1.25, 0.896], [1.55, 0.885], [1.75, 0.85], [1.88, 0.79], [1.97, 0.7], [2.04, 0.56]]);
const field = (x, y, z) => {
  x = Math.abs(x);
  const crown = 0.075 + 0.04 * ss(z, 0.9, 1.5), s = outline(z, y + crown * x * x * ss(y, 0.6, 0.85));
  let w = W(y);
  w += 0.036 * ss(-z, 0.75, 1.3) * Math.exp(-(((y - 0.97) / 0.1) ** 2)); // heup boven het achterwiel
  w += 0.016 * ss(z, 0.75, 1.2) * Math.exp(-(((y - 0.84) / 0.12) ** 2)); // voorspatbord
  w -= 0.034 * Math.exp(-(((y - 0.47 - 0.05 * z) / 0.13) ** 2)) * ss(z, -0.98, -0.6) * (1 - ss(z, 0.45, 0.9)); // holle deuren
  w -= 0.055 * ss(-z, 0.95, 1.9) * ss(y, 1.06, 1.3); // dak loopt naar achteren smaller toe
  const over = 0.05 * ss(-z, 1.6, 1.95) * Math.exp(-(((y - 0.82) / 0.1) ** 2)); // onder de lichtbalk iets naar binnen
  return smax(smax((x - w + over) * 0.93, (x - P(z)) * 0.9, 0.05), s, 0.075);
};
const E = 0.008, grad = (x, y, z) => { const g = [field(x + E, y, z) - field(x - E, y, z), field(x, y + E, z) - field(x, y - E, z), field(x, y, z + E) - field(x, y, z - E)]; const l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l, l / (2 * E)]; };

// --- huid: één punt per doorsneden blokje, daarna precies op het oppervlak geschoven
const nx = Math.ceil(0.98 / H) + 1, ny = Math.ceil(1.5 / H), nz = Math.ceil(4.2 / H), X = (i) => (i - 0.5) * H, Y = (j) => 0.08 + j * H, Z = (k) => -2.1 + k * H;
const val = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)), at = (i, j, k) => (i * (ny + 1) + j) * (nz + 1) + k;
for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) for (let k = 0; k <= nz; k++) val[at(i, j, k)] = field(X(i), Y(j), Z(k));
const verts = [], id = new Map();
const vert = (i, j, k) => {
  const key = at(i, j, k); if (id.has(key)) return id.get(key);
  let p = [0, 0, 0], n = 0; const c = (a) => [i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2)];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) { const A = c(a), B = c(a | bit), u = val[at(...A)], v = val[at(...B)]; if ((u < 0) !== (v < 0)) { const t = u / (u - v); p[0] += mix(X(A[0]), X(B[0]), t); p[1] += mix(Y(A[1]), Y(B[1]), t); p[2] += mix(Z(A[2]), Z(B[2]), t); n++; } }
  p = p.map((q) => q / n); if (i === 0) p[0] = 0;
  for (let q = 0; q < 5; q++) { const f = field(...p), g = grad(...p); for (let r = 0; r < 3; r++) p[r] -= clamp(f / Math.max(g[3], 0.3), -H / 2, H / 2) * g[r]; if (i === 0) p[0] = 0; }
  const g = grad(...p); if (i === 0) g[0] = 0; verts.push([...p, g[0], g[1], g[2]]); id.set(key, verts.length - 1); return verts.length - 1;
};
let tris = []; const quad = (a, b, c, d, flip) => { const q = [a, b, c, d].map((v) => verts[v]); if (flip) q.reverse(); const e = Math.hypot(...[0, 1, 2].map((r) => q[0][r] - q[2][r])), f = Math.hypot(...[0, 1, 2].map((r) => q[1][r] - q[3][r])); tris.push(...(e < f ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[1], q[2], q[3]], [q[1], q[3], q[0]]])); };
for (let i = 0; i < nx; i++) for (let j = 1; j < ny; j++) for (let k = 1; k < nz; k++) {
  const u = val[at(i, j, k)] < 0;
  if (u !== val[at(i + 1, j, k)] < 0) quad(vert(i, j - 1, k - 1), vert(i, j, k - 1), vert(i, j, k), vert(i, j - 1, k), !u);
  if (i > 0 && u !== val[at(i, j + 1, k)] < 0) quad(vert(i - 1, j, k - 1), vert(i - 1, j, k), vert(i, j, k), vert(i, j, k - 1), !u);
  if (i > 0 && u !== val[at(i, j, k + 1)] < 0) quad(vert(i - 1, j - 1, k), vert(i, j - 1, k), vert(i, j, k), vert(i - 1, j, k), !u);
}
{ let ok = 0; for (const [a, b, c] of tris) { const u = [0, 1, 2].map((r) => b[r] - a[r]), v = [0, 1, 2].map((r) => c[r] - a[r]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; ok += n[0] * a[3] + n[1] * a[4] + n[2] * a[5] > 0 ? 1 : -1; } if (ok < 0) tris = tris.map(([a, b, c]) => [a, c, b]); }

// --- onderdelen: vlakken in zij-, voor- of achteraanzicht. Volgorde = wat bovenop ligt eerst.
const side = (pts) => { const f = poly(pts); return (v) => f(v[2], v[1]); }, front = (pts) => { const f = poly(pts); return (v) => (v[2] > 0 ? f(v[0], v[1]) : 1); }, rear = (pts) => { const f = poly(pts); return (v) => (v[2] < -0.9 ? f(v[0], v[1]) : 1); };
const both = (...f) => (v) => Math.max(...f.map((g) => g(v))), minus = (f, g) => (v) => Math.max(f(v), -g(v)), grow = (f, d) => (v) => f(v) - d;
const AX = [1.27, -1.329], AY = 0.335, arch = (r) => (v) => (v[0] < 0.45 ? 1 : Math.min(...AX.map((z) => Math.hypot(v[2] - z, v[1] - AY))) - r);
const dlo = side([[0.6, 1.0], [0.47, 1.1], [0.1, 1.335], [-0.1, 1.378], [-0.4, 1.4], [-0.8, 1.398], [-1.05, 1.375], [-1.2, 1.29], [-1.3, 1.13], [-1.27, 1.075], [-1.0, 1.052], [-0.4, 1.025]]);
const pillar = side([[-0.36, 0.9], [-0.33, 1.5], [-0.41, 1.5], [-0.46, 0.9]]);
const lamp = both(side([[2.05, 0.68], [2.0, 0.735], [1.86, 0.95], [1.66, 1.0], [1.43, 0.96], [1.5, 0.872], [1.64, 0.79], [1.82, 0.705], [1.93, 0.672]]), (v) => (0.47 + (2.0 - v[2]) * 0.68 - v[0]) * 0.8);
const drl = [0, 1, 2].map((i) => both(side([[1.95 - i * 0.13, 0.69 + i * 0.026], [1.8 - i * 0.12, 0.85 + i * 0.03], [1.786 - i * 0.12, 0.848 + i * 0.03], [1.932 - i * 0.13, 0.687 + i * 0.026]]), lamp));
const mesh = front([[-0.1, 0.255], [0.47, 0.255], [0.57, 0.545], [-0.1, 0.545]]), chin = front([[-0.1, 0.05], [0.95, 0.05], [0.95, 0.2], [0.75, 0.215], [0.6, 0.235], [-0.1, 0.235]]);
const vent = both(front([[0.735, 0.55], [0.99, 0.6], [0.99, 0.34], [0.84, 0.3]]), side([[1.92, 0.2], [1.92, 0.7], [1.72, 0.7], [1.8, 0.2]])), duct = front([[0.56, 0.255], [0.7, 0.255], [0.64, 0.4]]);
const bar = both(rear([[-0.1, 0.995], [0.99, 0.995], [0.99, 1.06], [-0.1, 1.06]]), side([[-2.1, 0.98], [-1.8, 0.985], [-1.55, 1.035], [-1.6, 1.052], [-2.1, 1.075]]));
const window = rear([[-0.1, 1.115], [0.6, 1.118], [0.585, 1.17], [0.515, 1.343], [-0.1, 1.348]]), fin = both(rear([[0.5, 1.4], [0.6, 1.1], [0.7, 1.085], [0.62, 1.28], [0.56, 1.4]]), (v) => v[2] + 1.42);
const base = rear([[-0.1, 0.05], [0.99, 0.05], [0.99, 0.3], [0.86, 0.33], [0.66, 0.44], [0.52, 0.665], [-0.1, 0.685]]);
const REGIONS = [
  ['weg', arch(0.374)], ['trim', (v) => (v[1] < 0.18 ? -1 : v[1] - 0.18)], ['trim', arch(0.4)],
  ...drl.map((f) => ['drl', f]), ['lamp', lamp],
  ['glass', minus(dlo, grow(pillar, 0))], ['trim', grow(dlo, 0.012)],
  ['glass', front([[-0.1, 1.05], [0.69, 1.05], [0.66, 1.16], [0.53, 1.402], [-0.1, 1.425]])], ['trim', front([[-0.1, 1.0], [0.74, 1.0], [0.705, 1.16], [0.555, 1.425], [-0.1, 1.44]])],
  ['red', bar], ['glass', window], ['trim', fin], ['red', both(rear([[0.735, 0.6], [0.775, 0.63], [0.765, 0.41], [0.745, 0.41]]))], ['trim', base],
  ['mesh', mesh], ['trim', front([[-0.1, 0.615], [0.66, 0.622], [0.72, 0.655], [0.66, 0.65], [-0.1, 0.643]])], ['trim', chin], ['trim', vent], ['trim', duct],
  ['trim', side([[0.98, 0.05], [0.98, 0.225], [0.6, 0.255], [-0.98, 0.37], [-0.98, 0.05]])],
];
const seam = (f, on) => [f, on]; // naden: smalle zwarte lijn, alleen waar `on` geldt
const SEAMS = [
  seam((() => { const f = line([[0.62, 0.2], [0.66, 0.5], [0.64, 0.8], [0.53, 1.0]]); return (v) => f(v[2], v[1]); })(), (v) => v[0] > 0.6 && v[1] > 0.22 && v[1] < 1.02),
  seam((() => { const f = line([[-0.46, 0.2], [-0.44, 0.6], [-0.4, 1.04]]); return (v) => f(v[2], v[1]); })(), (v) => v[0] > 0.6 && v[1] > 0.22 && v[1] < 1.04),
  seam((() => { const f = line([[-0.97, 0.3], [-1.02, 0.62], [-1.15, 0.82], [-1.28, 0.95], [-1.29, 1.08]]); return (v) => f(v[2], v[1]); })(), (v) => v[0] > 0.6 && v[1] > 0.6 && v[1] < 1.08),
  seam((() => { const f = line([[0.735, 1.1], [0.72, 0.95], [0.66, 0.82], [0.53, 0.66]]); return (v) => f(v[0], v[1]); })(), (v) => v[2] < -1.6 && v[1] > 0.67 && v[1] < 1.09),
  seam((() => { const f = line([[2.0, 0.42], [1.8, 0.62], [1.5, 0.7], [1.2, 0.74], [0.9, 0.755]]); return (v) => f(v[2], v[0]); })(), (v) => v[1] > 0.74 && v[2] > 0.88 && v[2] < 1.95),
  ...[[-0.33, -0.16, 0.865], [-1.12, -0.95, 0.9]].map(([a, b, y]) => seam((() => { const f = poly([[a, y - 0.018], [a - 0.012, y], [a, y + 0.018], [b, y + 0.018], [b + 0.012, y], [b, y - 0.018]]); return (v) => f(v[2], v[1]); })(), (v) => v[0] > 0.6)),
];
const lerp = (a, b, t) => { const v = a.map((q, i) => mix(q, b[i], t)), l = Math.hypot(v[3], v[4], v[5]) || 1; v[3] /= l; v[4] /= l; v[5] /= l; return v; };
const cut = (list, f, near = () => true) => { // driehoeken precies langs f = 0 doorsnijden
  const out = [];
  for (const t of list) {
    if (!near(t[0])) { out.push(t); continue; }
    const d = t.map((v) => { const q = f(v); return Math.abs(q) < 2e-4 ? 0 : q; }); if (d.every((q) => q >= 0) || d.every((q) => q <= 0)) { out.push(t); continue; }
    const a = [], b = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] >= 0) a.push(t[i]); if (d[i] <= 0) b.push(t[i]); if (d[i] * d[j] < 0) { let u = d[i] / (d[i] - d[j]); for (let q = 0; q < 3; q++) { const e = f(lerp(t[i], t[j], u)), s = 0.004; const g = (f(lerp(t[i], t[j], u + s)) - f(lerp(t[i], t[j], u - s))) / (2 * s); if (Math.abs(g) > 1e-6) u = clamp(u - e / g, 0.001, 0.999); } const p = lerp(t[i], t[j], u); a.push(p); b.push(p); } }
    for (const q of [a, b]) for (let i = 1; i + 1 < q.length; i++) out.push([q[0], q[i], q[i + 1]]);
  }
  return out;
};
for (const [, f] of REGIONS) tris = cut(tris, f);
for (const [f, on] of SEAMS) { const near = (v) => on(v) && Math.abs(f(v)) < 0.05; tris = cut(tris, f, near); tris = cut(tris, (v) => f(v) - 0.0028, near); tris = cut(tris, (v) => f(v) + 0.0028, near); }
const parts = {};
for (const t of tris) {
  const c = lerp(lerp(t[0], t[1], 0.5), t[2], 1 / 3); let name = REGIONS.find(([, f]) => f(c) < 0)?.[0] ?? 'paint'; if (name === 'weg') continue;
  if (name === 'paint' && SEAMS.some(([f, on]) => on(c) && Math.abs(f(c)) < 0.0028)) name = 'trim'; (parts[name] ??= []).push(t);
}
// --- wegschrijven: korte getallen, gedeelde punten
const S = 2.2, chunks = [], head = { scale: S, parts: [] }; let size = 0; const push = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - b.length % 4) % 4, o = size; chunks.push(b, Buffer.alloc(pad)); size += b.length + pad; return o; };
for (const [name, list] of Object.entries(parts)) {
  const map = new Map(), pos = [], nor = [], idx = [];
  for (const t of list) { const q = t.map((v) => { const p = v.slice(0, 3).map((n) => Math.round(n / S * 32767)), n = v.slice(3).map((c) => Math.round(clamp(c, -1, 1) * 127)), key = p.join(); if (!map.has(key)) { map.set(key, pos.length / 3); pos.push(...p); nor.push(...n); } return map.get(key); }); if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) idx.push(...q); }
  head.parts.push({ name, count: pos.length / 3, index: idx.length, pos: push(new Int16Array(pos)), nor: push(new Int8Array(nor)), idx: push(new Uint32Array(idx)) });
}
let json = JSON.stringify(head); while ((json.length + 4) % 4) json += ' '; const len = Buffer.alloc(4); len.writeUInt32LE(json.length);
fs.writeFileSync(new URL('../src/models/cupra.bin', import.meta.url), Buffer.concat([len, Buffer.from(json), ...chunks]));
console.log(head.parts.map((p) => `${p.name} ${p.index / 3}`).join(', '), Math.round(size / 1024), 'kB');
