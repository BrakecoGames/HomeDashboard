// De rij van vier huizen (het eigen huis is de tweede van links) en de omgeving: speeltuin links, grind en bolbomen rechts. Naar foto's, zonder huisnummers.
import * as THREE from 'three';
import { SUMMER } from './season.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, FLOOR_Y, RIDGE_D, RIDGE_Y, XMAS, mainRoof } from './plan.js';
import { rnd } from './textures.js';
import { bin } from './bins.js';

const TILT = Math.atan(1.08), R = (d) => mainRoof(d) + 0.05, FRONT = -0.35, BACK = 9.2;

export function neighbour(k, parent, M, { box, slab, beam, onRoof, solar }) {
  const g = new THREE.Group(); g.position.x = k * 6; parent.add(g);
  const left = k === -1, end = k === 2, mid = k === 1;
  box(g, M.brick, 6, 3.1, 9.05, W / 2, 0, 4.17);
  box(g, M.siding, 6, 2.15, 0.1, W / 2, 3.1, -0.29);
  box(g, M.cap, 6, 0.18, 0.08, W / 2, 3.03, -0.37);
  // Bovenste deel als dichte vorm onder het dak; op de hoeken zie je de houten zijgevel.
  const sh = new THREE.Shape([[-0.33, 3.1], [-0.33, mainRoof(-0.33) - 0.08], [RIDGE_D, RIDGE_Y - 0.08], [8.69, mainRoof(8.69) - 0.08], [8.69, 3.1]].map(([d, y]) => new THREE.Vector2(d, y)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 5.99, bevelEnabled: false }), M.siding);
  m.rotation.y = Math.PI / 2; m.position.x = -0.145; m.castShadow = m.receiveShadow = true; g.add(m);
  for (const [d0, d1] of [[RIDGE_D, BACK], [RIDGE_D, -0.6]]) slab(g, M.roof, [[-0.15, R(d0), d0], [5.85, R(d0), d0], [5.85, R(d1), d1], [-0.15, R(d1), d1]], 0.12);
  beam(g, M.dark, [-0.15, RIDGE_Y + 0.08, RIDGE_D], [5.85, RIDGE_Y + 0.08, RIDGE_D], 0.2, 0.1);
  box(g, M.metal, 6, 0.13, 0.15, W / 2, R(-0.6) - 0.2, -0.66); box(g, M.cap, 6, 0.16, 0.04, W / 2, R(-0.6) - 0.34, -0.36);

  // Kozijn met glas op de voorgevel. o: rand, twee = twee ramen, box = rolluikkast, dwars = dwarsbalk op die hoogte.
  const pane = (x, y, w, h, o = {}) => {
    const e = o.rand ?? 0.13, d = o.d ?? FRONT;
    box(g, M.cap, w + 2 * e, h + 2 * e, 0.05, x, y - e, d - 0.03); box(g, M.white, w, h, 0.05, x, y, d - 0.045);
    const n = o.twee ?? 1, one = w / n; for (let i = 0; i < n; i++) box(g, M.screen, one - 0.13, h - 0.13, 0.05, x - w / 2 + one * (i + 0.5), y + 0.065, d - 0.055);
    if (o.dwars) box(g, M.white, w, 0.09, 0.05, x, y + o.dwars, d - 0.065);
    if (o.box) box(g, M.white, w + 2 * e + 0.04, 0.16, 0.2, x, y + h + e - 0.03, d - 0.1);
  };
  const french = (x) => { box(g, M.white, 1.5, 2.4, 0.06, x, 0, FRONT - 0.02); for (const s of [-1, 1]) { box(g, M.cap, 0.68, 2.25, 0.05, x + s * 0.355, 0.05, FRONT - 0.045); box(g, M.screen, 0.36, 1.85, 0.05, x + s * 0.355, 0.32, FRONT - 0.06); } box(g, M.metal, 0.03, 0.16, 0.05, x + 0.06, 1.0, FRONT - 0.08); };
  const door = (x, mat, wreath) => { // wit gemetselde omlijsting
    box(g, M.whiteBrick, 1.5, 2.72, 0.06, x, 0, FRONT - 0.03); box(g, M.white, 1.06, 2.42, 0.05, x, 0, FRONT - 0.05); box(g, mat, 0.94, 2.34, 0.05, x, 0.02, FRONT - 0.065);
    box(g, M.screen, 0.2, 0.85, 0.05, x, 1.2, FRONT - 0.075); box(g, M.metal, 0.34, 0.07, 0.05, x, 0.98, FRONT - 0.08);
    if (wreath && XMAS) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 24), M.pine); t.position.set(x, 1.62, -(FRONT - 0.13)); g.add(t); for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), M.ceramic), a = i * 0.7; b.position.set(x + Math.cos(a) * 0.17, 1.62 + Math.sin(a) * 0.17, -(FRONT - 0.18)); g.add(b); } }
  };
  const lamp = (x) => box(g, M.pergola, 0.11, 0.13, 0.12, x, 1.95, FRONT - 0.06), pipe = (x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 5.0, 12), M.metal); p.position.set(x, 2.5, 0.45); p.castShadow = true; g.add(p); };
  if (left) { pane(1.6, 3.5, 1.25, 1.35, { twee: 2 }); pane(4.15, 3.5, 0.6, 1.35); french(1.8); door(4.6, M.doorLight); }
  if (mid) { pane(1.6, 3.5, 1.25, 1.35, { twee: 2, box: true }); pane(4.2, 3.5, 0.6, 1.35); pane(1.7, 0.45, 1.3, 1.9, { twee: 2, dwars: 0.62, rand: 0.03 }); door(4.4, M.doorFront, true); lamp(5.45); pipe(5.75); }
  if (end) { pane(1.5, 3.5, 0.6, 1.35); pane(4.1, 3.5, 1.35, 1.35, { twee: 2 }); door(1.5, M.dark, true); french(3.95); lamp(0.35); lamp(5.05); pipe(5.6); }

  // Zijgevel van de hoekhuizen: band, witte windveren en ramen.
  if (left || end) {
    const x = left ? -0.15 : 5.85, s = left ? -1 : 1, side = (mat, w, h, y, d, out = 0.03) => box(g, mat, 0.05, h, w, x + s * out, y, d);
    const window = (d, y, w, h, roller) => { side(M.cap, w + 0.24, h + 0.24, y - 0.12, d); side(M.white, w, h, y, d, 0.045); side(M.screen, w - 0.14, h - 0.14, y + 0.07, d, 0.055); if (roller) box(g, M.white, 0.2, 0.18, w + 0.3, x + s * 0.1, y + h + 0.06, d); };
    side(M.cap, 9.05, 0.2, 3.02, 4.17);
    for (const d of [-0.62, 9.22]) beam(g, M.cap, [x + s * 0.03, R(d) - 0.19, d], [x + s * 0.03, R(RIDGE_D) - 0.19, RIDGE_D], 0.08, 0.26);
    window(3.35, 6.75, 0.62, 1.15, end);
    if (end) { window(3.3, 0.55, 1.1, 1.75); side(M.white, 1.1, 0.08, 1.15, 3.3, 0.07); for (const d of [1.3, 5.2, 8.0]) box(g, M.pergola, 0.12, 0.13, 0.11, x + 0.06, 1.95, d); }
    else { window(4.6, 1.0, 1.15, 1.2); side(M.white, 0.08, 2.6, 2.55, 0.15, 0.05); side(M.white, 3.2, 0.08, 5.1, 1.7, 0.05); side(M.white, 0.08, 1.7, 0, 1.5, 0.05); }
  }

  const tilted = (mat, w, len, h, x, d) => { const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat); t.position.set(x, R(d) + 0.04, -d); t.rotation.x = TILT; t.castShadow = true; g.add(t); };
  if (mid) { tilted(M.cap, 0.9, 1.15, 0.1, 3.3, 1.3); tilted(M.screen, 0.74, 0.98, 0.13, 3.3, 1.3); }
  if (end) { // dakkapel met drie ramen en panelen langs de nok
    const y = R(0.45); box(g, M.siding, 3.7, 1.55, 1.9, 3.35, y - 0.05, 1.42); box(g, M.white, 4.1, 0.2, 2.35, 3.35, y + 1.5, 1.32); box(g, M.flatRoof, 4.0, 0.02, 2.25, 3.35, y + 1.7, 1.32);
    pane(3.35, y + 0.18, 3.2, 1.1, { twee: 3, rand: 0.08, d: 0.46 });
    for (const [x, w] of [[0.7, 1.2], [3.35, 4.0]]) tilted(M.solar, w, w > 2 ? 0.95 : 1.9, 0.05, x, w > 2 ? 2.85 : 2.5);
  }

  // Achterkant: aanbouw (niet bij de linkerbuur), dakkapel op de hoekhuizen, dakramen, panelen en schoorsteen.
  const glassBack = (x, y, w, h, d, mat) => { box(g, mat, w + 0.16, h + 0.16, 0.05, x, y - 0.08, d); box(g, M.screen, w, h, 0.05, x, y, d + 0.01); box(g, mat, 0.08, h, 0.05, x, y, d + 0.02); };
  if (!left) { box(g, M.brick, 6, 2.85, 2.2, W / 2, 0, 9.78); box(g, M.flatRoof, 6, 0.14, 2.3, W / 2, 2.9, 9.8); box(g, M.white, 6, 0.1, 0.06, W / 2, 2.94, 10.92); }
  if (mid) { glassBack(2.9, 0.02, 4.4, 2.2, 10.89, M.pergola); box(g, M.pergola, 5, 0.17, 0.16, 2.9, 2.48, 10.97); } else { const d = left ? 8.71 : 10.89; glassBack(left ? 1.9 : 3.9, 0.1, 2, 2, d, M.white); box(g, M.white, 0.95, 2.15, 0.06, left ? 4.4 : 1.4, 0, d); }
  box(g, M.dark, 0.32, 0.95, 0.42, end ? 0.32 : 5.38, RIDGE_Y - 0.55, 3.75); solar(g, end ? 4 : 5, end ? 1 : 2); box(g, M.metal, 6, 0.12, 0.14, W / 2, R(BACK) - 0.2, BACK + 0.04);
  if (mid) for (const x of [1.26, 4.45]) { onRoof(g, M.dark, 1.1, 1.2, 0.12, x, 8.15); onRoof(g, M.screen, 0.94, 1.04, 0.14, x, 8.15); } else {
    box(g, M.white, 4.3, 1.75, 1.8, W / 2, 3.75, 7.45); box(g, M.white, 4.7, 0.22, 2.2, W / 2, 5.5, 7.45);
    for (const x of [-1.05, 1.05]) glassBack(W / 2 + x, 4.3, 1.6, 1.0, 8.35, M.white);
  }
}

