// Speeltuin links van het hoekhuis, naar foto's: twee schommels, klimtoestel, wip, draaischijf, zigzagbalk, rekstokken, bank met afvalbak en het hek langs het veld.
// Hier geen rnd() uit textures.js: dat is één vaste reeks, waar alle planten van afhangen.
import * as THREE from 'three';

const G = -0.25;

const FENCE = 24.05; // het hek staat vlak voor de slootkant, in het verlengde van de tuinen
export function playground(next, M, box, { add }) {
  const g = new THREE.Group(); g.name = 'speeltuin'; next.add(g);
  const flat = (color, roughness = 1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const wood = flat('#8b806c'), log = flat('#5a4c40'), plank = flat('#35302c'), slat = flat('#3b3634', 0.9), steel = flat('#a9adb0', 0.5, { metalness: 0.3 }), binGrey = flat('#343b46', 0.7), mat = flat('#66785f'), sticker = flat('#e4e7ea', 0.6);
  const v = ([x, y, d]) => new THREE.Vector3(x, y, -d), UP = new THREE.Vector3(0, 1, 0);
  const rod = (m, a, b, r, sides = 8) => { const p = v(a), q = v(b), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides), m); o.position.copy(p).lerp(q, 0.5); o.quaternion.setFromUnitVectors(UP, q.sub(p).normalize()); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const rope = (a, b, r = 0.013) => rod(M.black, a, b, r, 5);
  const tube = (m, pts, r) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v)), 20, r, 8), m); o.castShadow = true; g.add(o); };
  // Groene valmat met ronde hoeken in een vrije vorm.
  const fall = (pts, y = G + 0.015) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, d]) => new THREE.Vector3(x, d, 0)), true, 'catmullrom', 0.35), geo = new THREE.ShapeGeometry(new THREE.Shape(c.getPoints(60).map((p) => new THREE.Vector2(p.x, p.y)))), m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; m.name = 'valmat'; g.add(m); };

  // --- draaischijf op een rubberen rond, dicht bij de stoep
  { const cx = -19.2, cd = -0.9; add(new THREE.CylinderGeometry(1.7, 1.7, 0.03, 40), M.rubber, cx, G + 0.03, cd, g); add(new THREE.CylinderGeometry(0.85, 0.72, 0.09, 32), steel, cx, G + 0.16, cd, g); add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24), steel, cx, 0.88, cd, g);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; rod(wood, [cx + Math.cos(a) * 0.6, G + 0.18, cd + Math.sin(a) * 0.6], [cx + Math.cos(a) * 0.14, 0.87, cd + Math.sin(a) * 0.14], 0.075); } }

  // --- drie evenwichtsbalken in een zigzag
  rod(log, [-13.4, G + 0.13, 6.2], [-14.9, G + 0.16, 4.1], 0.135, 12); rod(log, [-15.1, G + 0.36, 4.3], [-13.5, G + 0.42, 2.7], 0.12, 12); rod(log, [-13.4, G + 0.2, 2.95], [-14.5, G + 0.13, 1.5], 0.115, 12);

  // --- klimtoestel: zes palen met een ring, een net erin, touwen, dwarsbalken en twee stalen glijpalen
  { const kx = -19.0, kd = 6.4, T = 2.05, pts = [[-1.25, -0.95], [0.1, -1.15], [1.3, -0.65], [1.05, 0.95], [-0.2, 1.15], [-1.35, 0.7]].map(([x, d]) => [kx + x, kd + d]);
    fall([[kx - 2.9, kd - 1.6], [kx - 0.4, kd - 2.7], [kx + 2.6, kd - 1.9], [kx + 3.0, kd + 1.2], [kx + 0.6, kd + 2.5], [kx - 2.4, kd + 2.1]]);
    pts.forEach(([x, d], i) => {
      const [x2, d2] = pts[(i + 1) % 6], at = (t) => [x + (x2 - x) * t, d + (d2 - d) * t]; rod(wood, [x, G, d], [x, T, d], 0.095); rod(wood, [x, T, d], [x2, T, d2], 0.1);
      if (i === 0) for (const t of [0.35, 0.7]) { const [a, b] = at(t); rod(steel, [a, G, b], [a, T, b], 0.025); }
      else if (i % 2) for (const [y, y2] of [[0.35, 0.75], [1.35, 0.95]]) rod(wood, [x, y, d], [x2, y2, d2], 0.05);
      else for (const t of [0.25, 0.5, 0.75]) { const [a, b] = at(t); rope([a, G + 0.15, b], [a, T, b]); for (const y of [0.3, 0.75, 1.2, 1.65]) { const k = 0.11 / Math.hypot(x2 - x, d2 - d), [p, q] = at(t - k), [r, s] = at(t + k); rod(M.black, [p, y, q], [r, y, s], 0.018, 6); } }
      rope([x, T, d], [kx, T - 0.12, kd]); for (const t of [0.35, 0.68]) rope([kx + (x - kx) * t, T - 0.12 * (1 - t), kd + (d - kd) * t], [kx + (x2 - kx) * t, T - 0.12 * (1 - t), kd + (d2 - kd) * t]);
    }); }

  // --- wip bij de klimophaag, met stalen beugels
  rod(log, [-26.8, 0.02, 8.7], [-23.4, 0.2, 9.4], 0.11, 12); rod(wood, [-25.2, G, 8.75], [-25.0, G, 9.35], 0.2, 12); for (const [x, y, d] of [[-26.4, 0.1, 8.78], [-23.8, 0.24, 9.32]]) { for (const s of [-0.2, 0.2]) rod(steel, [x, y, d + s * 0.4], [x, y + 0.55, d + s], 0.018); rod(steel, [x, y + 0.55, d - 0.2], [x, y + 0.55, d + 0.2], 0.018); }

  // --- rekstokken: vier palen met stangen op verschillende hoogte
  { const posts = [[7.4, 0.62], [8.65, 0.92], [9.85, 1.08], [10.85, 0.86]]; posts.forEach(([d, h]) => rod(wood, [-13.9, G, d], [-13.9, h, d], 0.085, 10)); for (const [i, y] of [[0, 0.5], [1, 0.8], [2, 0.72]]) rod(steel, [-13.9, y, posts[i][0]], [-13.9, y, posts[i + 1][0]], 0.022); }

  // --- schommels: twee schuine poten aan elk eind en een ligger. at(u, y, s): u langs de ligger, s dwars erop.
  const frame = (at, half, top) => { for (const k of [-1, 1]) for (const s of [-1, 1]) rod(wood, at(k * (half + 0.18), G, s * 1.05), at(k * half, top + 0.3, -s * 0.24), 0.085); rod(wood, at(-half - 0.25, top, 0), at(half + 0.25, top, 0), 0.085); };
  { const x = -20.4, d = 13.3, top = 2.3, at = (u, y, s) => [x + s, y, d + u]; fall([[x - 2.6, d - 1.2], [x - 0.5, d - 1.7], [x + 2.9, d - 1.3], [x + 3.3, d + 0.9], [x + 0.5, d + 1.6], [x - 2.5, d + 1.3]]); frame(at, 1.75, top);
    const nest = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.075, 10, 32), M.black); nest.rotation.x = Math.PI / 2; nest.position.set(x, 0.25, -d); nest.castShadow = true; nest.name = 'nestschommel'; g.add(nest);
    for (let i = -3; i <= 3; i++) { const a = i * 0.155, b = Math.sqrt(0.54 ** 2 - a * a); rope([x + a, 0.23, d - b], [x + a, 0.23, d + b], 0.012); rope([x - b, 0.23, d + a], [x + b, 0.23, d + a], 0.012); }
    for (const a of [-1, 1]) for (const s of [-1, 1]) rod(steel, [x + s * 0.38, 0.3, d + a * 0.42], [x, top - 0.05, d + a * 0.95], 0.013, 6); }
  { const x = -24.9, d = 16.4, top = 2.25, at = (u, y, s) => [x + u, y, d + s * 0.95]; frame(at, 1.75, top); for (const u of [-0.72, 0.72]) { for (const s of [-0.22, 0.22]) rod(steel, [x + u + s, 0.28, d], [x + u + s, top - 0.05, d], 0.011, 6); box(g, M.black, 0.5, 0.05, 0.2, x + u, 0.25, d).name = 'schommelzitje'; } }

  // --- bank met gebogen stalen poten. r: draaiing om de as omhoog
  const bench = (x, d, r) => { const o = new THREE.Group(); o.position.set(x, G, -d); o.rotation.y = r; o.name = 'bank'; const part = (w, h, l, px, py, pz, tilt = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), slat); m.position.set(px, py, pz); m.rotation.x = tilt; m.castShadow = true; o.add(m); };
    for (const z of [-0.16, 0, 0.16]) part(1.8, 0.045, 0.14, 0, 0.45, z); for (const [y, z] of [[0.64, 0.27], [0.8, 0.31]]) part(1.8, 0.13, 0.04, 0, y, z, 0.2);
    for (const s of [-0.92, 0.92]) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.3, 0], [-0.3, 0.42], [-0.22, 0.62], [0, 0.7], [0.22, 0.62], [0.3, 0.42], [0.3, 0]].map(([z, y]) => new THREE.Vector3(s, y, z))), 28, 0.032, 8), steel); m.castShadow = true; o.add(m); const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 8).rotateX(Math.PI / 2), steel); bar.position.set(s, 0.4, 0); o.add(bar); }
    g.add(o); };
  bench(-12.7, -3.55, Math.PI); bench(-23.0, 23.35, 0); // de rugleuning staat naar de haag of het hek
  // Afvalbak in een stalen beugel, met een lichte sticker.
  { const x = -14.45, d = -3.5; tube(steel, [[x - 0.3, G, d], [x - 0.3, 0.55, d], [x - 0.2, 0.75, d], [x, 0.79, d], [x + 0.2, 0.75, d], [x + 0.3, 0.55, d], [x + 0.3, G, d]], 0.03); box(g, binGrey, 0.52, 0.62, 0.36, x, G + 0.22, d).name = 'afvalbak'; box(g, binGrey, 0.5, 0.17, 0.3, x, G + 0.85, d); box(g, M.black, 0.36, 0.09, 0.02, x, G + 0.89, d + 0.155); box(g, sticker, 0.16, 0.16, 0.01, x - 0.08, G + 0.56, d + 0.185); box(g, sticker, 0.32, 0.03, 0.01, x, G + 0.8, d + 0.185); }

  // --- hek langs het veld: drie donkere planken op lichte palen
  for (let i = 0; i < 13; i++) box(g, wood, 0.12, 1.3, 0.12, -29.2 + i * 1.85, G - 0.05, FENCE).name = 'hekpaal'; for (const y of [0.08, 0.42, 0.76]) box(g, plank, 22.4, 0.15, 0.045, -18.1, y, FENCE - 0.09);
  return g;
}
