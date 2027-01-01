// Achtertuin van de buren op de hoek, naast de speeltuin, naar foto's: hagen van beuk en klimop, leibomen, siergras, containers, vlonder en palenrij.
// Hier geen rnd() uit textures.js: dat is één vaste reeks, waar onze eigen winterplanten van afhangen.
import * as THREE from 'three';
import { SUMMER } from './season.js';
import { bin } from './bins.js';
import { groundY } from './bank.js';

const TAU = Math.PI * 2, Y = -0.12, G = -0.25;

export const onDock = (x, d) => x > -3.1 && x < -0.1 && d > 26.05 && d < 28.3; // hier groeit geen riet

export function cornerGarden(next, M, box, { add, many, pave }) {
  let seed = 4625; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = new THREE.Group(); g.name = 'hoektuin'; next.add(g);
  const flat = (color, roughness = 1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra }), v = (x, y, d) => new THREE.Vector3(x, y, -d);
  const deck = flat('#6f696c', 0.85), deckDark = flat('#5f595d', 0.85), post = flat('#9a8b77'), white = flat('#dfe2e2', 0.6), lamp = flat('#d9d3b4', 0.5), slab = flat('#5d5856', 0.95), lounge = flat('#b9bbb8', 0.7), loungeDark = flat('#85898a', 0.7), frost = flat('#5f6a6c', 0.35), stake = flat('#8a8450');
  const green = flat(SUMMER ? '#3f7a2e' : '#3f6a2b'), greenLight = flat(SUMMER ? '#5d9640' : '#567f36'), core = flat('#243318'), beechCore = flat(SUMMER ? '#2c4420' : '#4c2a1b'), beechLight = flat(SUMMER ? '#5f8c42' : '#94593a'), ivyLight = flat('#4d6e3a');
  const blade = flat(SUMMER ? '#7f9c40' : '#aba04c'), dry = flat(SUMMER ? '#a59a58' : '#a0744a'), dogwood = flat('#7c3f38');
  const rod = (mat, a, b, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), mat); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; g.add(m); };

  // --- strak gesnoeide haag: donkere kern met blaadjes op de zijkanten en bovenop
  const hedge = (x0, d0, x1, d1, h, dark, mats, density = 170) => {
    const w = x1 - x0, l = d1 - d0; box(g, dark, w - 0.08, h - 0.04, l - 0.08, (x0 + x1) / 2, G, (d0 + d1) / 2);
    const sides = [[w * l, 0], [w * h, 1], [w * h, 2], [l * h, 3], [l * h, 4]], area = sides.reduce((n, s) => n + s[0], 0);
    for (const [mat, part] of mats) many(new THREE.TetrahedronGeometry(0.06), mat, Math.round(area * density * part), (o) => {
      let t = rand() * area, k = 0; while (k < 4 && t > sides[k][0]) t -= sides[k++][0];
      const a = rand(), b = rand(), out = (rand() - 0.5) * 0.07, x = k === 3 ? x0 + out : k === 4 ? x1 + out : x0 + a * w, d = k === 1 ? d0 + out : k === 2 ? d1 + out : d0 + (k === 0 ? b : a) * l;
      o.position.set(x, k === 0 ? G + h + out : G + b * h, -d); o.rotation.set(rand() * 6, rand() * 6, 0); o.scale.set(1.4, 0.7, 1).multiplyScalar(0.75 + rand() * 0.6);
    }, g);
  };
  const beech = [[M.beech, 0.6], [beechLight, 0.4]], ivy = [[M.ivy, 0.7], [ivyLight, 0.3]], box1 = [[green, 0.65], [greenLight, 0.35]];
  hedge(-6.55, 12.6, -6.05, 16.2, 1.75, beechCore, beech); hedge(-6.55, 16.2, -6.1, 19.6, 1.7, core, ivy); hedge(-6.55, 19.6, -6.05, 22.2, 1.85, beechCore, beech); hedge(-6.55, 22.2, -6.1, 23.7, 1.9, core, ivy); hedge(-6.5, 23.7, -6.15, 24.2, 1.1, core, ivy);
  hedge(-3.3, 17.3, -1.9, 18.7, 1.2, core, box1, 230); hedge(-3.6, 12.7, -2.3, 14.0, 1.15, core, box1, 230);
  for (const [d, w, h] of [[21.05, 0.3, 1.78], [21.5, 0.24, 1.8], [21.76, 0.24, 1.76]]) box(g, post, 0.07, h, w, -5.92, G, d); // eiken planken voor de beukenhaag

  // --- donkere tegels langs de schuur, en treden naar de vlonder
  pave(M.darkTile, -3.05, 18.75, -1.4, 22.05, Y, g); for (let i = 0; i < 6; i++) { const d = 23.72 + i * 0.44; box(g, slab, 1.0, 0.08, 0.32, -2.6, groundY(d) - 0.04, d); }

  // --- schuurdeur met matglas en stopcontacten, klinkerpad langs de schutting
  box(g, M.shedDoor, 0.05, 2.15, 0.94, -1.42, -0.15, 19.6); box(g, frost, 0.02, 1.2, 0.62, -1.45, 0.7, 19.6); for (let i = 0; i < 4; i++) box(g, white, 0.012, 0.012, 0.7, -1.447, 0.02 + i * 0.13, 19.6); box(g, M.metal, 0.06, 0.03, 0.13, -1.47, 0.85, 19.22); for (const s of [0, 0.09, 0.18]) box(g, white, 0.03, 0.08, 0.08, -1.42, 0.45, 18.92 - s * 0.9);
  pave(M.street, -1.5, 12.35, -0.75, 18.62, Y - 0.02, g);
  // --- terras met lichtgrijze loungebank, tafel en een ronde tafel onder een hoes
  pave(M.darkTile, -5.9, 8.75, -0.3, 12.3, Y, g);
  const seat = (x, d, w, l, back) => { box(g, lounge, w, 0.07, l, x, 0.2, d); for (const a of [-1, 1]) for (const b of [-1, 1]) box(g, loungeDark, 0.06, 0.32, 0.06, x + a * (w / 2 - 0.08), Y, d + b * (l / 2 - 0.08)); for (const y of [0.42, 0.6]) if (back === 'd') box(g, lounge, w, 0.07, 0.04, x, y, d + l / 2); else box(g, lounge, 0.04, 0.07, l, x - w / 2, y, d); for (const k of [-1, 1]) if (back === 'd') box(g, loungeDark, 0.05, 0.5, 0.05, x + k * (w / 2 - 0.1), 0.2, d + l / 2); else box(g, loungeDark, 0.05, 0.5, 0.05, x - w / 2, 0.2, d + k * (l / 2 - 0.1)); };
  seat(-3.95, 11.75, 2.9, 0.75, 'd'); seat(-5.35, 10.5, 0.75, 1.75, 'x'); box(g, lounge, 1.3, 0.06, 0.75, -3.7, 0.18, 10.5); for (const a of [-0.58, 0.58]) for (const b of [-0.3, 0.3]) box(g, loungeDark, 0.06, 0.3, 0.06, -3.7 + a, Y, 10.5 + b);
  add(new THREE.CylinderGeometry(0.62, 0.68, 0.72, 28), M.cover, -1.25, Y + 0.36, 10.1, g); add(new THREE.CylinderGeometry(0.55, 0.62, 0.05, 28), M.cover, -1.25, Y + 0.745, 10.1, g);

  // --- siergras: losse halmen die uit een pol waaieren
  const tuft = (list, mat, per, h) => many(new THREE.CylinderGeometry(0.002, 0.009, 1, 3, 1, true).translate(0, 0.5, 0), mat, list.length * per, (o, i) => {
    const [x, d, s] = list[Math.floor(i / per)], a = rand() * TAU, r = Math.sqrt(rand()) * 0.16; o.position.set(x + Math.cos(a) * r, groundY(d), -d + Math.sin(a) * r); o.rotation.set(0, -a, -(0.08 + rand() * 0.6), 'YXZ'); o.scale.set(1.3, h * s * (0.6 + rand() * 0.6), 1.3);
  }, g);
  const border = Array.from({ length: 26 }, (_, i) => [-5.65 + (rand() - 0.5) * 0.35, 13.6 + i * 0.265, 0.85 + rand() * 0.4]); tuft(border, M.straw, 46, 0.62);
  const free = (x, d) => !(x > -3.4 && x < -2.15 && d < 26.4) && !(x > -3.25 && x < 0.0 && d > 26.0), spots = [];
  for (let x = -5.9; x < 0.75; x += 0.3) for (let d = 23.75; d < 26.1; d += 0.3) { const a = x + (rand() - 0.5) * 0.2, b = d + (rand() - 0.5) * 0.2; if (free(a, b)) spots.push([a, b, 0.75 + rand() * 0.5]); }
  tuft(spots.filter((s) => s[1] < 25), blade, 38, 0.6); tuft(spots.filter((s) => s[1] >= 25), dry, 38, 0.55);
  many(new THREE.CylinderGeometry(0.005, 0.014, 1, 4).translate(0, 0.5, 0), dogwood, 190, (o) => { o.position.set(-9.6 + rand() * 2.9, 0, -(24.6 + rand() * 1.2)); o.position.y = groundY(-o.position.z); o.rotation.set(rand() * 0.6 - 0.3, 0, rand() * 0.6 - 0.3); o.scale.y = 0.7 + rand() * 0.6; }, g); // rode kornoelje achter de klimop

  // --- leibomen: stam met twee steunpalen en takken in een plat raster
  for (const d of [15.4, 18.3]) {
    const x = -5.55; rod(M.bark, v(x, G, d), v(x, 2.9, d), 0.04); for (const s of [-0.16, 0.16]) rod(stake, v(x, G, d + s * 1.25), v(x, 1.0, d + s * 1.25), 0.045); box(g, M.black, 0.03, 0.06, 0.4, x, 0.82, d);
    for (let i = 0; i < 6; i++) rod(M.playWood, v(x + 0.02, 1.7, d - 0.8 + i * 0.32), v(x + 0.02, 2.95, d - 0.8 + i * 0.32), 0.008); // bamboe raamwerk
    for (const y of [1.75, 2.15, 2.55, 2.88]) rod(M.bark, v(x, y, d - 0.85), v(x, y, d + 0.85), 0.018);
    many(new THREE.CylinderGeometry(0.003, 0.009, 1, 4).translate(0, 0.5, 0), M.bark, 170, (o, i) => { o.position.set(x, [1.75, 2.15, 2.55, 2.88][i % 4], -(d - 0.85 + rand() * 1.7)); o.rotation.set((rand() - 0.5) * 1.3, 0, (rand() - 0.5) * 1.2); o.scale.y = 0.22 + rand() * 0.3; }, g);
    if (SUMMER) many(new THREE.TetrahedronGeometry(0.08), M.leaf, 900, (o) => { o.position.set(x + (rand() - 0.5) * 0.5, 1.6 + rand() * 1.6, -(d - 0.95 + rand() * 1.9)); o.rotation.set(rand() * 6, rand() * 6, 0); o.scale.set(1.5, 0.7, 1); }, g);
  }

  // --- achter de schuur: drie containers, regenpijp, rooster en buitenlamp. Zonder huisnummer.
  const W = 22.05; rod(white, v(0.74, -0.1, W + 0.07), v(0.74, 2.5, W + 0.07), 0.045); box(g, white, 0.26, 0.2, 0.03, 0.42, 1.85, W + 0.01); for (let i = 0; i < 4; i++) box(g, M.metal, 0.2, 0.012, 0.01, 0.42, 1.885 + i * 0.04, W + 0.028); box(g, lamp, 0.26, 0.14, 0.1, -1.1, 1.55, W + 0.05);
  ['gft', 'pmd', 'rest'].forEach((kind, i) => bin(g, M, kind, 0.4 - i * 0.65, Y, W + 0.5, Math.PI));

  // --- vlonder aan het water en de palenrij tussen hun tuin en de onze
  box(g, deckDark, 2.86, 0.1, 1.9, -1.6, -0.46, 27.15); for (const x of [-2.9, -1.6, -0.3]) for (const d of [26.4, 28.0]) box(g, M.playWood, 0.1, 0.7, 0.1, x, -1.1, d); for (let i = 0; i < 20; i++) box(g, i % 2 ? deck : deckDark, 0.132, 0.03, 1.94, -2.96 + i * 0.143, -0.36, 27.15);
  for (let i = 0; i < 10; i++) { const h = 1.18 - i * 0.045, m = add(new THREE.CylinderGeometry(0.075, 0.08, h, 12), post, 0.93, groundY(23.6 + i * 0.215) + h / 2, 23.6 + i * 0.215, g); m.rotation.set((rand() - 0.5) * 0.06, rand() * 3, (rand() - 0.5) * 0.06); }
  for (const x of [0.55, 0.2]) box(g, M.concrete, 0.3, 0.05, 0.3, x, -0.27, 23.75);

  // --- zwart gaashek dat naar de sloot afloopt
  const line = [[24.15, 0.75], [26.0, 0.53], [27.9, 0.12]]; line.forEach(([d, y]) => box(g, M.black, 0.05, y + 0.95, 0.05, -6.25, -0.9, d)); for (let i = 1; i < 3; i++) rod(M.black, v(-6.25, line[i - 1][1], line[i - 1][0]), v(-6.25, line[i][1], line[i][0]), 0.02);
  { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); for (const [a, b, e, f] of [[0, 0, 64, 64], [64, 0, 0, 64]]) { c.moveTo(a, b); c.lineTo(e, f); } c.stroke(); const map = new THREE.CanvasTexture(cv); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
    const pos = [], uv = [], put = (d, y) => { pos.push(-6.25, y, -d); uv.push(d * 14, y * 14); }; for (let i = 1; i < 3; i++) { const [[a, ya], [b, yb]] = [line[i - 1], line[i]]; put(a, ya - 0.95); put(b, yb - 0.95); put(b, yb); put(a, ya - 0.95); put(b, yb); put(a, ya); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals(); const mesh = new THREE.Mesh(geo, flat('#1b1c1e', 1, { alphaMap: map, transparent: true, depthWrite: false, side: THREE.DoubleSide })); mesh.name = 'gaas'; g.add(mesh); }
  return g;
}
