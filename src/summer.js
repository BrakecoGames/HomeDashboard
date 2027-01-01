// De achtertuin in de zomer, naar foto's: zwembad, barbecuemeubel en alles wat er dan groeit en bloeit.
import * as THREE from 'three';
import { rnd } from './textures.js';

const flat = (color, roughness = 1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const paint = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t; };
const at = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const slab = (parent, mat, w, h, l, x, y, z) => at(parent, new THREE.BoxGeometry(w, h, l), mat, x, y + h / 2, z); // y = onderkant
const rod = (parent, mat, a, b, r, r2 = r) => { // buis van punt a naar punt b
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), m = at(parent, new THREE.CylinderGeometry(r2, r, p.distanceTo(q), 12), mat, 0, 0, 0);
  m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); return m;
};
const round = (w, l, r) => { const s = new THREE.Shape(), x = w / 2, y = l / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };

// Blauw opzetzwembad van 3 x 2 meter en 75 cm hoog, met witte buizen, op blauwe puzzelmatten.
function pool(g, x, d) {
  const o = new THREE.Group(); o.name = 'zwembad'; o.position.set(x, -0.1, -d); g.add(o);
  const W = 1.94, L = 2.94, H = 0.75, blue = flat('#1a4fc4', 0.55), white = flat('#f1f1ee', 0.35), mat = flat('#2458b8', 0.9), corner = flat('#1b45ad', 0.4);
  slab(o, mat, W + 0.3, 0.015, L + 0.3, 0, 0, 0);
  const wall = round(W, L, 0.12); wall.holes.push(new THREE.Path(round(W - 0.05, L - 0.05, 0.1).getPoints(6)));
  const geo = new THREE.ExtrudeGeometry(wall, { depth: H - 0.05, steps: 6, bevelEnabled: false, curveSegments: 6 }), p = geo.attributes.position; // het water duwt het doek een beetje bol
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.03 * Math.sin(Math.PI * p.getZ(i) / (H - 0.05)); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); }
  geo.computeVertexNormals(); at(o, geo, blue, 0, 0.02, 0).rotation.x = -Math.PI / 2;
  // Water met lichte rimpels.
  const ripple = paint(512, 768, (c) => {
    c.fillStyle = '#2f9ed6'; c.fillRect(0, 0, 512, 768); c.lineWidth = 2;
    for (let i = 0; i < 520; i++) { const a = rnd() * 512, b = rnd() * 768, s = 14 + rnd() * 26; c.strokeStyle = `rgba(${rnd() > 0.4 ? '170,226,248' : '24,112,176'},${0.12 + rnd() * 0.3})`; c.beginPath(); c.moveTo(a - s, b); c.quadraticCurveTo(a - s / 2, b - 12 * rnd(), a, b); c.quadraticCurveTo(a + s / 2, b + 12 * rnd(), a + s, b + rnd() * 8); c.stroke(); }
  }); ripple.colorSpace = THREE.SRGBColorSpace;
  const water = at(o, new THREE.PlaneGeometry(W - 0.06, L - 0.06), new THREE.MeshStandardMaterial({ map: ripple, roughness: 0.12 }), 0, H - 0.12, 0); water.rotation.x = -Math.PI / 2; water.castShadow = false; water.name = 'water';
  // Buizen langs de rand, poten op de hoeken en schuine steunen halverwege.
  const hx = W / 2 + 0.03, hz = L / 2 + 0.03, top = H - 0.03;
  for (const s of [-1, 1]) { rod(o, blue, [s * hx, top, -hz], [s * hx, top, hz], 0.036); rod(o, blue, [-hx, top, s * hz], [hx, top, s * hz], 0.036); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    rod(o, white, [a * hx, top, b * (hz - 0.1)], [a * hx, top, b * (hz - 0.26)], 0.04); rod(o, white, [a * (hx - 0.1), top, b * hz], [a * (hx - 0.26), top, b * hz], 0.04);
    const c = at(o, new THREE.ExtrudeGeometry(round(0.26, 0.26, 0.09), { depth: 0.035, bevelEnabled: false }), corner, a * (hx - 0.04), top + 0.02, b * (hz - 0.04)); c.rotation.x = -Math.PI / 2;
    rod(o, white, [a * (hx + 0.03), 0, b * (hz + 0.03)], [a * (hx + 0.03), top, b * (hz + 0.03)], 0.026); rod(o, corner, [a * (hx + 0.03), top - 0.13, b * (hz + 0.03)], [a * (hx + 0.03), top + 0.03, b * (hz + 0.03)], 0.034);
  }
  const brace = (x0, z0, ox, oz) => { rod(o, white, [x0 + ox * 0.2, 0.02, z0 + oz * 0.2], [x0 + ox * 0.03, top - 0.02, z0 + oz * 0.03], 0.026); rod(o, corner, [x0 + ox * 0.06, top - 0.14, z0 + oz * 0.06], [x0 + ox * 0.02, top + 0.02, z0 + oz * 0.02], 0.034); slab(o, corner, ox ? 0.34 : 0.1, 0.02, ox ? 0.1 : 0.34, x0 + ox * 0.1, 0.012, z0 + oz * 0.1); };
  for (const s of [-1, 1]) { brace(0, s * hz, 0, s); for (const z of [-0.5, 0.5]) brace(s * hx, z, s, 0); }
  // Oranje luchtbed.
  const bed = new THREE.Group(), orange = flat('#f39a1e', 0.35); bed.position.set(0.05, H - 0.1, -0.85); bed.rotation.y = 0.12; o.add(bed);
  for (let i = 0; i < 7; i++) { const t = at(bed, new THREE.CapsuleGeometry(0.065, 0.5, 6, 12), orange, -0.55 + i * 0.13, 0.02, 0); t.rotation.x = Math.PI / 2; } const pillow = at(bed, new THREE.CapsuleGeometry(0.1, 0.44, 6, 14), orange, 0.42, 0.06, 0); pillow.rotation.x = Math.PI / 2;
}