// Omgeving. t: gereedschap uit garden.js (add, many, pave, winter, bush, shrub). Alles in `next`, dus alleen zichtbaar in de stand Buiten.
export function surroundings(next, M, box, { add, many, pave, winter, bush, shrub }) {
  const G = -0.25, post = (mat, a, b, r = 0.07) => { // balk van punt a naar punt b: [x, y, d]
    const p = new THREE.Vector3(a[0], a[1], -a[2]), q = new THREE.Vector3(b[0], b[1], -b[2]), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 8), mat);
    m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); m.castShadow = true; next.add(m); return m;
  };
  // Kale winterboom: stam, takken en twijgen. bol: dichte ronde kroon op een korte stam.
  const bare = (x, d, h, spread, bol = false) => {
    const top = bol ? h * 0.42 : h * 0.95, main = bol ? 20 : 15, twig = bol ? 9 : 7, o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
    add(new THREE.CylinderGeometry(bol ? 0.07 : 0.03, bol ? 0.1 : 0.1, top, 8), M.bark, x, G + top / 2, d, next);
    const limbs = Array.from({ length: main }, (_, i) => {
      const a = i * 2.4, t = i / main, from = new THREE.Vector3(x, G + (bol ? top - 0.1 : top * (0.38 + t * 0.58)), -d), open = bol ? 0.25 + (i % 5) * 0.27 : 1.0 - t * 0.55;
      return { from, dir: new THREE.Vector3(Math.cos(a) * Math.sin(open), Math.cos(open), Math.sin(a) * Math.sin(open)), len: spread * (bol ? 0.95 : 1.1 - t * 0.6) };
    });
    const place = (mesh, i, from, dir, len, thick) => { o.position.copy(from); o.quaternion.setFromUnitVectors(up, dir); o.scale.set(thick, len, thick); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
    const rod = new THREE.CylinderGeometry(0.4, 1, 1, 4, 1, true).translate(0, 0.5, 0), big = new THREE.InstancedMesh(rod, M.bark, main), fine = new THREE.InstancedMesh(rod, bol ? M.dryTwig : M.bark, main * twig * 3);
    let n = 0;
    limbs.forEach((l, i) => {
      place(big, i, l.from, l.dir, l.len, 0.026);
      for (let j = 0; j < twig; j++) {
        const from = l.from.clone().addScaledVector(l.dir, l.len * (0.3 + 0.7 * (j + 1) / twig)), dir = l.dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.5, rnd() - 0.5).multiplyScalar(1.5)).normalize(), len = l.len * (0.28 + rnd() * 0.2);
        place(fine, n++, from, dir, len, 0.01);
        for (let q = 0; q < 2; q++) place(fine, n++, from.clone().addScaledVector(dir, len * (0.5 + q * 0.35)), dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() * 0.4, rnd() - 0.5).multiplyScalar(1.4)).normalize(), len * 0.6, 0.006);
      }
    });
    big.castShadow = fine.castShadow = true; next.add(big, fine);
    if (SUMMER) many(new THREE.TetrahedronGeometry(bol ? 0.085 : 0.075), M.leaf, main * (bol ? 60 : x === 7.35 ? 26 : 70), (o, i) => { // in blad; de jonge boom voor het huis is ijler, zodat je de voordeur blijft zien
      const l = limbs[i % main], t = 0.25 + rnd() * 0.95, s = spread * (bol ? 0.24 : 0.3); o.position.copy(l.from).addScaledVector(l.dir, l.len * t).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(s * 2)); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.scale.set(1.5, 0.7, 1);
    }, next);
  };

  // --- voortuinen van de buren, stoep en parkeervakken rechts
  const hedge = (...a) => winter(...a.slice(0, 5), a[5] ?? 0.6, next);
  hedge(11.85, -4.1, 11.85, -0.6, 0.95); hedge(12.15, -4.4, 12.75, -4.4, 0.95); hedge(14.15, -4.4, 17.7, -4.4, 0.95); hedge(8.9, -6.95, 18.6, -6.95, 0.8);
  pave(M.flag, 9.7, -4.75, 11.4, -0.35, -0.13, next); pave(M.flag, 12.7, -4.75, 17.8, -0.35, -0.13, next); pave(M.flag, -5.9, -2.2, -0.5, -0.35, -0.13, next); pave(M.flag, -1.75, -4.75, -0.45, -2.2, -0.13, next);
  pave(M.bay, 8.9, -12.3, 18.7, -7.25, -0.12, next); many(new THREE.BoxGeometry(0.1, 0.01, 0.22), M.cap, 50, (o, i) => { o.position.set(8.95 + (i % 5) * 2.42, -0.115, 7.55 + Math.floor(i / 5) * 0.48); }, next, false);
  bare(7.35, -9.6, 6.2, 1.5); bare(-10.6, -9.5, 6.0, 1.5);
  ['rest', 'gft', 'pmd'].forEach((kind, i) => bin(next, M, kind, 6.75 + i * 0.68, -0.12, -3.6));
  bush(8.2, -1.0, 0.8, 0.9, 0.8, M.hedge, next); shrub(7.3, -0.9, 0.7, 1.5, 0.6, M.leaf, -0.2, next);
  // Linkerbuur: haag om de hoek en pluimgras.
  hedge(-7.9, -4.4, -6.3, -4.4, 0.95); hedge(-7.9, -4.1, -7.9, 9.5, 0.95); hedge(-8.2, -6.95, -6.4, -6.95, 0.8);
  for (const [x, d, s] of [[-6.3, -1.2, 1.15], [-6.7, -2.3, 0.95], [-7.0, 0.3, 0.9]]) { // pol pluimgras: halmen vanuit het hart, pluimen aan de top
    const tip = Array.from({ length: 170 }, () => { const a = rnd() * 6.28, lean = Math.sqrt(rnd()) * 0.62, len = s * (1.25 + rnd() * 0.45); return { a, lean, len }; });
    many(new THREE.CylinderGeometry(0.004, 0.011, 1, 3).translate(0, 0.5, 0), M.straw, 170, (o, i) => { const { a, lean, len } = tip[i]; o.position.set(x, G, -d); o.rotation.set(0, -a, -lean, 'YXZ'); o.scale.set(1, len, 1); }, next);
    many(new THREE.ConeGeometry(0.05, 0.5, 5).translate(0, 0.2, 0), M.plume, 170, (o, i) => { const { a, lean, len } = tip[i]; o.position.set(x + Math.cos(a) * Math.sin(lean) * len, G + Math.cos(lean) * len, -d + Math.sin(a) * Math.sin(lean) * len); o.rotation.set(0, -a, -lean - 0.45, 'YXZ'); o.scale.setScalar(s); }, next);
  }
  bush(-2.9, -1.3, 1.5, 1.2, 0.8, M.hedge, next); for (const x of [-4.4, -2.6]) { add(new THREE.CylinderGeometry(0.018, 0.025, 1, 6), M.bark, x, 0.25, -3.3, next); shrub(x, -3.3, 0.85, 0.85, 0.85, M.leaf, 0.7, next); }
  // Het witte huis achter de speeltuin: donker pannendak met zonnepanelen, nok evenwijdig aan de heg.
  { const h = new THREE.Group(); h.position.set(-37.5, 0, -4); next.add(h); const w = 9, L = 13, e = 2.7, top = 7.6, a = Math.atan2(top - e, w / 2), len = Math.hypot(w / 2, top - e) + 0.5;
    const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[-w / 2, G], [w / 2, G], [w / 2, e], [0, top - 0.1], [-w / 2, e]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: L, bevelEnabled: false }), M.white); gable.position.z = -L / 2; gable.castShadow = true; h.add(gable);
    for (const k of [-1, 1]) { const roof = new THREE.Group(); roof.position.set(k * w / 4, (e + top) / 2, 0); roof.rotation.z = -k * a; h.add(roof); box(roof, M.roof, len, 0.14, L + 0.5, 0, 0, 0); if (k > 0) { box(roof, M.solar, 2.9, 0.05, 4.4, -0.6, 0.15, -1.9); box(roof, M.solar, 1.8, 0.05, 2.4, -1.1, 0.15, 3.6); for (const z of [1.3, 5.6]) { box(roof, M.white, 1.15, 0.06, 0.85, 0.6, 0.15, z); box(roof, M.screen, 0.95, 0.08, 0.66, 0.6, 0.15, z); } } }
    for (const z of [-3, 1.5]) box(h, M.screen, 0.05, 1.3, 1.8, w / 2 + 0.01, 0.8, z); for (const x of [-2, 1.6]) box(h, M.screen, 1.4, 1.5, 0.05, x, 0.6, -L / 2 - 0.01); box(h, M.screen, 1.2, 1.2, 0.05, 0, 3.8, -L / 2 - 0.01); }
  pave(M.paving, -46, -6.5, -22, -4.75, -0.12, next);

  // --- rechts: oprit, grind, bolbomen, schutting met poort en de garage ernaast
  pave(M.paving, 18.9, -12.3, 26.4, -6.5, -0.121, next); pave(M.gravel, 17.95, -4.75, 23.2, 10.6, -0.14, next);
  for (const d of [-0.6, 3.0, 6.6]) bare(22.5, d, 4.4, 1.55, true);
  hedge(23.4, -4.3, 23.4, -0.9, 0.85); hedge(23.4, 1.0, 23.4, 8.5, 0.85);
  for (let i = 0; i < 4; i++) { box(next, M.planksUp, 1.2, 1.9, 0.05, 18.55 + i * 1.3, -0.2, 10.7); box(next, M.pergola, 0.1, 2.05, 0.1, 17.95 + i * 1.3 + 1.25, -0.24, 10.7); }
  bin(next, M, 'gft', 21.2, -0.12, 10.1);
  pave(M.paving, 23.9, -6.5, 33.5, 3.4, -0.13, next); box(next, M.brick, 7.6, 2.75, 6.5, 30, -0.2, 6.8); box(next, M.cap, 7.8, 0.2, 6.7, 30, 2.5, 6.8); box(next, M.flatRoof, 7.5, 0.03, 6.4, 30, 2.7, 6.8);
  for (const s of [-1, 1]) box(next, M.shedDoor, 1.45, 2.2, 0.06, 30.6 + s * 0.74, -0.12, 3.52); hedge(24.6, 2.4, 28.0, 2.4, 0.8);

  // --- links: tegelpad langs het hoekhuis en daarnaast de speeltuin
  pave(M.paving, -9.75, -4.75, -8.3, 17, -0.14, next); hedge(-10.15, -4.2, -10.15, 17, 0.85);
  for (let i = 0; i < 11; i++) box(next, M.black, 0.02, 1.4, 0.02, -9.7 + i * 0.14, -0.15, 11.5); for (const y of [0.05, 1.2]) box(next, M.black, 1.45, 0.03, 0.03, -9.0, y, 11.5);
  // Draaischijf op een rubberen rond.
  const cx = -14.6, cd = -0.6, wood = M.playWood;
  add(new THREE.CylinderGeometry(1.75, 1.75, 0.03, 40), M.rubber, cx, G + 0.03, cd, next); add(new THREE.CylinderGeometry(0.85, 0.85, 0.07, 32), M.flag, cx, G + 0.13, cd, next); add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24), M.metal, cx, 0.86, cd, next);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; post(wood, [cx + Math.cos(a) * 0.62, G + 0.15, cd + Math.sin(a) * 0.62], [cx + Math.cos(a) * 0.14, 0.85, cd + Math.sin(a) * 0.14], 0.075); }
  // Klimtoestel met touwen.
  const kx = -18.2, kd = 6.6, pts = [[-1.2, -0.9], [0.1, -1.1], [1.25, -0.6], [1.0, 0.9], [-0.2, 1.1], [-1.3, 0.7]].map(([x, d]) => [kx + x, kd + d]);
  pave(M.rubberGreen, kx - 2.5, kd - 2.3, kx + 2.5, kd + 2.3, -0.235, next);
  pts.forEach(([x, d], i) => {
    const [x2, d2] = pts[(i + 1) % 6]; post(wood, [x, G, d], [x, 1.95, d], 0.09); post(wood, [x, 1.95, d], [x2, 1.95, d2], 0.1);
    if (i % 2) post(wood, [x, 0.7, d], [x2, 1.1, d2], 0.055); else { for (const y of [0.35, 0.8, 1.25, 1.65]) post(M.black, [x, y, d], [x2, y, d2], 0.012); for (const t of [0.25, 0.5, 0.75]) post(M.black, [x + (x2 - x) * t, G + 0.2, d + (d2 - d) * t], [x + (x2 - x) * t, 1.9, d + (d2 - d) * t], 0.012); }
  });
  // Schommel, wip, evenwichtsbalken en rekstok.
  const sx = -21.6, sd = 14.2; for (const x of [sx - 1.9, sx + 1.9]) for (const s of [-1, 1]) post(wood, [x + (x < sx ? -0.2 : 0.2), G, sd + s * 1.1], [x, 2.6, sd - s * 0.26], 0.08); post(wood, [sx - 2.1, 2.25, sd], [sx + 2.1, 2.25, sd], 0.08);
  for (const x of [sx - 0.85, sx + 0.85]) { for (const s of [-0.22, 0.22]) post(M.metal, [x + s, 0.3, sd], [x + s, 2.2, sd], 0.01); box(next, M.black, 0.5, 0.04, 0.2, x, 0.27, sd); }
  post(wood, [-27, 0.0, 9.6], [-23.2, 0.5, 10.4], 0.11); post(wood, [-25.1, G, 9.6], [-25.1, G, 10.4], 0.22); for (const [x, y, d] of [[-26.6, 0.05, 9.7], [-23.6, 0.45, 10.32]]) post(M.metal, [x, y, d], [x, y + 0.5, d], 0.02);
  post(wood, [-12.4, G + 0.1, 4.0], [-14.2, G + 0.12, 5.0], 0.12); post(wood, [-13.6, G + 0.28, 4.3], [-13.0, G + 0.12, 6.2], 0.11);
  for (const [x, h] of [[-13.8, 0.95], [-12.7, 0.95], [-11.6, 0.65]]) post(wood, [x, G, 11.4], [x, h, 11.4], 0.07); post(M.metal, [-13.8, 0.85, 11.4], [-12.7, 0.85, 11.4], 0.02); post(M.metal, [-12.7, 0.55, 11.4], [-11.6, 0.55, 11.4], 0.02);
  // Bank en afvalbak bij de stoep, bomen, hagen en het hek langs het veld.
  box(next, M.pergola, 0.55, 0.95, 0.5, -11.7, G + 0.1, -3.3); box(next, M.pergola, 0.45, 0.05, 1.5, -11.6, 0.2, -1.6); box(next, M.pergola, 0.05, 0.4, 1.5, -11.85, 0.3, -1.6); for (const d of [-2.2, -1.0]) box(next, M.metal, 0.4, 0.42, 0.05, -11.62, G, d);
  bare(-22.8, 0.4, 7.0, 2.3); bare(-26.4, 15.6, 5.6, 1.7); bare(-13.2, 16.6, 5.6, 1.7); shrub(-27.4, 13.2, 2.6, 2.6, 2.2, SUMMER ? M.hedge : M.dryTwig, -0.2, next);
  for (let d = -3.6; d < 13; d += 1.15) bush(-29.2, d, 1.0, 1.75, 1.22, M.hedge, next); many(new THREE.TetrahedronGeometry(0.075), M.ivy, 900, (o) => { o.position.set(-28.68 + rnd() * 0.08 - 0.02, -0.2 + rnd() * 1.75, 4 - rnd() * 17); o.rotation.set(rnd() * 6, rnd() * 6, 0); }, next);
  for (let x = -29; x <= -10; x += 1.9) post(wood, [x, G, 18.6], [x, 0.85, 18.6], 0.055); for (const y of [0.3, 0.68]) post(wood, [-29, y, 18.6], [-10, y, 18.6], 0.04);
}

// Vaste losse onderdelen samenvoegen per materiaal: veel minder tekenopdrachten.
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), sets = new Map(), done = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material) || o.material.transparent) return;
    let p = o; while (p && p !== group && !p.userData.apart) p = p.parent; if (p !== group) return; // blijft los, om te kunnen verbergen
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.applyMatrix4(inv.clone().multiply(o.matrixWorld)); geo.morphAttributes = {}; geo.clearGroups();
    const key = `${o.material.uuid}${o.castShadow}`; if (!sets.has(key)) sets.set(key, { mat: o.material, cast: o.castShadow, list: [] }); sets.get(key).list.push(geo); done.push(o);
  });
  for (const o of done) { o.removeFromParent(); o.geometry.dispose(); }
  for (const { mat, cast, list } of sets.values()) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); for (const x of list) x.dispose(); }
}
