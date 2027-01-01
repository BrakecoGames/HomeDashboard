// Inrichting. Alle verdiepingen zijn nagebouwd van foto's (zonder namen of persoonlijke foto's in beeld).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FLOOR_Y, XMAS } from './plan.js';
import { rnd } from './textures.js';
import { ventilation } from './ventilation.js';
import { trippTrapp } from './tripptrapp.js';
import { hearth, driedBouquet, mantelThings } from './hearth.js';
import { tableBouquet, goldBouquet, pianoBouquet } from './bouquet.js';

export function furnish(groups, M, box) {
  let g, Y;
  const at = (f) => { g = groups[f]; Y = FLOOR_Y[f]; };
  const b = (mat, w, h, d, x, y, depth, rot) => box(g, mat, w, h, d, x, Y + y, depth, rot);
  const soft = (mat, w, h, d, x, y, depth, rot = 0, r = 0.06) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, h / 2.1, w / 2.1, d / 2.1)), mat);
    m.position.set(x, Y + y + h / 2, -depth); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  const cyl = (mat, r0, r1, h, x, y, depth, seg = 28) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
    m.position.set(x, Y + y + h / 2, -depth); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  const legs = (mat, w, d, h, x, depth, t = 0.05) => { for (const i of [-1, 1]) for (const j of [-1, 1]) b(mat, t, h, t, x + i * (w / 2 - t), 0, depth + j * (d / 2 - t)); };
  const plant = (x, d, h) => {
    cyl(M.terra, 0.16, 0.12, 0.28, x, 0, d);
    for (let i = 0; i < 16; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), M.green), a = rnd() * 6.28, r = 0.08 + rnd() * 0.2;
      leaf.scale.set(0.45, 1.5, 0.2); leaf.position.set(x + Math.cos(a) * r, Y + 0.35 + rnd() * h, -d + Math.sin(a) * r);
      leaf.rotation.set(rnd() - 0.5, a, rnd() - 0.5); leaf.castShadow = true; g.add(leaf);
    }
  };
  const books = (x, y, d, w, rot) => {
    const colors = [M.terra, M.linen, M.sofaDark, M.oak, M.doorFront];
    for (let k = 0; k < w; k += 0.05) if (rnd() > 0.2) b(colors[(rnd() * 5) | 0], rot ? 0.16 : 0.04, 0.18 + rnd() * 0.08, rot ? 0.04 : 0.16, x + (rot ? 0 : k), y, d + (rot ? k : 0));
  };
  const radiator = (w, x, d) => b(M.white, w, 0.5, 0.08, x, 0.12, d);
  const toilet = (x, d) => {
    // Wandcloset tegen de linkermuur.
    b(M.white, 0.2, 1.15, 0.62, x, 0, d);
    const bowl = soft(M.ceramic, 0.52, 0.24, 0.37, x + 0.34, 0.2, d, 0, 0.11); bowl.scale.y = 1.1;
    b(M.metal, 0.01, 0.15, 0.22, x + 0.106, 0.9, d);
  };
  const bed = (x, d, w, rot, blanket) => {
    const p = new THREE.Group(); p.position.set(x, Y, -d); p.rotation.y = rot; const keepG = g, keepY = Y; keepG.add(p); g = p; Y = 0;
    b(M.walnut, w + 0.1, 0.24, 2.1, 0, 0.06, 0); soft(M.linen, w, 0.24, 2.02, 0, 0.28, 0, 0, 0.08);
    soft(blanket, w + 0.06, 0.12, 1.3, 0, 0.45, -0.36, 0, 0.05); b(M.walnut, w + 0.16, 0.95, 0.07, 0, 0.06, 1.07);
    for (const k of w > 1.2 ? [-1, 1] : [0]) soft(M.linen, 0.66, 0.16, 0.42, k * w / 4, 0.5, 0.74, 0, 0.07);
    g = keepG; Y = keepY;
  };

  // Alles binnen fn() komt in een eigen groep, gedraaid om (x, d).
  const sub = (x, d, rot, fn) => {
    const p = new THREE.Group(), kg = g, ky = Y; p.position.set(x, Y, -d); p.rotation.y = rot; kg.add(p); g = p; Y = 0;
    fn(); g = kg; Y = ky; return p;
  };
  const holeLeaf = (() => { // blad van de gatenplant: hart met diepe inkepingen, licht gebogen
    const s = new THREE.Shape();
    for (let i = 0; i <= 48; i++) {
      const t = i / 48 * Math.PI * 2, side = Math.min(t, Math.PI * 2 - t), k = side > 0.5 && side < 2.5 && i % 6 === 0 ? 0.5 : 1;
      s[i ? 'lineTo' : 'moveTo'](Math.sin(t) * 0.15 * k, (-Math.cos(t) * 0.17 + (side < 0.5 ? 0.09 * (1 - side / 0.5) : 0)) * (k < 1 ? 0.75 : 1));
    }
    const geo = new THREE.ShapeGeometry(s), q = geo.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, -Math.abs(q.getX(i)) * 0.35);
    geo.computeVertexNormals(); return geo;
  })();
  const smallLeaf = new THREE.SphereGeometry(0.05, 7, 5);
  const place = (o, x, y, d, rot = 0) => { o.position.set(x, Y + y, -d); o.rotation.y = rot; g.add(o); return o; };
  const mounts = {};
  const mounted = (key, fn) => { mounts[key] ??= new THREE.Group(); const kg = g; if (!mounts[key].parent) kg.add(mounts[key]); g = mounts[key]; fn(); g = kg; };
  // Kerstspullen aan een stekker: een eigen groep, die verdwijnt als de stekker offline is (zie unplugged in store.js).
  mounts.festive = {};
  const festive = (key, fn) => { const kg = g; g = mounts.festive[key] = new THREE.Group(); kg.add(g); fn(); g = kg; };
  // Hoge kast: het bovenste deel verdwijnt samen met de muur.
  const tall = (key, mat, w, h, d, x, depth) => { b(mat, w, 0.95, d, x, 0.02, depth); mounted(key, () => b(mat, w, h - 0.97, d, x, 0.97, depth)); };

  // ------------------------------------------------ begane grond (naar foto's)
  at(0);
  // --- Keuken: crème blok met houten blad langs de halmuur.
  b(M.black, 0.52, 0.1, 3.2, 2.75, 0, 1.62); b(M.cream, 0.6, 0.78, 3.24, 2.78, 0.1, 1.64); b(M.counter, 0.64, 0.04, 3.28, 2.8, 0.88, 1.65);
  for (let i = 0; i < 6; i++) {
    const d = 0.29 + i * 0.54; b(M.white, 0.012, 0.6, 0.38, 3.082, 0.19, d); b(M.greige, 0.012, 0.76, 0.008, 3.082, 0.11, d + 0.27); b(M.metal, 0.03, 0.02, 0.13, 3.1, 0.76, d);
  }
  b(M.screen, 0.5, 0.012, 0.7, 2.78, 0.92, 0.65);
  { // kookzones: dunne ringen op het glas, rood als de kookplaat in gebruik is
    const line = new THREE.MeshStandardMaterial({ color: '#6d7078', roughness: 0.5 }), heat = new THREE.MeshBasicMaterial({ color: '#ff4a1f', transparent: true, opacity: 0.85 }), hot = new THREE.Group(); hot.name = 'kookzones'; hot.visible = false; g.add(hot);
    for (const [x, d, r] of [[2.67, 0.47, 0.085], [2.9, 0.47, 0.075], [2.67, 0.83, 0.075], [2.9, 0.83, 0.085], [2.785, 0.65, 0.06]]) {
      const flat = (geo, mat, y, to) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, Y + y, -d); to.add(m); };
      flat(new THREE.RingGeometry(r - 0.006, r, 32), line, 0.9335, g); flat(new THREE.CircleGeometry(r - 0.008, 32), heat, 0.9345, hot);
    }
  }
  b(M.metal, 0.42, 0.012, 0.55, 2.8, 0.921, 1.95); b(M.dark, 0.34, 0.014, 0.44, 2.82, 0.922, 1.95);
  cyl(M.metal, 0.018, 0.018, 0.32, 2.56, 0.92, 1.95); b(M.metal, 0.2, 0.025, 0.025, 2.65, 1.23, 1.95);
  b(M.black, 0.42, 0.36, 0.3, 2.76, 0.92, 2.85); b(M.metal, 0.1, 0.02, 0.2, 3.0, 0.95, 2.85); // koffiemachine
  cyl(M.metal, 0.13, 0.09, 0.14, 2.7, 0.92, 1.25); soft(M.ceramic, 0.16, 0.14, 0.32, 2.7, 1.1, 1.25); // mixer
  b(M.cream, 0.36, 0.85, 1.95, 2.65, 1.5, 2.27); for (const d of [1.95, 2.6]) b(M.greige, 0.01, 0.83, 0.01, 2.835, 1.51, d);
  b(M.metal, 0.48, 0.05, 0.8, 2.71, 1.6, 0.65); b(M.metal, 0.26, 0.65, 0.3, 2.62, 1.65, 0.65);
  b(M.dark, 0.62, 0.008, 0.26, 3.98, 0.012, 0.42); for (const x of [3.8, 3.98, 4.16]) { cyl(M.metal, 0.075, 0.06, 0.05, x, 0.02, 0.42); cyl(M.walnut, 0.055, 0.055, 0.004, x, 0.068, 0.42); } // voerbakjes
  b(M.sofaDark, 0.3, 0.22, 0.4, 3.3, 0, 0.45); b(M.sofaDark, 0.2, 0.2, 0.4, 3.23, 0.22, 0.45); // opstapje
  // Houten kastenwand met magnetron en oven langs de rechtermuur.
  tall('right', M.oakTall, 0.6, 2.15, 1.85, 5.39, 1.55);
  for (const d of [0.63, 1.24, 1.86, 2.47]) b(M.counter, 0.012, 0.9, 0.012, 5.086, 0.05, d);
  mounted('right', () => {
    for (const d of [1.24, 1.86]) b(M.counter, 0.012, 1.15, 0.012, 5.086, 1, d);
    b(M.metal, 0.02, 0.38, 0.58, 5.08, 1.45, 1.55); b(M.screen, 0.02, 0.26, 0.38, 5.07, 1.51, 1.62); b(M.metal, 0.02, 0.4, 0.58, 5.08, 1.0, 1.55); b(M.screen, 0.02, 0.28, 0.48, 5.07, 1.03, 1.55);
  });
  b(M.metal, 0.02, 0.2, 0.58, 5.08, 0.76, 1.55); b(M.screen, 0.02, 0.19, 0.48, 5.07, 0.77, 1.55);
  soft(M.metal, 0.4, 0.68, 0.36, 5.45, 0, 2.72, 0, 0.04); b(M.black, 0.41, 0.06, 0.37, 5.45, 0.67, 2.72); // afvalbak
  // Donkere kast naast de keuken: links (grotere d) twee open vakken en deuren, rechts drie open vakken. De spotjes staan in plan.js.
  b(M.blackOak, 0.4, 0.64, 1.2, 5.48, 0.02, 3.6); for (const d of [3.3, 3.9]) b(M.blackOak, 0.018, 0.62, 0.592, 5.272, 0.03, d);
  mounted('right', () => {
    b(M.blackOak, 0.02, 1.28, 1.2, 5.67, 0.66, 3.6); for (const d of [3.01, 3.6, 4.19]) b(M.blackOak, 0.4, 1.28, 0.025, 5.48, 0.66, d);
    b(M.blackOak, 0.4, 0.025, 1.2, 5.48, 1.915, 3.6);
    b(M.blackOak, 0.018, 0.63, 0.592, 5.272, 0.665, 3.9); b(M.blackOak, 0.38, 0.025, 0.57, 5.49, 1.27, 3.9); b(M.blackOak, 0.38, 0.022, 0.57, 5.49, 1.573, 3.9);
    b(M.blackOak, 0.38, 0.022, 0.57, 5.49, 1.253, 3.3); b(M.blackOak, 0.38, 0.022, 0.57, 5.49, 1.663, 3.3);
    // rechts: vaas, houten boompje, kaars, kerstbal en kookboeken
    place(goldBouquet(), 5.47, 0.665, 3.3);
    const tree = (mat, d, y) => { cyl(M.oak, 0.02, 0.02, 0.03, 5.42, y, d); for (let i = 0; i < 3; i++) cyl(mat, 0.012, 0.045 - i * 0.008, 0.08, 5.42, y + 0.03 + i * 0.065, d, 20); };
    if (XMAS) { tree(M.pine, 3.5, 1.275); tree(M.wine, 3.68, 1.295); place(new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), M.navy), 5.42, 1.31, 3.14); }
    cyl(M.gold, 0.008, 0.008, 0.26, 5.45, 1.275, 3.43, 10); cyl(M.gold, 0.02, 0.028, 0.03, 5.45, 1.275, 3.43); b(M.palePink, 0.008, 0.11, 0.15, 5.42, 1.275, 3.28);
    for (const [y, m, w] of [[1.685, M.linen, 0.26], [1.705, M.yellow, 0.25], [1.725, M.ceramic, 0.24]]) b(m, 0.19, 0.02, w, 5.46, y, 3.33);
    // links: gouden letters en een houten bakje
    const xmas = [[0, 0, 1, 1, 0, 1, 1, 0], [0, 0, 0, 1, 0, 1, 0.5, 0.4, 0.5, 0.4, 1, 1, 1, 1, 1, 0], [0, 0, 0.5, 1, 0.5, 1, 1, 0, 0.25, 0.4, 0.75, 0.4], [1, 1, 0, 0.85, 0, 0.85, 0.1, 0.5, 0.1, 0.5, 0.95, 0.45, 0.95, 0.45, 0.9, 0, 0.9, 0, 0, 0.05]]; // streepjes per letter: van u,v naar u,v
    if (XMAS) xmas.forEach((p, i) => { for (let k = 0; k < p.length; k += 4) { const u = (p[k + 2] - p[k]) * 0.075, v = (p[k + 3] - p[k + 1]) * 0.12, l = Math.hypot(u, v) + 0.018; b(M.gold, 0.025, l, 0.02, 5.38, 1.365 + ((p[k + 1] + p[k + 3]) / 2 - 0.5) * 0.12 - l / 2, 4.15 - i * 0.105 - (p[k] + p[k + 2]) / 2 * 0.075).rotation.x = Math.atan2(u, v); } });
    b(M.oak, 0.12, 0.035, 0.24, 5.45, 1.595, 3.98); cyl(M.gold, 0.018, 0.022, 0.08, 5.42, 1.595, 3.78);
  });

  // --- Wc: zwevend toilet aan de donkere achterwand, fonteintje links.
  b(M.black, 0.92, 1.15, 0.18, 0.47, 0, 2.13); b(M.ceramic, 0.24, 0.16, 0.012, 0.47, 0.88, 2.035);
  soft(M.ceramic, 0.37, 0.24, 0.52, 0.47, 0.2, 1.8, 0, 0.11); soft(M.white, 0.36, 0.4, 0.05, 0.47, 0.45, 2.0, 0, 0.02);
  soft(M.ceramic, 0.24, 0.13, 0.36, 0.14, 0.75, 1.22, 0, 0.05); cyl(M.metal, 0.012, 0.012, 0.12, 0.08, 0.87, 1.22); cyl(M.rug, 0.3, 0.3, 0.015, 0.52, 0.01, 1.35, 36);
  // Meterkast.
  b(M.metal, 0.12, 1.1, 0.55, 0.1, 0.6, 0.45); b(M.dark, 0.02, 0.3, 0.35, 0.17, 1.1, 0.45);

  // --- Hal: mat, garderobekast, schoenenkast met vaas en spiegel.
  b(M.mat, 1.1, 0.015, 0.85, 1.5, 0.008, 0.46);
  b(M.cream, 0.3, 1.22, 1.15, 2.21, 0, 0.62); for (const d of [0.43, 0.81]) b(M.greige, 0.01, 1.18, 0.01, 2.055, 0.02, d);
  b(M.greige, 0.2, 0.84, 1.9, 2.26, 0.02, 2.2); b(M.white, 0.23, 0.03, 1.94, 2.25, 0.86, 2.2);
  for (let i = 0; i < 4; i++) for (const y of [0.36, 0.76]) { const k = cyl(M.copper, 0.015, 0.015, 0.03, 2.145, y, 1.5 + i * 0.47, 12); k.rotation.z = Math.PI / 2; }
  for (let d = 1.3; d < 3.14; d += 0.06) b(M.cream, 0.008, 0.8, 0.02, 2.157, 0.04, d);
  cyl(M.greige, 0.05, 0.09, 0.26, 2.25, 0.89, 1.95); for (let i = 0; i < 9; i++) soft(i % 3 ? M.pink : M.green, 0.06, 0.1, 0.06, 2.25 + (rnd() - 0.5) * 0.15, 1.18 + rnd() * 0.2, 1.95 + (rnd() - 0.5) * 0.3, rnd() * 3);

  // --- Trapkast: witte planken met voorraad, trolley en kastje.
  for (const y of [0.45, 0.8, 1.15]) {
    b(M.white, 0.32, 0.025, 1.15, 0.18, y, 4.5);
    for (let d = 4.05; d < 5.0; d += 0.19) b([M.ceramic, M.pink, M.oak, M.black, M.navy, M.cognac][(rnd() * 6) | 0], 0.2, 0.1 + rnd() * 0.14, 0.15, 0.2, y + 0.025, d);
  }
  for (const y of [0.1, 0.4, 0.7]) b(M.metal, 0.4, 0.06, 0.3, 0.75, y, 4.05); soft(M.greige, 0.42, 0.8, 0.28, 0.7, 0, 4.93, 0, 0.1);

  // --- Eethoek: ronde tafel, drie cognac kuipstoelen en twee witte kinderstoelen.
  const tx = 3.95, td = 5.1;
  cyl(M.table, 0.66, 0.64, 0.045, tx, 0.72, td, 56);
  for (const r of [0.6, 0.6 + Math.PI / 2]) sub(tx, td, r, () => { for (const k of [-1, 1]) { const l = b(M.black, 0.07, 0.92, 0.07, 0, -0.1, 0); l.rotation.z = k * 0.62; l.position.y = 0.37; } });
  const around = (deg, r, fn) => { const q = deg * Math.PI / 180; sub(tx + Math.cos(q) * r, td + Math.sin(q) * r, q - Math.PI / 2, fn); };
  // Lokaal: d+ wijst van de tafel af.
  const bucket = () => {
    soft(M.saddle, 0.5, 0.1, 0.48, 0, 0.42, 0, 0, 0.05); soft(M.saddle, 0.5, 0.42, 0.08, 0, 0.46, 0.22, 0, 0.04);
    for (const k of [-1, 1]) { soft(M.saddle, 0.07, 0.24, 0.42, k * 0.24, 0.46, 0.04, 0, 0.03); for (const j of [-1, 1]) { const l = cyl(M.black, 0.012, 0.018, 0.44, k * 0.2, 0, j * 0.17, 8); l.rotation.z = k * 0.12; l.rotation.x = j * 0.12; } }
  };
  const kid = () => g.add(trippTrapp(M));
  around(285, 0.95, bucket); around(20, 0.95, bucket); around(70, 0.95, bucket); around(150, 0.95, kid); around(215, 0.95, kid);
  place(tableBouquet(), 4.12, 0.765, 5.16, -0.5);
  cyl(M.saddle, 0.045, 0.05, 0.01, 3.86, 0.765, 5.3); cyl(M.saddle, 0.007, 0.007, 0.2, 3.86, 0.77, 5.3, 10); cyl(M.saddle, 0.035, 0.065, 0.05, 3.86, 0.96, 5.3); // tafellampje
  b(M.linen, 0.2, 0.03, 0.27, 3.72, 0.765, 5.0, 0.4); b(M.palePink, 0.17, 0.02, 0.23, 3.72, 0.795, 5.0, 0.25); // tijdschriften
  // Muur met zeshoekjes: neutrale kleuren in plaats van de familiefoto's.
  mounted('right', () => {
    const c = [M.oak, M.linen, M.terra, M.sofaDark, M.greige, M.walnut];
    for (let r = -3; r <= 3; r++) for (let q = -2; q <= 2; q++) {
      if (Math.abs(r) + Math.abs(q) > 4) continue;
      const h = cyl(c[(rnd() * 6) | 0], 0.085, 0.085, 0.02, 5.685, 1.5 + r * 0.14, 5.2 + q * 0.16 + (r & 1) * 0.08, 6); h.rotation.set(0, 0, Math.PI / 2);
    }
  });

  // --- Haard met zwevend tv-meubel langs de rechtermuur.
  b(M.white, 0.42, 0.34, 3.3, 5.48, 0.14, 7.95); b(M.shelfOak ??= new THREE.MeshStandardMaterial({ color: '#c39c70', roughness: 0.55 }), 0.46, 0.04, 3.34, 5.47, 0.48, 7.95);
  for (const d of [7.35, 8.45]) b(M.greige, 0.01, 0.3, 0.01, 5.268, 0.16, d);
  for (const [thing, x, d] of [[hearth(M), 5.47, 6.88], [driedBouquet(), 5.43, 7.46], [mantelThings(M), 5.36, 7.36]]) { thing.position.set(x, Y + 0.52, -d); thing.rotation.y = -Math.PI / 2; g.add(thing); }
  b(M.black, 0.02, 0.44, 0.84, 5.685, 0.52, 6.88); // zwarte achterwand van de haard
  mounted('right', () => { b(M.plaster, 0.42, 1.65, 0.84, 5.49, 0.95, 6.88); b(M.screen, 0.05, 0.94, 1.66, 5.66, 0.78, 8.55); b(M.black, 0.02, 0.96, 1.68, 5.69, 0.77, 8.55); });
  for (let i = 0; i < 68; i++) rnd(); // hier stonden eerder houtjes en takjes: zo blijft de rest van het huis precies gelijk

  // --- Blauwe muur: vitrinekast, plant, krabton, piano, speelgoedkast en schilderijen.
  // Vitrinekast: zwart staal met glas, brede deur links en smalle deur rechts (gezien vanuit de kamer). De spotjes staan in plan.js.
  for (const x of [0.325, 0.6, 1.115]) for (const d of x === 0.6 ? [5.595] : [5.245, 5.595]) b(M.black, 0.022, 1.25, 0.022, x, 0, d);
  b(M.black, 0.82, 0.03, 0.39, 0.72, 1.22, 5.42); b(M.black, 0.82, 0.025, 0.39, 0.72, 0.1, 5.42); b(M.glass, 0.77, 1.08, 0.004, 0.72, 0.13, 5.6); for (const x of [0.325, 1.115]) b(M.glass, 0.004, 1.08, 0.33, x, 0.13, 5.42);
  b(M.black, 0.5, 1.09, 0.008, 0.86, 0.125, 5.24); for (const y of [0.45, 0.8]) b(M.glass, 0.77, 0.01, 0.33, 0.72, y, 5.42); soft(M.black, 0.025, 0.12, 0.025, 0.63, 0.78, 5.612, 0, 0.008);
  const bottle = (mat, x, d, h, r, top = M.black) => { cyl(mat, r, r, h * 0.62, x, 0.812, d, 16); cyl(mat, r * 0.36, r, h * 0.13, x, 0.812 + h * 0.62, d, 16); cyl(mat, r * 0.34, r * 0.36, h * 0.17, x, 0.812 + h * 0.75, d, 12); cyl(top, r * 0.42, r * 0.42, h * 0.08, x, 0.812 + h * 0.92, d, 12); cyl(M.linen, r * 1.02, r * 1.02, h * 0.24, x, 0.812 + h * 0.2, d, 16); };
  for (const [m, x, d, h, r, t] of [[M.amber, 1.03, 5.36, 0.3, 0.036], [M.amber, 0.94, 5.32, 0.32, 0.034, M.oak], [M.bottleGreen, 0.85, 5.35, 0.34, 0.036], [M.amber, 0.76, 5.32, 0.31, 0.034], [M.amber, 0.7, 5.42, 0.26, 0.032, M.ceramic], [M.bottleGreen, 0.98, 5.49, 0.22, 0.034], [M.amber, 0.86, 5.5, 0.2, 0.045], [M.amber, 0.44, 5.42, 0.25, 0.03]]) bottle(m, x, d, h, r, t);
  // Bouwstenen: kasteeltje, kraampje, hamburger en auto's; onderin wat speelgoed en boeken.
  b(M.lilac, 0.1, 0.14, 0.05, 1.02, 0.46, 5.4); b(M.palePink, 0.06, 0.05, 0.05, 1.02, 0.6, 5.4); b(M.beige, 0.16, 0.015, 0.1, 0.86, 0.46, 5.46); b(M.teal, 0.13, 0.08, 0.03, 0.86, 0.475, 5.43); b(M.red, 0.15, 0.025, 0.07, 0.86, 0.555, 5.44);
  cyl(M.sofa, 0.045, 0.045, 0.02, 0.71, 0.46, 5.5); cyl(M.orange, 0.03, 0.05, 0.035, 0.71, 0.48, 5.5); b(M.ceramic, 0.07, 0.05, 0.13, 0.46, 0.475, 5.46); b(M.teal, 0.072, 0.02, 0.132, 0.46, 0.49, 5.46); b(M.red, 0.07, 0.05, 0.12, 0.72, 0.465, 5.32);
  b(M.red, 0.12, 0.05, 0.08, 0.98, 0.125, 5.45); b(M.green, 0.1, 0.03, 0.12, 0.84, 0.125, 5.4); b(M.pink, 0.08, 0.06, 0.07, 0.7, 0.125, 5.46); b(M.linen, 0.16, 0.22, 0.03, 0.46, 0.125, 5.36);
  if (XMAS) { // erop: kerstballen in ringen en witte huisjes
    for (const [x, y, m] of [[0.79, 1.32, M.gold], [0.68, 1.32, M.black], [0.735, 1.42, M.gold], [0.84, 1.42, M.black], [0.63, 1.42, M.gold], [0.735, 1.52, M.gold]]) { place(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.003, 6, 28), M.black), x, y, 5.4); place(new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), m), x, y, 5.4); }
    for (const [x, h] of [[1.06, 0.1], [0.99, 0.14]]) { b(M.ceramic, 0.055, h, 0.05, x, 1.25, 5.42); cyl(M.linen, 0, 0.042, 0.04, x, 1.25 + h, 5.42, 4).rotation.y = Math.PI / 4; }
  }
  mounted('closet', () => { soft(M.white, 0.9, 0.3, 0.22, 0.62, 2.1, 5.32, 0, 0.05); b(M.dark, 0.78, 0.03, 0.02, 0.62, 2.12, 5.435); });
  cyl(M.beige, 0.17, 0.13, 0.34, 0.4, 0, 5.98);
  for (let i = 0; i < 12; i++) { // gatenplant
    const q = i * 2.4, r = 0.15 + rnd() * 0.22, l = new THREE.Mesh(holeLeaf, M.leafDark ??= Object.assign(M.green.clone(), { side: THREE.DoubleSide }));
    l.position.set(0.42 + Math.cos(q) * r, 0.6 + rnd() * 0.75, -6.0 + Math.sin(q) * r); l.rotation.set(-1 + rnd() * 0.6, q, 0); l.castShadow = true; g.add(l);
  }
  cyl(M.rug, 0.17, 0.17, 0.62, 0.75, 0, 6.12); const hole = cyl(M.black, 0.08, 0.08, 0.02, 0.92, 0.42, 6.12); hole.rotation.z = Math.PI / 2;
  b(M.gloss, 0.36, 1.2, 1.48, 0.2, 0.02, 7.15); b(M.gloss, 0.3, 0.12, 1.48, 0.5, 0.62, 7.15); b(M.ceramic, 0.14, 0.015, 1.24, 0.55, 0.742, 7.15);
  for (let i = 0; i < 24; i++) if (![2, 6].includes(i % 7)) b(M.gloss, 0.085, 0.014, 0.022, 0.52, 0.755, 6.57 + i * 0.05);
  for (const d of [6.47, 7.83]) b(M.gloss, 0.08, 0.62, 0.08, 0.58, 0, d); b(M.gloss, 0.42, 0.04, 1.52, 0.21, 1.2, 7.15);
  soft(M.gloss, 0.34, 0.09, 0.62, 0.98, 0.42, 7.15, 0, 0.03); for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.gloss, 0.04, 0.42, 0.04, 0.98 + i * 0.12, 0, 7.15 + j * 0.26);
  place(pianoBouquet(), 0.2, 1.24, 6.62); cyl(M.black, 0.06, 0.06, 0.16, 0.2, 1.24, 7.72);
  for (const [x, d] of [[0.2, 8.05], [0.22, 10.2]]) { cyl(M.black, 0.1, 0.1, 0.015, x, 0, d); cyl(M.black, 0.012, 0.012, 0.72, x, 0.01, d, 10); cyl(M.black, 0.055, 0.055, 0.15, x, 0.72, d); } // speakers
  for (const [x, d, r] of [[0.5, 8.05, 0.13], [0.62, 8.3, 0.11]]) { cyl(M.jute, r, r * 0.85, 0.14, x, 0, d); cyl(M.ceramic, r * 1.03, r, 0.12, x, 0.14, d); }
  b(M.white, 0.42, 0.42, 1.75, 0.22, 0.02, 9.1); b(M.oak, 0.44, 0.03, 1.78, 0.22, 0.44, 9.1);
  for (const [d, m] of [[8.5, M.ceramic], [8.8, M.pink], [9.15, M.navy], [9.6, M.green]]) b(m, 0.22, 0.12, 0.24, 0.2, 0.47, d);
  mounted('left', () => {
    const art = (d, y, w, h, colors) => { b(M.black, 0.03, h, w, 0.02, y, d); colors.forEach((c, i) => b(c, 0.012, h / colors.length, w, 0.04, y + (h * i) / colors.length, d)); };
    art(7.15, 1.55, 0.95, 0.62, [M.green, M.hedge, M.leaf]); art(8.75, 1.15, 0.52, 0.78, [M.linen, M.cognac, M.terra]); art(9.45, 1.15, 0.52, 0.78, [M.linen, M.greige, M.walnut]);
  });

  // --- Cognac hoekbank met kussens, plaid en slapende poes.
  const sx = 1.95;
  for (const [x, d] of [[1.6, 7.35], [2.35, 7.35], [1.6, 10.0], [3.05, 10.0], [3.05, 9.25]]) b(M.black, 0.05, 0.14, 0.05, x, 0, d);
  soft(M.cognac, 0.98, 0.24, 2.8, sx, 0.13, 8.7, 0, 0.07); soft(M.cognac, 1.75, 0.24, 0.98, 2.33, 0.13, 9.62, 0, 0.07);
  for (const d of [7.93, 8.72]) soft(M.cognac, 0.74, 0.16, 0.78, 2.08, 0.34, d, 0, 0.06); soft(M.cognac, 1.52, 0.16, 0.92, 2.45, 0.34, 9.6, 0, 0.06);
  soft(M.cognac, 0.22, 0.52, 2.8, 1.57, 0.3, 8.7, 0, 0.08); soft(M.cognac, 0.98, 0.4, 0.2, sx, 0.25, 7.4, 0, 0.07);
  for (const d of [7.95, 8.75, 9.55]) { const c = soft(M.cognac, 0.2, 0.4, 0.74, 1.78, 0.48, d, 0, 0.09); c.rotation.z = 0.18; }
  soft(M.linen, 0.16, 0.42, 0.44, 1.98, 0.5, 9.15, 0.3, 0.07); soft(M.navy, 0.42, 0.14, 0.5, 2.3, 0.5, 9.72, 0.4, 0.06); soft(M.greige, 0.42, 0.14, 0.46, 2.1, 0.5, 9.3, -0.4, 0.06);
  for (const [m, x, d, r, lean] of [[M.navy, 2.06, 7.92, 0.35, 0.3], [M.linen, 1.95, 7.66, -0.2, 0.25], [M.greige, 1.97, 8.3, 0.1, 0.25]]) soft(m, 0.15, 0.42, 0.44, x, 0.49, d, r, 0.07).rotation.z = lean;
  soft(M.greige, 0.3, 0.03, 0.7, 1.57, 0.82, 7.95, 0, 0.012); soft(M.greige, 0.03, 0.4, 0.7, 1.44, 0.43, 7.95, 0, 0.012);
  sub(2.95, 9.6, 0.5, () => {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), M.catGrey); body.scale.set(1.35, 0.62, 0.9); body.position.y = 0.58; body.castShadow = true; g.add(body);
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), M.cognac); spot.scale.set(1, 0.6, 0.8); spot.position.set(-0.05, 0.63, 0.02); g.add(spot);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), M.ceramic); head.position.set(0.19, 0.58, 0.06); g.add(head);
    for (const k of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), M.catGrey); ear.position.set(0.19, 0.66, 0.06 + k * 0.04); g.add(ear); }
  });
  b(M.black, 0.36, 0.02, 0.36, 1.95, 0.5, 6.98); for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.black, 0.015, 0.5, 0.015, 1.95 + i * 0.17, 0, 6.98 + j * 0.17); cyl(M.greige, 0.065, 0.05, 0.1, 1.98, 0.52, 7.02);
  for (let i = 0; i < 14; i++) { const l = new THREE.Mesh(smallLeaf, M.green), q = i * 2.4, r = 0.04 + rnd() * 0.07; l.scale.set(0.6, 0.18, 1.2); l.position.set(1.98 + Math.cos(q) * r, 0.7 + rnd() * 0.16, -7.02 + Math.sin(q) * r); l.rotation.set(0.5, q, 0); l.castShadow = true; g.add(l); }

  // --- Ovale salontafel met ribbels.
  const oval = (mat, w, l, h, x, y, d) => {
    const s = new THREE.Shape(), r = w / 2, k = l / 2 - r; s.absarc(0, k, r, 0, Math.PI); s.absarc(0, -k, r, Math.PI, Math.PI * 2); s.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 24 }), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, Y + y, -d); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  oval(M.oakTall, 0.58, 1.15, 0.26, 3.45, 0.13, 8.1); oval(M.top, 0.62, 1.2, 0.03, 3.45, 0.39, 8.1);
  for (const k of [-1, 1]) for (let d = 7.84; d < 8.38; d += 0.035) b(M.top, 0.008, 0.25, 0.014, 3.45 + k * 0.292, 0.135, d);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.black, 0.025, 0.13, 0.025, 3.45 + i * 0.2, 0, 8.1 + j * 0.35);
  cyl(M.oak, 0.13, 0.13, 0.02, 3.45, 0.42, 7.85); for (const [x, h] of [[3.41, 0.2], [3.5, 0.15]]) cyl(M.ceramic, 0.004, 0.045, h, x, 0.44, 7.85);
  for (let i = 0; i < 18; i++) soft(M.green, 0.07, 0.07, 0.07, 3.45 + (rnd() - 0.5) * 0.3, 0.43 + rnd() * 0.14, 8.4 + (rnd() - 0.5) * 0.3, rnd() * 3, 0.02);

  // --- Raamkant: speelgoedbak, olijfboompje, gordijnen en kerstboom.
  b(M.white, 1.5, 0.05, 0.42, 3.5, 0.5, 10.28); b(M.white, 1.5, 0.05, 0.42, 3.5, 0, 10.28); for (const x of [2.77, 3.26, 3.74, 4.23]) b(M.white, 0.03, 0.5, 0.42, x, 0.02, 10.28);
  for (const x of [3.01, 3.5, 3.98]) { b(M.ceramic, 0.42, 0.24, 0.36, x, 0.06, 10.26); b(M.ceramic, 0.42, 0.12, 0.36, x, 0.35, 10.26); }
  b(M.walnut, 0.4, 0.4, 0.4, 1.15, 0, 10.2); cyl(M.black, 0.15, 0.13, 0.26, 1.15, 0.4, 10.2); cyl(M.bark, 0.015, 0.02, 0.4, 1.15, 0.64, 10.2, 8);
  for (let i = 0; i < 34; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), M.green), q = rnd() * 6.28, r = rnd() * 0.24; l.scale.set(0.35, 0.18, 1.2); l.position.set(1.15 + Math.cos(q) * r, 1.0 + rnd() * 0.3, -10.2 + Math.sin(q) * r); l.rotation.set(rnd() - 0.5, q, 0); l.castShadow = true; g.add(l); }
  mounted('back', () => { for (const x0 of [0.08, 5.25]) for (let i = 0; i < 6; i++) cyl(M.curtain, 0.045, 0.045, 2.45, x0 + i * 0.07, 0.03, 10.42 + (i % 2) * 0.03, 10); });
  if (XMAS) festive('light.kerstboom', () => {
    cyl(M.bark, 0.05, 0.06, 0.3, 4.85, 0, 9.75, 10);
    for (let i = 0; i < 7; i++) {
      const r = 0.78 * (1 - i / 7.6), geo = new THREE.ConeGeometry(r, 0.52, 30, 2, true), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const f = k % 2 ? 1.08 : 0.72 + rnd() * 0.12; p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); }
      geo.computeVertexNormals(); const c = new THREE.Mesh(geo, M.pineLeaf ??= Object.assign(M.pine.clone(), { side: THREE.DoubleSide, flatShading: true }));
      c.position.set(4.85, 0.45 + i * 0.24, -9.75); c.rotation.y = i; c.castShadow = true; g.add(c);
    }
    for (let i = 0; i < 26; i++) { const t = i / 26, q = i * 2.4, r = 0.72 * (1 - t) + 0.04, o = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), i % 3 ? M.copper : M.pink); o.position.set(4.85 + Math.cos(q) * r, 0.38 + t * 1.55, -9.75 + Math.sin(q) * r); g.add(o); }
    cyl(M.copper, 0.004, 0.035, 0.28, 4.85, 2.05, 9.75, 12);
  }); else plant(4.95, 9.9, 1.1);

  // ------------------------------------------------ 1e verdieping (naar foto's)
  at(1);
  // --- Slaapkamer: boxspring met okergeel dekbed, hoofdeinde tegen het behang.
  sub(4.6, 6.95, -Math.PI / 2, () => {
    b(M.taupe, 1.8, 0.3, 2.05, 0, 0.06, 0); soft(M.linen, 1.78, 0.24, 2.0, 0, 0.36, 0, 0, 0.08);
    soft(M.ochre, 1.96, 0.16, 1.55, 0, 0.49, -0.27, 0, 0.07); for (const k of [-1, 1]) soft(M.ochre, 0.1, 0.4, 1.5, k * 0.95, 0.2, -0.28, 0, 0.05);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) soft(M.taupe, 0.236, 0.27, 0.11, (i - 3.5) * 0.235, 0.08 + j * 0.265, 1.05, 0, 0.035);
    for (const k of [-1, 1]) { const c = soft(M.ochre, 0.7, 0.17, 0.45, k * 0.45, 0.6, 0.76, k * 0.08, 0.07); c.rotation.x = 0.3; }
  });
  for (const d of [5.68, 8.18]) {
    soft(M.white, 0.42, 0.5, 0.46, 5.44, 0.1, d, 0, 0.06); b(M.white, 0.46, 0.03, 0.5, 5.44, 0.6, d);
    for (const y of [0.18, 0.33, 0.48]) b(M.dark, 0.015, 0.015, 0.12, 5.222, y, d);
    cyl(M.metal, 0.02, 0.05, 0.2, 5.48, 0.63, d); cyl(M.linen, 0.12, 0.13, 0.17, 5.48, 0.8, d);
  }
  b(M.greyOak, 0.38, 0.05, 1.45, 3.22, 0.42, 6.95);
  for (const i of [-1, 1]) for (const j of [-1, 1]) { const l = b(M.greyOak, 0.05, 0.43, 0.05, 3.22 + i * 0.12, 0, 6.95 + j * 0.56); l.rotation.x = -j * 0.18; }
  // Schuifdeurkast met spiegels en daarboven de airco.
  tall('l1', M.greyOak, 0.62, 2.0, 2.0, 0.32, 6.35);
  for (const d of [5.86, 6.84]) { b(M.mirror, 0.012, 0.23, 0.95, 0.638, 0.72, d); mounted('l1', () => b(M.mirror, 0.012, 0.58, 0.95, 0.638, 0.96, d)); }
  mounted('l1', () => { soft(M.white, 0.22, 0.28, 0.85, 0.13, 2.14, 6.45, 0, 0.05); b(M.dark, 0.02, 0.025, 0.72, 0.245, 2.17, 6.45); });
  soft(M.white, 0.42, 0.42, 0.42, 0.78, 0, 7.62, 0, 0.02); const dial = cyl(M.metal, 0.05, 0.05, 0.03, 0.995, 0.2, 7.62); dial.rotation.z = Math.PI / 2; // kluis
  const ironing = soft(M.lilac, 0.07, 1.25, 0.36, 0.2, 0.02, 7.6, 0, 0.03); ironing.rotation.z = -0.1;
  // Open witte kast in de hoek, met de HP-printer. De open kant wijst de kamer in, de printer steekt iets uit.
  for (const x of [0.05, 0.75]) b(M.white, 0.03, 0.95, 0.32, x, 0, 8.32); b(M.white, 0.7, 0.95, 0.015, 0.4, 0, 8.475);
  for (const y of [0.05, 0.28, 0.5]) b(M.white, 0.67, 0.025, 0.31, 0.4, y, 8.32); b(M.white, 0.73, 0.03, 0.33, 0.4, 0.95, 8.32);
  soft(M.ceramic, 0.46, 0.13, 0.34, 0.42, 0.575, 8.26, 0, 0.03); b(M.catGrey, 0.42, 0.006, 0.3, 0.42, 0.705, 8.26); soft(M.white, 0.42, 0.045, 0.3, 0.42, 0.528, 8.17, 0, 0.02);
  const glow = new THREE.MeshBasicMaterial({ color: '#3b6cff' }); b(glow, 0.26, 0.006, 0.08, 0.38, 0.574, 8.06); b(M.dark, 0.1, 0.007, 0.05, 0.57, 0.574, 8.05); // blauw lampje en knoppen
  b(M.linen, 0.3, 0.03, 0.22, 0.22, 0.98, 8.32); cyl(M.linen, 0.075, 0.06, 0.2, 0.47, 0.98, 8.34); cyl(M.copper, 0.05, 0.04, 0.06, 0.64, 0.98, 8.3); // papieren, glazen lamp en orchidee
  const stem = cyl(M.sage, 0.006, 0.006, 0.22, 0.65, 1.03, 8.3, 6); stem.rotation.z = -0.25; for (let i = 0; i < 4; i++) soft(M.rose, 0.05, 0.045, 0.03, 0.66 + i * 0.032, 1.2 + (i % 2) * 0.045, 8.3, i, 0.014); b(M.brownTop, 0.15, 0.02, 0.09, 0.4, 0.31, 8.25);
  const flowers = (x, y, d, n, spread, high, mats) => { for (let i = 0; i < n; i++) soft(mats[i % mats.length], 0.06, 0.06, 0.06, x + (rnd() - 0.5) * spread, y + rnd() * high, d + (rnd() - 0.5) * spread, rnd() * 3, 0.025); };
  cyl(M.ceramic, 0.1, 0.13, 0.3, 1.25, 0, 7.95); flowers(1.25, 0.34, 7.95, 26, 0.34, 0.45, [M.rose, M.lilac, M.sage]);
  cyl(M.metal, 0.015, 0.015, 0.95, 1.8, 0, 8.05); b(M.metal, 0.4, 0.03, 0.05, 1.8, 0.93, 8.05); b(M.metal, 0.4, 0.03, 0.3, 1.8, 0, 8.05); soft(M.black, 0.38, 0.5, 0.1, 1.8, 0.45, 8.05, 0, 0.04); soft(M.rose, 0.42, 0.3, 0.14, 1.83, 0.2, 7.9, 0, 0.04); // dressboy met tas
  cyl(M.black, 0.24, 0.24, 0.025, 2.5, 0.48, 8.0); for (const k of [0, 2.1, 4.2]) { const l = cyl(M.black, 0.012, 0.012, 0.52, 2.5 + Math.cos(k) * 0.1, -0.02, 8.0 + Math.sin(k) * 0.1, 8); l.rotation.z = -Math.cos(k) * 0.35; l.rotation.x = -Math.sin(k) * 0.35; }
  cyl(M.copper, 0.03, 0.045, 0.14, 2.56, 0.505, 8.05); flowers(2.56, 0.66, 8.05, 14, 0.2, 0.25, [M.ochre, M.brownTop]);
  radiator(1.0, 1.25, 8.42); radiator(1.0, 4.45, 8.42);
  mounted('art1', () => { b(M.navy, 0.85, 0.2, 0.03, 3.0, 1.75, 5.32); b(M.linen, 0.85, 0.12, 0.03, 3.0, 1.63, 5.32); b(M.sage, 0.85, 0.2, 0.03, 3.0, 1.43, 5.32); });

  // --- Inloopkast: witte kasten in een U, met kleding, schoenen en lades.
  const cloth = [M.navy, M.pink, M.linen, M.black, M.orange, M.catGrey, M.sage, M.white, M.lilac];
  const closet = (x, d, rot, w) => sub(x, d, rot, () => { // open kant wijst naar lokaal d-
    b(M.white, w, 0.42, 0.48, 0, 0.04, 0); b(M.white, w, 1.2, 0.03, 0, 0.04, 0.225);
    for (const y of [0.09, 0.27]) for (let i = 0; i < 2; i++) { b(M.cream, w / 2 - 0.05, 0.15, 0.012, (i - 0.5) * w / 2, y, -0.245); b(M.metal, 0.14, 0.02, 0.025, (i - 0.5) * w / 2, y + 0.07, -0.26); }
    for (const k of [-1, 0, 1]) b(M.white, 0.035, 1.22, 0.48, k * (w / 2 - 0.018), 0.04, 0);
    b(M.metal, w, 0.022, 0.022, 0, 1.19, 0);
    for (let k = -w / 2 + 0.08; k < w / 2 - 0.05; k += 0.065) if (Math.abs(k) > 0.05) { const h = 0.42 + rnd() * 0.24; soft(cloth[(rnd() * 9) | 0], 0.045, h, 0.36, k, 1.17 - h, 0, 0, 0.02); }
  });
  closet(4.22, 3.47, Math.PI, 1.9); closet(2.98, 4.5, Math.PI / 2, 1.3); closet(5.45, 4.5, -Math.PI / 2, 1.3);
  for (const [x, k] of [[3.0, 1], [5.44, -1]]) {
    b(M.white, 0.48, 1.22, 0.03, x, 0.04, 3.24); b(M.white, 0.03, 1.22, 0.58, x - k * 0.24, 0.04, 3.52);
    for (let y = 0.05; y < 1.3; y += 0.24) { cyl(M.white, 0.27, 0.27, 0.025, x, y, 3.5); for (const s of [-0.07, 0.07]) soft(cloth[(rnd() * 9) | 0], 0.09, 0.07, 0.24, x + s, y + 0.025, 3.55, k * 0.7, 0.03); }
  }
  b(M.white, 0.4, 0.03, 0.28, 4.35, 0.46, 4.2); b(M.white, 0.4, 0.03, 0.2, 4.35, 0.23, 4.4); for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.white, 0.035, 0.46, 0.035, 4.35 + i * 0.17, 0, 4.24 + j * 0.13);

  // Weegschaal: zwart glas met een metalen knop in het midden, voor de rechterkast naast de muur.
  const scales = soft(M.black, 0.32, 0.025, 0.32, 4.98, 0.005, 4.78, 0.14, 0.012); scales.name = 'weegschaal'; cyl(M.metal, 0.03, 0.03, 0.004, 4.98, 0.03, 4.78); b(M.catGrey, 0.07, 0.002, 0.035, 4.96, 0.03, 4.89, 0.14);

  // --- Kinderkamer: roze spijlenbed, witte kasten, boekenrek en regenboogkleed.
  sub(5.24, 0.96, Math.PI, () => {
    b(M.rose, 0.8, 0.05, 1.62, 0, 0.26, 0); soft(M.linen, 0.76, 0.12, 1.56, 0, 0.3, 0, 0, 0.05); soft(M.candy, 0.8, 0.1, 1.05, 0, 0.39, -0.24, 0, 0.05); soft(M.rose, 0.5, 0.12, 0.32, 0, 0.42, 0.56, 0, 0.05);
    for (const [d, h] of [[0.82, 0.92], [-0.82, 0.72]]) {
      for (const k of [-1, 1]) cyl(M.rose, 0.016, 0.016, h, k * 0.4, 0, d, 10); b(M.rose, 0.8, 0.03, 0.03, 0, h - 0.02, d);
      for (let k = -0.32; k < 0.36; k += 0.08) cyl(M.rose, 0.007, 0.007, h - 0.28, k, 0.28, d, 6);
    }
    for (const k of [-1, 1]) for (const [d, s] of [[0.62, 1], [-0.62, -1]]) for (let i = 0; i < 4; i++) { const l = cyl(M.rose, 0.007, 0.007, 0.3 - i * 0.03, k * 0.4, 0.28, d + s * 0.12 - s * i * 0.08, 6); l.rotation.x = s * i * 0.25; }
  });
  const legsOak = (x, d, w, l) => { for (const i of [-1, 1]) for (const j of [-1, 1]) cyl(M.oak, 0.022, 0.014, 0.16, x + i * w, 0, d + j * l, 10); };
  legsOak(3.0, 1.22, 0.2, 0.58); b(M.white, 0.5, 1.6, 1.3, 3.0, 0.16, 1.22);
  for (const d of [1.0, 1.44]) b(M.greige, 0.01, 1.56, 0.01, 3.252, 0.18, d); for (const d of [0.93, 1.07, 1.52]) b(M.brownTop, 0.02, 0.1, 0.04, 3.262, 0.86, d);
  legsOak(4.75, 2.88, 0.44, 0.17); b(M.white, 1.0, 0.68, 0.45, 4.75, 0.16, 2.88);
  for (const y of [0.38, 0.6]) b(M.greige, 0.98, 0.012, 0.01, 4.75, y, 2.65); for (const y of [0.24, 0.45, 0.68]) for (const k of [-1, 1]) b(M.brownTop, 0.04, 0.09, 0.02, 4.75 + k * 0.3, y, 2.645);
  soft(M.black, 0.3, 0.06, 0.22, 4.7, 0.84, 2.88, 0.3, 0.02); cyl(M.glass, 0.08, 0.08, 0.2, 4.4, 0.84, 2.95);
  cyl(M.linen, 0.19, 0.16, 0.3, 3.95, 0, 2.86); cyl(M.rose, 0.17, 0.165, 0.08, 3.95, 0, 2.86); soft(M.ochre, 0.3, 0.18, 0.18, 3.95, 0.27, 2.86, 0.3, 0.08); soft(M.ochre, 0.15, 0.15, 0.15, 3.78, 0.35, 2.82, 0, 0.07); // mand met knuffels
  cyl(M.white, 0.2, 0.2, 0.55, 3.0, 0, 0.28); soft(M.rose, 0.42, 0.17, 0.42, 3.0, 0.56, 0.28, 0.4, 0.08); cyl(M.white, 0.1, 0.1, 0.55, 2.9, 0, 2.02);
  b(M.white, 0.72, 0.34, 0.36, 4.15, 0, 0.36); for (const k of [-1, 1]) b(M.white, 0.03, 0.62, 0.36, 4.15 + k * 0.35, 0, 0.36);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const m = b([M.teal, M.orange, M.sage, M.pink, M.ochre, M.navy][(r * 3 + k * 2) % 6], 0.2, 0.24, 0.02, 3.93 + k * 0.22, 0.34 + (2 - r) * 0.07, 0.48 - r * 0.1); m.rotation.x = -0.2; }
  radiator(1.2, 4.17, 0.08); b(M.black, 1.36, 0.03, 0.22, 4.17, 0.58, 0.02);
  const arc = (mat, r0, r1, x, d, y) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40, 1, 0, Math.PI), mat); m.rotation.x = -Math.PI / 2; m.scale.y = 1.25; m.position.set(x, Y + y, -d); m.receiveShadow = true; g.add(m); };
  const mat = cyl(M.linen, 0.66, 0.66, 0.012, 4.15, 0.006, 1.65, 48), mat2 = cyl(M.palePink, 0.58, 0.58, 0.014, 4.15, 0.007, 1.65, 48); mat.scale.z = mat2.scale.z = 1.15;
  for (const [m, r] of [[M.ochre, 0.44], [M.linen, 0.33], [M.sage, 0.24], [M.pink, 0.13]]) arc(m, r - 0.07, r, 4.15, 1.85, 0.024);
  for (const [m, r] of [[M.pink, 0.2], [M.ochre, 0.15], [M.sage, 0.1]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 10, 24, Math.PI), m); t.position.set(3.45, Y + 0.02, -0.3); t.rotation.y = 0.5; t.castShadow = true; g.add(t); }
  if (XMAS) festive('light.kerstboom_slaapkamer2', () => {
    cyl(M.oak, 0.1, 0.08, 0.16, 5.38, 0, 2.15);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.27 - i * 0.055, 0.3, 14), M.pine); c.position.set(5.38, Y + 0.3 + i * 0.16, -2.15); c.castShadow = true; g.add(c); }
    for (let i = 0; i < 46; i++) { const t = i / 46, a = i * 0.55, r = 0.27 * (1 - t) + 0.02; const o = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), M.rose); o.position.set(5.38 + Math.cos(a) * r, Y + 0.2 + t * 0.7, -2.15 + Math.sin(a) * r); g.add(o); }
  });

  // --- Badkamer: zwevend toilet, tussenmuur, inloopdouche, wastafel met ovale spiegel.
  tall('l1', M.darkTile, 0.16, 2.5, 0.92, 0.08, 0.47);
  b(M.ceramic, 0.012, 0.16, 0.24, 0.17, 0.78, 0.47); soft(M.ceramic, 0.52, 0.24, 0.37, 0.43, 0.2, 0.47, 0, 0.11); soft(M.white, 0.4, 0.04, 0.35, 0.47, 0.44, 0.47, 0, 0.02);
  b(M.bigTile, 0.98, 1.25, 0.1, 0.49, 0, 0.99);
  mounted('l1', () => { cyl(M.metal, 0.012, 0.012, 0.75, 0.07, 1.25, 1.62); const h = cyl(M.metal, 0.06, 0.05, 0.03, 0.17, 1.8, 1.62); h.rotation.z = -0.5; b(M.metal, 0.1, 0.02, 0.02, 0.12, 1.8, 1.62); });
  b(M.metal, 0.06, 0.05, 0.3, 0.05, 1.05, 1.62); cyl(M.metal, 0.006, 0.006, 0.6, 0.09, 0.5, 1.7, 6); b(M.metal, 0.13, 0.006, 0.13, 0.75, 0.008, 1.95);
  b(M.white, 0.46, 0.45, 1.1, 2.39, 0.36, 1.05); b(M.white, 0.5, 0.09, 1.16, 2.37, 0.81, 1.05); b(M.greige, 0.34, 0.006, 0.9, 2.34, 0.9, 1.05); b(M.metal, 0.012, 0.012, 0.5, 2.15, 0.6, 1.05);
  for (const d of [0.85, 1.25]) { cyl(M.metal, 0.02, 0.022, 0.14, 2.56, 0.9, d); b(M.metal, 0.13, 0.015, 0.03, 2.5, 1.02, d); }
  const mirror = cyl(M.mirror, 0.42, 0.42, 0.02, 2.61, 1.5, 1.1, 48); mirror.rotation.z = Math.PI / 2; mirror.scale.x = 1.2;
  for (const d of [0.1, 0.42]) b(M.white, 0.035, 1.4, 0.035, 2.58, 0.35, d); for (let y = 0.42; y < 1.7; y += 0.085) b(M.white, 0.02, 0.025, 0.34, 2.58, y, 0.26);
  soft(M.catGrey, 0.07, 0.5, 0.28, 2.55, 0.5, 0.26, 0, 0.03); soft(M.rose, 0.08, 0.42, 0.2, 2.53, 0.85, 0.28, 0, 0.03);
  cyl(M.sage, 0.1, 0.1, 0.26, 2.2, 0, 0.2); cyl(M.greige, 0.33, 0.33, 0.015, 1.5, 0.008, 1.0, 40);
  b(M.black, 1.36, 0.03, 0.22, 1.65, 0.58, 0.02); soft(M.greige, 0.3, 0.16, 0.18, 1.18, 0.61, 0.02, 0, 0.04);

  // --- Overloop: sidetable tegen het gouden behang.
  b(M.brownTop, 0.32, 0.04, 1.05, 2.46, 0.76, 4.1); b(M.white, 0.28, 0.16, 0.95, 2.46, 0.6, 4.1); b(M.black, 0.012, 0.03, 0.09, 2.315, 0.67, 4.1); b(M.white, 0.26, 0.02, 0.95, 2.46, 0.4, 4.1);
  for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.white, 0.06, 0.76, 0.06, 2.46 + i * 0.11, 0, 4.1 + j * 0.45);
  b(M.linen, 0.2, 0.05, 0.26, 2.44, 0.8, 4.12); cyl(M.ceramic, 0.06, 0.07, 0.19, 2.48, 0.8, 3.75, 8); b(M.brownTop, 0.08, 0.1, 0.08, 2.5, 0.8, 4.52);
  for (let i = 0; i < 6; i++) { const s = cyl(M.brownTop, 0.004, 0.004, 0.4, 2.48 + (rnd() - 0.5) * 0.08, 0.95, 3.75 + (rnd() - 0.5) * 0.1, 5); s.rotation.x = (rnd() - 0.5) * 0.7; } flowers(2.46, 1.15, 3.75, 16, 0.26, 0.25, [M.copper, M.ochre, M.linen]);
  if (XMAS) festive('sensor.stekker_slinger', () => { for (let i = 0; i < 150; i++) { // dennenslinger met lichtjes langs de trapleuning
    const t = i / 150, d = 3.1 + t * 1.75, y = -2.9 + (2.75 / 14) * (5 + (d - 3.3) / 0.2) * 1.05 + 0.85;
    if (y > 1) break;
    if (i % 4) { const s = soft(M.pine, 0.09, 0.05, 0.05, 0.1 + rnd() * 0.05, y + (rnd() - 0.5) * 0.08, d, rnd() * 3, 0.02); s.rotation.z = rnd(); }
    else { const o = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), M.led); o.position.set(0.15 + rnd() * 0.03, Y + y + 0.03 + (rnd() - 0.5) * 0.08, -d); g.add(o); }
  } });

  // ------------------------------------------------ zolder (naar foto's)
  at(2);
  const pipe = (mat, r, pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, d]) => new THREE.Vector3(x, Y + y, -d)), false, 'catmullrom', 0.15), m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, r, 12), mat); m.castShadow = true; g.add(m); };
  // --- Schuifdeurkasten onder het schuine dak, met spullen in de kieren.
  const panel = (x, w, k) => { b(M.white, w, 0.95, 0.025, x, 0.02, 5.33 + k * 0.035); mounted('b2', () => b(M.white, w, 0.42, 0.025, x, 0.97, 5.33 + k * 0.035)); };
  panel(0.5, 0.98, 0); panel(1.95, 0.95, 0); panel(2.88, 0.95, 1); panel(3.78, 0.92, 0); panel(5.2, 0.98, 1);
  mounted('b2', () => b(M.white, 5.7, 0.14, 0.04, 2.85, 1.39, 5.31));
  for (const x of [1.2, 2.3, 3.4, 4.45, 5.2]) for (let y = 0; y < 0.75; y += 0.25) soft([M.linen, M.catGrey, M.red, M.greige, M.navy][(rnd() * 5) | 0], 0.5, 0.22, 0.34, x, y, 5.65, 0, 0.03);

  mounted('f2', () => {}); mounted('hex', () => {}); // hier hangt house.js de lichtpanelen in
  // --- Werkplek: donkerrood bureau, breed gebogen scherm, computer en stoelen.
  b(M.redWood, 1.5, 0.06, 0.75, 4.92, 0.7, 4.16); for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.redWood, 0.1, 0.7, 0.1, 4.92 + i * 0.68, 0, 4.16 + j * 0.3);
  { // Samsung Odyssey G9: 49 inch, 32:9, kromming 1000R (straal 1 meter), midden van de kromming aan de kant van de stoel
    const R = 1, half = 0.575, x = 5.04, d0 = 3.86, y0 = 0.83, high = 0.36, z = -(d0 + R);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 144; const c = cv.getContext('2d'), sky = c.createLinearGradient(0, 0, 512, 144);
    [['#0b1f4d', 0], ['#3a2bb0', 0.35], ['#b03ab8', 0.65], ['#ff8a4c', 1]].forEach(([k, s]) => sky.addColorStop(s, k)); c.fillStyle = sky; c.fillRect(0, 0, 512, 144);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const image = new THREE.MeshStandardMaterial({ color: '#05060a', roughness: 0.3, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.75, side: THREE.BackSide }), edge = new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.4, side: THREE.DoubleSide });
    const arc = (mat, r, h, a, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true, -a, a * 2), mat); m.position.set(x, Y + y, z); m.castShadow = true; g.add(m); };
    arc(image, R - 0.003, high - 0.024, half - 0.01, y0 + high / 2); arc(edge, R, high, half, y0 + high / 2); arc(M.white, R + 0.035, high, half, y0 + high / 2);
    for (const y of [y0, y0 + high]) { const m = new THREE.Mesh(new THREE.RingGeometry(R, R + 0.035, 48, 1, -Math.PI / 2 - half, half * 2), edge); m.rotation.x = -Math.PI / 2; m.position.set(x, Y + y, z); g.add(m); }
    for (const k of [-1, 1]) { const m = b(edge, 0.036, high, 0.006, x + k * Math.sin(half) * (R + 0.017), y0, d0 + R - Math.cos(half) * (R + 0.017)); m.rotation.y = k * (half - Math.PI / 2); }
    b(M.white, 0.07, 0.3, 0.05, x, 0.76, d0 - 0.055); for (const k of [-1, 1]) { const m = b(M.white, 0.03, 0.015, 0.32, x + k * 0.1, 0.762, d0 + 0.08); m.rotation.y = k * 0.6; }
  }
  b(M.black, 0.44, 0.02, 0.14, 5.0, 0.765, 4.35); soft(M.linen, 0.07, 0.03, 0.1, 5.32, 0.765, 4.35, 0, 0.012); b(M.green, 0.3, 0.008, 0.2, 4.72, 0.762, 4.4);
  b(M.black, 0.22, 0.46, 0.44, 4.33, 0.76, 4.05); const fan = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 8, 28), M.ledGreen); fan.position.set(4.33, Y + 0.92, -4.28); g.add(fan); const cube = b(M.red, 0.13, 0.13, 0.13, 4.33, 1.27, 4.0); cube.rotation.set(0.6, 0.4, 0.6);
  const chair = (x, d, rot, seat, back, frame, s) => sub(x, d, rot, () => {
    for (let k = 0; k < 5; k++) { const a = k * 1.2566, l = b(frame, 0.3 * s, 0.03, 0.04, Math.cos(a) * 0.14 * s, 0.05, Math.sin(a) * 0.14 * s); l.rotation.y = a; }
    cyl(M.metal, 0.02, 0.025, 0.34, 0, 0.07, 0); soft(seat, 0.5 * s, 0.08, 0.48 * s, 0, 0.42, 0, 0, 0.035); soft(back, 0.46 * s, 0.62 * s, 0.05, 0, 0.55, 0.24 * s, 0, 0.024);
    if (s === 1) { soft(back, 0.28, 0.14, 0.05, 0, 1.2, 0.25, 0, 0.024); for (const k of [-1, 1]) { b(frame, 0.04, 0.2, 0.04, k * 0.28, 0.46, 0.05); soft(M.black, 0.07, 0.03, 0.26, k * 0.28, 0.66, 0, 0, 0.012); } }
  });
  chair(5.12, 4.82, 0.15, M.teal, M.catGrey, M.white, 1); chair(4.4, 4.85, -0.35, M.sage, M.sage, M.white, 0.8);
  // Trolley met filamentrollen.
  for (const y of [0.12, 0.5]) { b(M.white, 0.3, 0.05, 0.55, 3.82, y, 4.1); for (let i = 0; i < 5; i++) { const r = cyl([M.catGrey, M.orange, M.teal, M.white, M.red][(i + (y > 0.3 ? 0 : 2)) % 5], 0.1, 0.1, 0.06, 3.82, y + 0.1, 3.9 + i * 0.1, 24); r.rotation.x = Math.PI / 2; } }
  for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.white, 0.025, 0.58, 0.025, 3.82 + i * 0.14, 0, 4.1 + j * 0.26);
  // Zwart gaatjesbord met raketten.
  const rocket = (x, y, d, h) => { cyl(M.white, h * 0.07, h * 0.08, h * 0.75, x, y, d, 14); cyl(M.black, h * 0.081, h * 0.081, h * 0.08, x, y + h * 0.35, d, 14); cyl(M.white, 0.002, h * 0.07, h * 0.25, x, y + h * 0.75, d, 14); };
  mounted('r2', () => { b(M.black, 0.03, 0.8, 1.05, 5.68, 0.95, 4.45); rocket(5.62, 1.05, 4.6, 0.34); rocket(5.6, 1.4, 4.42, 0.32); b(M.navy, 0.01, 0.28, 0.22, 5.66, 1.35, 4.2); b(M.white, 0.12, 0.012, 0.25, 5.61, 1.2, 4.12); rocket(5.6, 1.755, 4.35, 0.3); rocket(5.6, 1.755, 4.47, 0.26); });
  rocket(5.55, 0.76, 3.86, 0.55);

  // --- Kinderkamer: ledikant, witte kasten, bureau, berenkleed en speelgoed.
  legsOak(4.4, 0.47, 0.62, 0.3); b(M.white, 1.4, 0.18, 0.7, 4.4, 0.16, 0.47); soft(M.linen, 1.3, 0.12, 0.62, 4.4, 0.32, 0.47, 0, 0.05);
  soft(M.white, 0.95, 0.1, 0.66, 4.22, 0.41, 0.49, 0, 0.05); soft(M.linen, 0.3, 0.12, 0.5, 4.88, 0.42, 0.47, 0, 0.05); for (let i = 0; i < 34; i++) soft([M.sage, M.green, M.navy, M.brownTop][i % 4], 0.07, 0.008, 0.035, 3.82 + rnd() * 0.82, 0.508, 0.24 + rnd() * 0.5, rnd() * 3, 0.003);
  for (const [x, h] of [[3.69, 0.72], [5.11, 0.78]]) b(M.white, 0.04, h - 0.16, 0.74, x, 0.16, 0.47); b(M.white, 1.4, 0.05, 0.03, 4.4, 0.78, 0.12); for (let x = 3.78; x < 5.1; x += 0.09) b(M.oak, 0.025, 0.45, 0.015, x, 0.34, 0.12);
  legsOak(5.44, 1.5, 0.17, 0.42); b(M.white, 0.46, 0.68, 0.95, 5.45, 0.16, 1.5); for (const y of [0.38, 0.6]) b(M.greige, 0.01, 0.012, 0.93, 5.215, y, 1.5); b(M.green, 0.28, 0.01, 0.3, 5.42, 0.845, 1.6);
  for (let i = 0; i < 9; i++) b([M.red, M.brownTop, M.ochre, M.white][i % 4], 0.05, 0.05 + rnd() * 0.06, 0.05, 5.55 + rnd() * 0.08, 0.845, 1.1 + i * 0.09); cyl(M.glass, 0.09, 0.09, 0.22, 5.55, 0.845, 1.12);
  legsOak(5.42, 2.6, 0.18, 0.44); b(M.white, 0.5, 0.79, 1.0, 5.43, 0.16, 2.6); b(M.greige, 0.01, 0.75, 0.01, 5.178, 0.18, 2.6);
  mounted('r2', () => { b(M.white, 0.5, 0.85, 1.0, 5.43, 0.95, 2.6); b(M.greige, 0.01, 0.83, 0.01, 5.178, 0.95, 2.6); b(M.navy, 0.03, 0.26, 0.24, 5.5, 1.8, 2.75); soft(M.sage, 0.1, 0.18, 0.16, 5.42, 1.8, 2.95); for (let i = 0; i < 26; i++) soft(M.green, 0.08, 0.05, 0.08, 5.2 + rnd() * 0.08, 1.85 - i * 0.028, 2.1 + rnd() * 0.12, rnd() * 3, 0.02); });
  b(M.white, 1.15, 0.03, 0.6, 4.15, 0.7, 3.32); b(M.white, 0.8, 0.08, 0.45, 4.15, 0.62, 3.36); for (const k of [-1, 1]) { cyl(M.white, 0.03, 0.035, 0.66, 4.15 + k * 0.46, 0.04, 3.4); soft(M.white, 0.08, 0.04, 0.58, 4.15 + k * 0.46, 0, 3.32, 0, 0.018); }
  b(M.white, 0.75, 0.5, 0.02, 4.1, 0.74, 3.63); b(M.catGrey, 0.2, 0.26, 0.015, 4.0, 0.95, 3.61); b(M.linen, 0.2, 0.22, 0.012, 4.33, 0.96, 3.61); b(M.greige, 0.22, 0.09, 0.15, 4.2, 0.73, 3.42); soft(M.navy, 0.24, 0.06, 0.1, 3.88, 0.73, 3.45, 0.2, 0.025); soft(M.green, 0.12, 0.07, 0.05, 4.4, 0.73, 3.52, 0, 0.02); b(M.linen, 0.3, 0.004, 0.21, 3.82, 0.732, 3.18, 0.2); b(M.red, 0.07, 0.08, 0.07, 4.55, 0.73, 3.52);
  cyl(M.black, 0.11, 0.1, 0.3, 4.85, 0, 3.5); // prullenbak en harige poef met hoorns
  { const p = soft(M.jute, 0.34, 0.3, 0.42, 5.12, 0.08, 3.4, 0.2, 0.13); for (let i = 0; i < 70; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.13, 5), i % 2 ? M.jute : M.ochre), a = rnd() * 6.28; s.position.set(p.position.x + Math.cos(a) * 0.17, Y + 0.12 + rnd() * 0.24, p.position.z + Math.sin(a) * 0.2); s.rotation.set(2.9 + rnd() * 0.4, a, 0); g.add(s); } for (const k of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 8), M.brownTop); h.position.set(5.12 + k * 0.16, Y + 0.4, -3.24); h.rotation.z = -k * 0.6; g.add(h); } }
  // Berenkleed.
  for (const k of [-1, 1]) cyl(M.jute, 0.11, 0.11, 0.012, 4.1 + k * 0.38, 0.006, 1.52, 24); cyl(M.jute, 0.55, 0.55, 0.016, 4.1, 0.006, 1.95, 56);
  for (let r = 0.08; r < 0.54; r += 0.075) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 5, 48), M.ochre); t.rotation.x = Math.PI / 2; t.position.set(4.1, Y + 0.023, -1.95); g.add(t); }
  const snout = cyl(M.linen, 0.17, 0.17, 0.012, 4.1, 0.02, 1.98, 32); snout.scale.z = 1.2; cyl(M.black, 0.045, 0.045, 0.012, 4.1, 0.03, 1.9, 20); for (const k of [-1, 1]) cyl(M.black, 0.025, 0.025, 0.012, 4.1 + k * 0.23, 0.024, 1.86, 16);
  b(M.glass, 0.36, 0.26, 0.5, 4.93, 0, 1.45); for (let i = 0; i < 40; i++) soft([M.red, M.teal, M.yellow, M.catGrey, M.orange][i % 5], 0.09, 0.05, 0.05, 4.8 + rnd() * 0.26, 0.02 + rnd() * 0.18, 1.26 + rnd() * 0.38, rnd() * 3, 0.01);
  // Gele krat, camouflagedoos en stoeltje met beer langs de geschilderde muur.
  b(M.yellow, 0.36, 0.36, 0.5, 2.28, 0.06, 2.0); for (let i = 0; i < 8; i++) { const s = b(i % 3 ? M.dark : M.red, 0.2, 0.03, 0.12, 2.22 + rnd() * 0.12, 0.42 + rnd() * 0.05, 1.85 + rnd() * 0.3); s.rotation.set(rnd() - 0.5, rnd() * 3, 0); }
  soft(M.camo, 0.36, 0.3, 0.4, 2.8, 0, 2.15, 0.15, 0.03);
  b(M.white, 0.3, 0.03, 0.3, 2.24, 0.3, 1.45); b(M.white, 0.03, 0.32, 0.3, 2.1, 0.32, 1.45); for (const i of [-1, 1]) for (const j of [-1, 1]) b(M.white, 0.03, 0.3, 0.03, 2.24 + i * 0.13, 0, 1.45 + j * 0.13);
  for (const [r, x, y, d] of [[0.1, 2.24, 0.42, 1.45], [0.08, 2.25, 0.58, 1.45], [0.035, 2.22, 0.66, 1.39], [0.035, 2.22, 0.66, 1.51], [0.045, 2.36, 0.37, 1.38], [0.045, 2.36, 0.37, 1.52], [0.035, 2.32, 0.56, 1.45]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), M.jute); s.position.set(x, Y + y, -d); s.castShadow = true; g.add(s); }
  b(M.black, 0.8, 0.03, 0.2, 2.89, 0.92, 0.04);
  if (XMAS) festive('light.kerstboom_zolderkamer', () => {
    cyl(M.green, 0.42, 0.42, 0.012, 2.95, 0.006, 0.8, 40); cyl(M.red, 0.36, 0.36, 0.014, 2.95, 0.007, 0.8, 40); cyl(M.bark, 0.035, 0.04, 0.25, 2.95, 0, 0.8);
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.42 - i * 0.062, 0.36, 18), M.pine); c.position.set(2.95, Y + 0.38 + i * 0.19, -0.8); c.castShadow = true; g.add(c); }
    for (let i = 0; i < 120; i++) { if (i % 5 && i % 7) continue; const t = i / 120, a = i * 2.4, r = 0.4 * (1 - t) + 0.02, m = i % 5 === 0 ? M.red : M.ochre, o = new THREE.Mesh(new THREE.SphereGeometry(i % 5 === 0 ? 0.028 : 0.012, 8, 6), m); o.position.set(2.95 + Math.cos(a) * r, Y + 0.27 + t * 1.2, -0.8 + Math.sin(a) * r); g.add(o); }
    for (let i = 0; i < 3; i++) { cyl(M.red, 0.035 - i * 0.006, 0.04 - i * 0.006, 0.07, 2.95, 1.46 + i * 0.09, 0.8, 12); cyl(M.white, 0.033 - i * 0.006, 0.033 - i * 0.006, 0.025, 2.95, 1.53 + i * 0.09, 0.8, 12); }
  });

  // --- Washoek: wasmachine, droger, droogrek, cv-ketel met buizen en 3D-printer.
  for (const x of [1.0, 1.61]) {
    soft(M.white, 0.59, 0.85, 0.58, x, 0, 0.36, 0, 0.02); const ring = cyl(M.metal, 0.2, 0.2, 0.02, x, 0.4, 0.655, 36), door = cyl(M.gloss, 0.165, 0.165, 0.03, x, 0.4, 0.66, 36); ring.rotation.x = door.rotation.x = Math.PI / 2;
    b(M.black, 0.16, 0.06, 0.01, x + 0.12, 0.74, 0.655); const knob = cyl(M.metal, 0.03, 0.03, 0.03, x - 0.05, 0.755, 0.66); knob.rotation.x = Math.PI / 2;
  }
  cyl(M.oakTall, 0.2, 0.15, 0.17, 1.62, 0.86, 0.36); soft(M.linen, 0.26, 0.07, 0.24, 1.62, 1.0, 0.36, 0.3, 0.03); b(M.white, 0.3, 0.12, 0.2, 1.08, 0.86, 0.36);
  sub(1.5, 1.35, 0.1, () => { for (const k of [-1, 1]) { const l = b(M.black, 0.02, 1.0, 0.02, k * 0.24, -0.05, 0); l.rotation.x = k * 0.5; l.position.y = 0.42; b(M.black, 0.015, 0.015, 1.0, k * 0.24, 0.85, 0); } for (let d = -0.48; d < 0.5; d += 0.08) b(M.black, 0.48, 0.008, 0.008, 0, 0.855, d);
    for (const [d, m, h] of [[-0.36, M.navy, 0.42], [-0.2, M.catGrey, 0.5], [0.04, M.black, 0.36], [0.2, M.teal, 0.3], [0.36, M.catGrey, 0.45]]) soft(m, 0.4, h, 0.03, 0, 0.87 - h, d, 0, 0.012); });
  soft(M.dark, 0.32, 0.26, 0.26, 1.72, 0, 0.88, 0, 0.03);
  b(M.white, 1.22, 0.93, 0.62, 0.62, 0, 1.88); b(M.white, 1.3, 0.03, 0.72, 0.66, 0.93, 1.9);
  b(M.black, 0.42, 0.46, 0.42, 0.98, 0.96, 1.88); b(M.display, 0.012, 0.28, 0.3, 1.195, 1.08, 1.88); b(M.display, 0.3, 0.28, 0.012, 0.98, 1.08, 2.095); b(M.ledBlue, 0.1, 0.012, 0.012, 0.98, 1.34, 2.1);
  const spool = cyl(M.gloss, 0.13, 0.13, 0.24, 0.58, 0.96, 1.95, 28); spool.rotation.z = Math.PI / 2; spool.position.y = Y + 1.1;
  mounted('l2', () => {
    b(M.white, 0.01, 0.09, 0.09, 0.006, 0.3, 1.12); const plug = cyl(M.white, 0.03, 0.03, 0.06, 0.04, 0.315, 1.12); plug.rotation.z = Math.PI / 2; // stopcontact met stekker van de ventilator
  });
  ventilation(mounts.l2, M, box);
  return mounts;
}