// Barbecuemeubel: zwart frame op wielen, met een zwarte kamado, een open vak met plank en latten van rood hout. De voorkant kijkt naar het huis.
function grill(g, x, d, turn = 0) {
  const o = new THREE.Group(); o.name = 'barbecuemeubel'; o.position.set(x, -0.12, -d); o.rotation.y = turn; g.add(o);
  const W = 1.55, D = 0.74, T = 0.88, F = 0.17, black = flat('#222326', 0.75), stone = flat('#35373b', 0.55), wood = flat('#a4622f', 0.7), steel = flat('#b9bcc0', 0.3, { metalness: 0.8 }), rubber = flat('#17181a', 0.8);
  const bumps = paint(512, 256, (c) => { c.fillStyle = '#999'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#222'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 900; i++) { const a = rnd() * 512, b = rnd() * 256, k = rnd() * 6.28; c.beginPath(); c.moveTo(a, b); c.lineTo(a + Math.cos(k) * 8, b + Math.sin(k) * 5); c.stroke(); } });
  bumps.wrapS = bumps.wrapT = THREE.RepeatWrapping; const clay = flat('#2a2b2e', 0.6, { bumpMap: bumps, bumpScale: 1.5 });
  // Frame, blad, bodem en plank.
  for (const s of [-1, 1]) for (const b of [-1, 1]) {
    slab(o, black, 0.08, T - F, 0.08, s * (W / 2 - 0.04), F, b * (D / 2 - 0.04)); slab(o, black, 0.05, 0.05, 0.05, s * (W / 2 - 0.1), F - 0.04, b * (D / 2 - 0.09));
    const wheel = at(o, new THREE.CylinderGeometry(0.062, 0.062, 0.035, 20), rubber, s * (W / 2 - 0.1), 0.062, b * (D / 2 - 0.09)); wheel.rotation.z = Math.PI / 2; const hub = at(o, new THREE.CylinderGeometry(0.036, 0.036, 0.04, 14), steel, s * (W / 2 - 0.1), 0.062, b * (D / 2 - 0.09)); hub.rotation.z = Math.PI / 2;
  }
  slab(o, black, W, 0.07, D, 0, F, 0); const mid = -0.02; slab(o, black, 0.09, T - F, D - 0.02, mid, F, 0);
  slab(o, black, W / 2 - 0.02, 0.045, D - 0.06, -W / 4, 0.47, 0); slab(o, black, W, T - F - 0.1, 0.02, 0, F + 0.04, -D / 2 + 0.02);
  const kx = -0.4, R = 0.295, deck = new THREE.Shape([[-W / 2 - 0.02, -D / 2 - 0.02], [W / 2 + 0.02, -D / 2 - 0.02], [W / 2 + 0.02, D / 2 + 0.02], [-W / 2 - 0.02, D / 2 + 0.02]].map(([a, b]) => new THREE.Vector2(a, b))); deck.holes.push(new THREE.Path().absarc(kx, 0, R - 0.01, 0, Math.PI * 2));
  at(o, new THREE.ExtrudeGeometry(deck, { depth: 0.075, bevelEnabled: false, curveSegments: 32 }), black, 0, T - 0.045, 0).rotation.x = -Math.PI / 2; slab(o, stone, W / 2 - 0.02, 0.006, D - 0.08, W / 4 + 0.02, T + 0.03, 0);
  for (let i = 0; i < 7; i++) slab(o, wood, 0.077, T - F - 0.13, 0.018, 0.085 + i * 0.094, F + 0.08, D / 2 - 0.02); // latten aan de voorkant
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slab(o, wood, 0.018, 0.142, D - 0.16, s * (W / 2 - 0.012), F + 0.08 + i * 0.147, 0); // planken opzij
  // Kamado: kom in het blad, twee banden, bol deksel met schoorsteen, thermometer en houten greep.
  const lathe = (pts, mat) => at(o, new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40), mat, kx, 0, 0);
  lathe([[0.15, 0.51], [0.2, 0.52], [0.255, 0.62], [0.285, 0.78], [R - 0.012, 0.95], [R, 0.96], [R + 0.012, 0.985], [R + 0.012, 1.03], [R, 1.045]], clay);
  lathe([[R - 0.005, 1.045], [R + 0.014, 1.055], [R + 0.014, 1.1], [R, 1.115], [0.285, 1.16], [0.262, 1.24], [0.22, 1.31], [0.16, 1.365], [0.09, 1.395], [0.07, 1.4]], clay);
  at(o, new THREE.CylinderGeometry(0.068, 0.075, 0.08, 24), black, kx, 1.43, 0); at(o, new THREE.CylinderGeometry(0.078, 0.078, 0.022, 24), black, kx, 1.475, 0);
  const dial = at(o, new THREE.CylinderGeometry(0.042, 0.042, 0.02, 24), steel, kx, 1.318, 0.215); dial.rotation.x = 0.85; const face = at(o, new THREE.CylinderGeometry(0.034, 0.034, 0.022, 24), flat('#15161a', 0.3), kx, 1.32, 0.217); face.rotation.x = 0.85;
  rod(o, wood, [kx - 0.12, 1.085, R + 0.075], [kx + 0.12, 1.085, R + 0.075], 0.017); for (const s of [-0.1, 0.1]) rod(o, steel, [kx + s, 1.085, R], [kx + s, 1.085, R + 0.075], 0.008);
  slab(o, steel, 0.16, 0.05, 0.012, kx, 0.575, 0.232); // luchtschuif onderin
}

export function summerGarden(g, M, { many, shrub }) {
  const leaf = { maple: flat('#7c2733'), lime: flat('#a3bf3c'), fresh: flat('#4f8234'), glossy: flat('#47702f'), silver: flat('#8ca486'), mint: flat('#6f9468') };
  const bloom = { red: flat('#d3203f', 0.8), tip: flat('#b0433f', 0.9), purple: flat('#7b56b8', 0.8), lilac: flat('#8f7cc9', 0.8), white: flat('#f6f3e8', 0.8), yellow: flat('#f0c02c', 0.8) }, clay = flat('#6f665f', 0.95), basket = flat('#3d2f25', 1);
  // Bloemen: kleine bolletjes op de buitenkant van een struik (zelfde maten als shrub).
  const flowers = (x, d, w, h, deep, mat, n, y = -0.2, size = 0.032, low = -0.3) => many(new THREE.IcosahedronGeometry(size, 0), mat, n, (o) => {
    const a = rnd() * 6.28, u = low + rnd() * (0.98 - low), s = Math.sqrt(1 - u * u), r = 0.5 + rnd() * 0.05;
    o.position.set(x + r * Math.cos(a) * s * w, y + h * (0.5 + r * u), -d + r * Math.sin(a) * s * deep); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.scale.setScalar(0.7 + rnd() * 0.7);
  });
  const tub = (x, d, r, h, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [r * 0.62, 0], [r * 0.86, h * 0.25], [r, h * 0.6], [r * 0.97, h], [r * 0.87, h], [r * 0.85, h * 0.9], [0, h * 0.9]].map(([a, b]) => new THREE.Vector2(a, b)), 28), mat); m.position.set(x, -0.12, -d); m.castShadow = m.receiveShadow = true; g.add(m); };

  // Border links, van het huis naar de schuur: rode esdoorn, magnolia, klimmer, glansmispel en vlinderstruik.
  shrub(0.3, 14.7, 0.95, 1.2, 1.1, leaf.maple); shrub(0.12, 15.55, 0.6, 1.75, 0.8, leaf.lime); shrub(0.08, 16.4, 0.5, 1.8, 0.95, leaf.fresh);
  shrub(0.12, 17.3, 0.6, 1.15, 0.8, leaf.glossy); shrub(0.14, 17.3, 0.62, 0.6, 0.82, bloom.tip, 0.42); shrub(0.12, 18.15, 0.7, 2.05, 0.75, leaf.silver);
  // Border rechts: kattenkruid, magnolia met witte bloemen en groen; clematis op de schutting.
  for (const d of [14.55, 18.15]) { shrub(5.42, d, 0.65, 0.5, 0.8, leaf.mint); flowers(5.42, d, 0.7, 0.6, 0.85, bloom.lilac, 120, -0.2, 0.024, 0.1); }
  shrub(5.55, 15.4, 0.5, 1.9, 0.6, leaf.lime); flowers(5.55, 15.4, 0.52, 1.9, 0.62, bloom.white, 16, -0.2, 0.055, 0); shrub(5.5, 16.5, 0.6, 0.75, 1.1, leaf.fresh); shrub(5.5, 17.4, 0.6, 0.6, 0.8, leaf.glossy);
  many(new THREE.IcosahedronGeometry(0.04, 0), bloom.purple, 60, (o) => { o.position.set(5.68 - rnd() * 0.08, 0.7 + rnd() * 1.05, -13.4 + rnd() * 1.1 - 0.55); o.scale.set(0.5, 1, 1); });

  // Potten bij het terras: twee ronde met rode mandevilla en een hoge blauwe met wit en geel.
  for (const [x, d] of [[0.6, 13.68], [3.95, 13.65]]) { tub(x, d, 0.29, 0.5, clay); shrub(x, d, 0.62, 0.85, 0.62, leaf.glossy, 0.28); flowers(x, d, 0.66, 0.85, 0.66, bloom.red, 26, 0.28, 0.045, -0.2); }
  tub(2.12, 13.72, 0.2, 0.62, M.navy); shrub(2.12, 13.72, 0.55, 0.42, 0.55, leaf.lime, 0.42); flowers(2.12, 13.72, 0.58, 0.42, 0.58, bloom.white, 46, 0.42, 0.024, -0.1); flowers(2.12, 13.72, 0.58, 0.42, 0.58, bloom.yellow, 18, 0.42, 0.024, -0.1);
  // Achterterras: grijze pot naast de bank, blauwe potten met margrieten op stam en paarse bloemen eronder.
  tub(3.75, 18.65, 0.19, 0.36, clay); shrub(3.75, 18.65, 0.42, 0.55, 0.42, leaf.mint, 0.18); flowers(3.75, 18.65, 0.44, 0.55, 0.44, bloom.lilac, 40, 0.18, 0.02, 0);
  for (const [x, d, std] of [[3.2, 22.45, true], [4.05, 22.8, false]]) {
    tub(x, d, 0.3, 0.42, M.navy); shrub(x, d, 0.58, 0.26, 0.58, leaf.fresh, 0.24); flowers(x, d, 0.6, 0.28, 0.6, bloom.purple, 70, 0.24, 0.026, 0);
    if (std) { rod(g, M.bark, [x, 0.25, -d], [x, 0.95, -d], 0.014); shrub(x, d, 0.55, 0.42, 0.55, leaf.fresh, 0.8); flowers(x, d, 0.58, 0.44, 0.58, bloom.white, 190, 0.8, 0.026, -0.4); }
  }
  for (const [x, r, h, d, mat] of [[2.5, 0.16, 0.28, 20.5, M.cream], [2.45, 0.12, 0.2, 21.0, M.terra]]) tub(x, d, r, h, mat);
  for (const [x, d, w, h, deep, mat] of [[1.9, 24.35, 1.15, 1.75, 1.05, M.conifer], [2.35, 25.1, 0.7, 0.75, 0.6, leaf.fresh]]) shrub(x, d, w, h, deep, mat);

  // Aan de wand van de schuur: hangmand met bloemen en de tuinslang op een haspel.
  rod(g, M.black, [1.72, 1.92, -18.63], [1.72, 1.92, -18.42], 0.01); for (const s of [-0.12, 0.12]) rod(g, M.black, [1.72, 1.92, -18.42], [1.72 + s, 1.42, -18.42], 0.004);
  const hang = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 10, 0, 6.29, Math.PI / 2, Math.PI / 2), basket); hang.position.set(1.72, 1.43, -18.42); hang.castShadow = true; g.add(hang);
  shrub(1.72, 18.42, 0.5, 0.42, 0.4, leaf.fresh, 1.24); flowers(1.72, 18.42, 0.54, 0.46, 0.42, bloom.red, 60, 1.2, 0.028, -0.8); flowers(1.72, 18.42, 0.54, 0.46, 0.42, bloom.purple, 45, 1.16, 0.026, -0.9);
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.2, 28), M.black); reel.rotation.x = Math.PI / 2; reel.position.set(1.02, 0.85, -18.53); reel.castShadow = true; g.add(reel);

  pool(g, 1.56, 16.85);
  grill(g, 1.2, 12.55);
}
