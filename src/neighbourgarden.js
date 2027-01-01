// Achtertuin van de buren direct naast ons (kant van de witte Tesla), naar foto's: eettafel, kunstgras, borders, pergola, schuur, trampoline en hek.
// Hier geen rnd() uit textures.js: dat is één vaste reeks, waar onze eigen winterplanten van afhangen.
import * as THREE from 'three';
import { SUMMER } from './season.js';
import { END } from './bank.js';

const TAU = Math.PI * 2, Y = -0.12;

export function neighbourGarden(next, M, box, { add, many, pave }) {
  let seed = 20261225; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = new THREE.Group(); g.name = 'burentuin'; next.add(g);
  const flat = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra }), v = (x, y, d) => new THREE.Vector3(x, y, -d);
  const rattan = flat('#cdb07f'), leg = flat('#e6e0d3', 0.6), hood = flat('#1b1c1f', 0.65), canvas = flat('#a39c84', 1), pad = flat('#3a4149', 0.8), foam = flat('#b9bfc6', 0.55), white = flat('#e9eae8', 0.6), crate = flat('#8f7f63', 1), kid = flat('#c9cf6a', 0.6), green = SUMMER ? M.leaf : flat('#5d7f3c', 1);
  const rod = (mat, a, b, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), mat); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; g.add(m); return m; };
  const beam = (mat, a, b, w, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, a.distanceTo(b)), mat); m.position.copy(a).lerp(b, 0.5); m.lookAt(b.clone()); m.castShadow = m.receiveShadow = true; g.add(m); };
  const cord = (mat, pts, r = 0.006) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 5), mat); g.add(m); };

  // --- grond: donkere tegels, kunstgras in het midden, borders langs beide schuttingen
  pave(M.darkTile, 5.95, 10.3, 11.85, END, Y, g); pave(M.turf, 7.15, 13.5, 10.15, 17.35, Y + 0.025, g);
  pave(M.earth, 5.95, 13.3, 6.65, 18.2, Y + 0.02, g); pave(M.earth, 10.95, 11.9, 11.8, 16.2, Y + 0.02, g);

  // --- struiken: blaadjes in een bolvorm, met takken eronder
  const shrub = (x, d, w, h, deep, mat, y = -0.12) => {
    many(new THREE.TetrahedronGeometry(0.055), mat, Math.round(130 + 420 * w * h * deep + 160 * h), (o) => { const a = rand() * TAU, u = rand() * 2 - 1, r = 0.5 * Math.cbrt(0.25 + rand() * 0.75), s = Math.sqrt(1 - u * u); o.position.set(x + r * Math.cos(a) * s * w, y + h * (0.5 + r * u), -d + r * Math.sin(a) * s * deep); o.rotation.set(rand() * 6, rand() * 6, 0); o.scale.set(1.5, 0.7, 1).multiplyScalar(0.7 + rand() * 0.8); }, g);
    many(new THREE.CylinderGeometry(0.006, 0.012, h * 0.8, 4), M.bark, 5, (o, i) => { o.position.set(x + (i - 2) * w * 0.09, y + h * 0.38, -d); o.rotation.z = (2 - i) * 0.12; }, g);
  };
  // Hortensia: stelen met uitgebloeide bruine bollen, in de zomer blad en bloemen.
  const bloom = flat(SUMMER ? '#c793b4' : '#7d573d', 1);
  const hydrangea = (x, d, w, h) => {
    const heads = Array.from({ length: 34 }, () => { const a = rand() * TAU, r = Math.sqrt(rand()); return [x + Math.cos(a) * r * w / 2, h * (0.45 + 0.55 * rand()) * (1 - r * 0.25), d + Math.sin(a) * r * w / 2, 0.075 + rand() * 0.05]; });
    many(new THREE.TetrahedronGeometry(0.03), bloom, 34 * 48, (o, i) => { const [a, b, c, s] = heads[i % 34], t = rand() * TAU, u = rand() * 1.7 - 0.7, r = Math.sqrt(Math.max(0, 1 - u * u)); o.position.set(a + Math.cos(t) * r * s, Y + b + u * s * 0.7, -c + Math.sin(t) * r * s); o.rotation.set(rand() * 6, rand() * 6, 0); o.scale.set(1.4, 0.7, 1.2); }, g); // elke bol: losse bloemblaadjes
    const up = new THREE.Vector3(0, 1, 0), foot = v(x, Y, d); many(new THREE.CylinderGeometry(0.005, 0.008, 1, 4).translate(0, 0.5, 0), M.bark, 34, (o, i) => { const [a, b, c] = heads[i], q = v(a, Y + b, c).sub(foot); o.position.copy(foot); o.scale.set(1, q.length(), 1); o.quaternion.setFromUnitVectors(up, q.normalize()); }, g);
    if (SUMMER) shrub(x, d, w, h * 0.85, w, M.leaf);
  };
  shrub(11.3, 12.55, 0.95, 1.15, 1.25, green); hydrangea(11.3, 13.5, 0.85, 1.15); shrub(11.35, 14.25, 0.75, 0.95, 0.85, green); hydrangea(11.25, 15.05, 1.0, 1.2); shrub(11.5, 15.85, 0.55, 0.75, 0.6, green);
  many(new THREE.CylinderGeometry(0.004, 0.01, 1.7, 4), M.bark, 14, (o, i) => { o.position.set(11.55 + rand() * 0.15, 0.75, -(12.9 + i * 0.24)); o.rotation.z = rand() * 0.3 - 0.15; o.rotation.x = rand() * 0.3 - 0.15; }, g); // kale takken voor de schutting
  // Onze kant: struik met rode besjes en klimop over de schutting.
  shrub(6.4, 16.6, 0.85, 1.15, 1.3, green); shrub(6.35, 15.2, 0.7, 0.75, 1.1, green); shrub(6.4, 14.0, 0.6, 0.55, 0.9, M.ivy); shrub(6.35, 17.9, 0.5, 0.4, 0.6, M.dark, -0.1);
  many(new THREE.IcosahedronGeometry(0.02, 0), M.red, 46, (o) => { o.position.set(6.75 + rand() * 0.14, 0.05 + rand() * 0.8, -(16.1 + rand() * 1.1)); }, g, false);
  for (const [d, n, h] of [[13.3, 420, 1.9], [17.3, 420, 1.9]]) many(new THREE.TetrahedronGeometry(0.085), M.ivy, n, (o) => { o.position.set(5.98 + rand() * 0.14, -0.1 + rand() * h, -d + rand() * 1.5 - 0.75); o.rotation.set(rand() * 6, rand() * 6, 0); o.scale.setScalar(0.7 + rand() * 0.8); }, g);

  // --- schutting aan de andere kant: vier houten schermen tussen betonpalen, en de schuur van het hoekhuis erachter
  for (let i = 0; i <= 4; i++) box(g, M.concrete, 0.1, 1.95, 0.1, 11.9, -0.24, 11 + i * 1.9); for (let i = 0; i < 4; i++) box(g, M.planksUp, 0.05, 1.85, 1.8, 11.9, -0.2, 11.95 + i * 1.9);
  box(g, M.shedWood, 2.6, 2.35, 2.6, 13.35, -0.22, 18.6); box(g, M.playWood, 2.7, 0.3, 2.7, 13.35, 2.1, 18.6); box(g, M.flatRoof, 2.6, 0.04, 2.6, 13.35, 2.4, 18.6); for (const d of [17.28, 19.92]) box(g, M.playWood, 0.12, 2.35, 0.12, 12.03, -0.22, d);

  // Lampsnoer langs die schutting, en op de gevel twee lampen en een witte camera.
  { const pts = [], spots = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) pts.push(v(11.82, 1.62 - 0.36 * (k / 8) * (1 - k / 8), 11.05 + (i + k / 8) * 1.9)); pts.push(v(11.82, 1.62, 18.65)); cord(M.black, pts, 0.007); for (let i = 1; i < pts.length; i += 2) spots.push(pts[i]);
    many(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 8), M.black, spots.length, (o, i) => { o.position.copy(spots[i]); o.position.y -= 0.03; }, g, false); many(new THREE.SphereGeometry(0.034, 10, 8), M.ceramic, spots.length, (o, i) => { o.position.copy(spots[i]); o.position.y -= 0.085; }, g, false); }
  for (const x of [6.25, 11.6]) for (const y of [1.78, 1.88]) box(g, M.pergola, 0.12, 0.08, 0.12, x, y, 10.95);
  add(new THREE.SphereGeometry(0.055, 16, 12), M.ceramic, 6.3, 2.38, 10.98, g); add(new THREE.SphereGeometry(0.025, 10, 8), M.black, 6.3, 2.37, 11.022, g);

  // --- terras: ovale eettafel met zes gevlochten stoelen, werktafel en een kindertafeltje
  const T = { x: 8.35, d: 12.45 }, top = add(new THREE.CylinderGeometry(1, 1, 0.045, 48), M.oak, T.x, Y + 0.75, T.d, g); top.scale.set(1.08, 1, 0.5);
  for (const s of [-1, 1]) { rod(leg, v(T.x - 0.55, Y + 0.02, T.d + s * 0.3), v(T.x + 0.55, Y + 0.7, T.d - s * 0.18), 0.04); rod(leg, v(T.x + 0.55, Y + 0.02, T.d + s * 0.3), v(T.x - 0.55, Y + 0.7, T.d - s * 0.18), 0.04); }
  const chair = (x, d, turn) => { // rug naar -z in eigen maten; turn draait hem naar de tafel
    const c = new THREE.Group(); c.position.set(x, Y, -d); c.rotation.y = turn; g.add(c); const put = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; c.add(m); return m; };
    put(new THREE.CylinderGeometry(0.25, 0.22, 0.05, 20), rattan, 0, 0.44, 0); put(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 20), M.linen, 0, 0.48, 0.01);
    for (let i = 0; i < 6; i++) { const r = put(new THREE.TorusGeometry(0.27 + i * 0.007, i === 5 ? 0.02 : 0.012, 6, 22, Math.PI * (i > 3 ? 0.92 : 1.12)), rattan, 0, 0.48 + i * 0.068, 0); r.rotation.set(Math.PI / 2, 0, Math.PI * (i > 3 ? 1.04 : 0.94)); }
    for (let i = 0; i < 13; i++) { const a = Math.PI * (1.0 + i / 12), s = Math.cos(a), t = Math.sin(a); const m = put(new THREE.CylinderGeometry(0.007, 0.007, 0.38, 4), rattan, s * 0.285, 0.65, t * 0.285); m.rotation.z = -s * 0.08; }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const l = put(new THREE.CylinderGeometry(0.014, 0.011, 0.45, 8), leg, a * 0.2, 0.22, b * 0.19); l.rotation.set(-b * 0.12, 0, a * 0.12); }
  };
  chair(T.x - 0.5, T.d + 0.78, Math.PI + 0.12); chair(T.x + 0.45, T.d + 0.8, Math.PI - 0.1); chair(T.x - 0.45, T.d - 0.78, 0.1); chair(T.x + 0.5, T.d - 0.78, -0.12); chair(T.x - 1.35, T.d + 0.05, Math.PI / 2 - 0.1); chair(T.x + 1.35, T.d, -Math.PI / 2 + 0.15);
  box(g, crate, 0.5, 0.05, 1.0, 11.35, Y + 0.78, 11.6); box(g, crate, 0.45, 0.04, 0.95, 11.35, Y + 0.2, 11.6); for (const a of [-0.2, 0.2]) for (const b of [-0.45, 0.45]) box(g, crate, 0.06, 0.8, 0.06, 11.35 + a, Y, 11.6 + b);
  box(g, kid, 0.75, 0.05, 0.55, 7.0, Y + 0.45, 13.75); for (const a of [-0.3, 0.3]) for (const b of [-0.2, 0.2]) add(new THREE.CylinderGeometry(0.035, 0.05, 0.46, 12), kid, 7.0 + a, Y + 0.23, 13.75 + b, g); box(g, kid, 0.3, 0.05, 0.3, 7.65, Y + 0.02, 13.8); box(g, kid, 0.05, 0.3, 0.3, 7.48, Y + 0.02, 13.8);

  // --- langs de schutting: twee bakken, barbecue onder een zwarte hoes, dichte parasol en de warmtepomp
  for (const [x, d] of [[11.35, 16.45], [11.0, 16.95]]) { for (const s of [-1, 1]) { box(g, crate, 0.5, 0.32, 0.03, x, Y + 0.08, d + s * 0.24); box(g, crate, 0.03, 0.32, 0.46, x + s * 0.235, Y + 0.08, d); } box(g, M.earth, 0.44, 0.2, 0.44, x, Y + 0.08, d); }
  { const geo = new THREE.BoxGeometry(0.72, 1.08, 1.05, 6, 8, 8), p = geo.attributes.position; // hoes met plooien, onderaan ruimer en met een schuine kant
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (0.5 - y) * 0.1 + 0.03 * Math.sin(z * 17 + x * 13) * (0.6 - y); p.setXYZ(i, x * k, y - Math.max(0, y - 0.2) * Math.max(0, Math.abs(z) - 0.25) * 1.2, z * k); } geo.computeVertexNormals(); add(geo, hood, 11.15, Y + 0.58, 17.85, g); }
  add(new THREE.LatheGeometry([[0.0, 0], [0.17, 0], [0.19, 0.5], [0.17, 1.3], [0.13, 2.05], [0.1, 2.25], [0, 2.3]].map(([r, y]) => new THREE.Vector2(r, y)), 14), canvas, 10.35, Y + 0.12, 18.05, g); box(g, M.black, 0.78, 0.12, 0.78, 10.35, Y, 18.05);
  box(g, white, 0.34, 0.76, 0.92, 11.6, Y + 0.08, 18.95 - 0.1); { const fan = add(new THREE.CylinderGeometry(0.29, 0.29, 0.02, 32), M.dark, 11.42, Y + 0.46, 18.98, g); fan.rotation.z = Math.PI / 2; for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.07 + i * 0.07, 0.006, 6, 32), white); r.position.set(11.405, Y + 0.46, -18.98); r.rotation.y = Math.PI / 2; g.add(r); } }

  // --- schuur van liggende planken met grijsblauwe deur, dakrand en weerstation
  const S0 = 19.4, S1 = 22.6, SX = 9.4, mid = (S0 + S1) / 2, D = 20.45;
  box(g, M.shedWood, 2.42, 2.72, S1 - S0, SX + 1.21, -0.22, mid); box(g, M.metal, 2.5, 0.07, S1 - S0 + 0.08, SX + 1.21, 2.5, mid); box(g, M.flatRoof, 2.38, 0.03, S1 - S0 - 0.04, SX + 1.21, 2.56, mid); box(g, M.pergola, 0.09, 0.14, S1 - S0 + 0.1, SX - 0.05, 2.12, mid);
  box(g, M.shedDoor, 0.06, 2.16, 1.02, SX - 0.02, -0.15, D); box(g, M.screen, 0.03, 1.12, 0.68, SX - 0.05, 0.78, D); for (let i = 0; i < 6; i++) box(g, M.pergola, 0.012, 0.012, 0.76, SX - 0.052, 0.0 + i * 0.11, D); box(g, M.metal, 0.04, 0.2, 0.04, SX - 0.06, 0.72, D - 0.43); box(g, M.metal, 0.03, 0.025, 0.13, SX - 0.09, 0.85, D - 0.38);
  many(new THREE.TetrahedronGeometry(0.06), flat('#9fb23c', 0.9), 60, (o, i) => { o.position.set(SX - 0.02 + rand() * 0.05, Y + 0.1 + i * 0.037, -(S0 - 0.04) + rand() * 0.06); o.rotation.set(rand() * 6, rand() * 6, 0); }, g); // klimop op de hoek
  rod(white, v(SX + 0.25, 2.55, S1 - 0.2), v(SX + 0.25, 2.8, S1 - 0.2), 0.018); box(g, white, 0.12, 0.09, 0.3, SX + 0.25, 2.8, S1 - 0.25); add(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 16), M.cap, SX + 0.25, 2.92, S1 - 0.17, g);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3; rod(M.black, v(SX + 0.25, 2.98, S1 - 0.38), v(SX + 0.25 + Math.cos(a) * 0.1, 2.98, S1 - 0.38 + Math.sin(a) * 0.1), 0.005); add(new THREE.SphereGeometry(0.024, 10, 8), M.black, SX + 0.25 + Math.cos(a) * 0.1, 2.98, S1 - 0.38 + Math.sin(a) * 0.1, g); }

  // --- pergola: balk van de paal naar de schuur, een langs onze schutting, schoren, spandraden en het opgevouwen doek
  const P0 = 19.2, P1 = 21.05, X0 = 6.2, H = 2.36; box(g, M.pergola, 0.13, 2.5, 0.13, X0, -0.2, P1);
  beam(M.pergola, v(X0, H, P0), v(SX + 0.02, H, P0 + 0.24), 0.1, 0.16); beam(M.pergola, v(X0, H, P0), v(X0, H, P1), 0.1, 0.16); beam(M.pergola, v(X0, H, P1), v(SX, H, P1 - 0.12), 0.05, 0.07);
  beam(M.pergola, v(X0, H - 0.62, P0), v(X0 + 0.62, H - 0.04, P0 + 0.05), 0.09, 0.11); beam(M.pergola, v(X0, H - 0.62, P0), v(X0, H - 0.04, P0 + 0.62), 0.09, 0.11); beam(M.pergola, v(X0, H - 0.62, P1), v(X0, H - 0.04, P1 - 0.62), 0.09, 0.11);
  for (const x of [7.0, 7.9, 8.8]) cord(M.metal, [v(x, H + 0.05, P0 + 0.1), v(x, H + 0.01, (P0 + P1) / 2), v(x, H + 0.05, P1)]);
  { const geo = new THREE.BoxGeometry(2.95, 0.24, 0.42, 40, 4, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sag = 0.05 * Math.sin((x + 1.47) * TAU / 0.98); p.setXYZ(i, x, y - Math.abs(sag) + (y < 0 ? -0.05 * Math.sin(z * 45 + x) : 0.02 * Math.sin(z * 60)), z); } geo.computeVertexNormals(); add(geo, canvas, 7.8, H - 0.12, P1 - 0.3, g); }

  // --- loungebank van vlechtwerk onder de pergola
  box(g, M.wicker, 1.1, 0.34, 1.6, 7.05, Y, 20.15); for (const [w, h, l, x, d] of [[0.14, 0.72, 1.6, 6.55, 20.15], [1.1, 0.72, 0.14, 7.05, 19.38], [1.1, 0.72, 0.14, 7.05, 20.92]]) box(g, M.wicker, w, h, l, x, Y, d); if (SUMMER) box(g, M.linen, 0.9, 0.12, 1.4, 7.13, Y + 0.34, 20.15);

  // --- trampoline met veiligheidsnet, trapje en oranje bal
  const C = { x: 7.45, d: 22.22 }, R = 1.13, JH = Y + 0.72, jump = add(new THREE.CylinderGeometry(R - 0.24, R - 0.24, 0.02, 40), M.black, C.x, JH, C.d, g); jump.receiveShadow = true;
  const ring = (r0, r1, mat, y) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), mat); m.rotation.x = -Math.PI / 2; m.position.set(C.x, y, -C.d); m.receiveShadow = true; g.add(m); }; ring(R - 0.22, R, pad, JH + 0.035); ring(R - 0.28, R - 0.21, white, JH + 0.04);
  { const e = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.12, 48, 1, true), pad); e.position.set(C.x, JH - 0.02, -C.d); e.castShadow = true; g.add(e); }
  for (const a of [0.3, 1.87]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.004, 0.03), white); m.position.set(C.x, JH + 0.014, -C.d); m.rotation.y = a; g.add(m); }
  const NET = 2.45, hem = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.35, x = C.x + Math.cos(a) * (R + 0.02), d = C.d + Math.sin(a) * (R + 0.02); rod(M.metal, v(x, Y, d), v(x, NET, d), 0.02); rod(foam, v(x, JH + 0.05, d), v(x, NET - 0.22, d), 0.042); add(new THREE.SphereGeometry(0.045, 12, 10), M.black, x, NET + 0.02, d, g); const b = a + TAU / 12, k = R * 0.9; hem.push(v(x, NET - 0.06, d), v(C.x + Math.cos(b) * k, NET - 0.17, C.d + Math.sin(b) * k)); }
  { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hem, true), 72, 0.012, 5, true), M.black); g.add(m);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); c.strokeStyle = '#fff'; c.lineWidth = 9; c.strokeRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(cv); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(130, 28); map.anisotropy = 4;
    const net = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.96, R * 0.96, NET - 0.13 - JH, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#15161a', alphaMap: map, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, roughness: 1 })); net.position.set(C.x, (NET - 0.13 + JH) / 2, -C.d); net.name = 'net'; g.add(net); }
  add(new THREE.SphereGeometry(0.12, 20, 16), flat('#e27a1c', 0.6), C.x - 0.55, JH + 0.13, C.d + 0.45, g);
  for (const s of [-0.16, 0.16]) rod(M.metal, v(C.x + R + 0.42, Y, C.d - 0.55 + s), v(C.x + R - 0.02, JH, C.d - 0.4 + s), 0.014); for (const t of [0.35, 0.7]) rod(M.metal, v(C.x + R + 0.42 - t * 0.44, Y + t * 0.7, C.d - 0.73 + t * 0.15), v(C.x + R + 0.42 - t * 0.44, Y + t * 0.7, C.d - 0.37 + t * 0.15), 0.016);

  // --- zwart spijlenhek met poortje langs de sloot
  const F = END + 0.05, bars = 100; many(new THREE.BoxGeometry(0.012, 0.95, 0.012), M.black, bars, (o, i) => { o.position.set(6.0 + i * 0.0597, Y + 0.52, -F); }, g);
  for (const y of [0.1, 0.5, 0.95]) box(g, M.black, 5.95, 0.018, 0.02, 8.95, Y + y, F); for (const x of [6.0, 7.45, 8.9, 10.3, 11.35, 11.9]) box(g, M.black, 0.06, 1.1, 0.06, x, Y, F); box(g, M.metal, 0.12, 0.02, 0.05, 11.2, Y + 0.72, F - 0.04);
  return g;
}
