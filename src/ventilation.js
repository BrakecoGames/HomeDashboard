// De washoek op zolder, naar foto's: de groene afzuigkast van het huis met de buizen langs het schuine dak naar de schoorsteen, en de cv-ketel aan de muur.
import * as THREE from 'three';
import { FLOOR_Y, mainRoof } from './plan.js';

const flat = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

// wall: groep die met de linkermuur mee verdwijnt.
export function ventilation(wall, M, box) {
  const Y = FLOOR_Y[2], v = ([x, y, d]) => new THREE.Vector3(x, Y + y, -d), under = (d) => mainRoof(d) - Y; // hoogte van het dak boven de vloer
  const put = (g, geo, mat, x, y, d) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, Y + y, -d); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const b = (g, mat, w, h, l, x, y, d) => box(g, mat, w, h, l, x, Y + y, d);
  const zinc = flat('#a4a9ac', 0.36, { metalness: 0.75 }), foil = flat('#d3d6d8', 0.3, { metalness: 0.8 }), green = flat('#1c9a4b', 0.75), panel = flat('#eceeec', 0.5), copper = flat('#b0683f', 0.4, { metalness: 0.65 }), pvc = flat('#73777a', 0.6), red = flat('#8f1f22', 0.35);
  const way = (pts) => new THREE.CatmullRomCurve3(pts.map(v), false, 'centripetal');
  const tube = (g, mat, r, pts) => { const m = new THREE.Mesh(new THREE.TubeGeometry(way(pts), pts.length * 8, r, 12), mat); m.castShadow = true; g.add(m); return m; };
  // Flexibele slang van zilverfolie: een buis met ribbels.
  const flex = (g, r, pts) => {
    const c = way(pts), n = Math.round(c.getLength() / 0.011), geo = new THREE.TubeGeometry(c, n, r, 16), p = geo.attributes.position, at = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, at); for (let j = 0; j <= 16; j++) { const k = i * 17 + j; q.fromBufferAttribute(p, k).sub(at).multiplyScalar(i % 2 ? 0.9 : 1.05).add(at); p.setXYZ(k, q.x, q.y, q.z); } }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, foil); m.castShadow = true; g.add(m);
  };
  // Rechte spiraalbuis van a naar b, met naden en af en toe een stuk folie eromheen.
  const duct = (g, r, a, z, tape = []) => {
    const p = v(a), q = v(z), len = p.distanceTo(q), dir = q.clone().sub(p).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const ring = (radius, h, t, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 28), mat); m.position.copy(p).lerp(q, t); m.quaternion.copy(turn); m.castShadow = m.receiveShadow = true; g.add(m); };
    ring(r, len, 0.5, zinc); for (let s = 0.12; s < len; s += 0.19) ring(r + 0.0035, 0.008, s / len, zinc); for (const t of tape) ring(r + 0.004, 0.13, t, foil);
  };

  // De kast: groen schuim links, wit paneel rechts, hangt aan de muur. Getekend op dubbele maat en dan half zo groot gemaakt.
  const kast = new THREE.Group(); kast.name = 'afzuigkast'; kast.scale.setScalar(0.5); kast.position.set(0, Y / 2 + 0.36, -0.4); wall.add(kast);
  b(kast, green, 0.38, 0.62, 0.2, 0.22, 0.08, 0.7); b(kast, panel, 0.37, 0.58, 0.2, 0.215, 0.1, 0.9); b(kast, green, 0.4, 0.05, 0.44, 0.22, 0.68, 0.81); b(kast, green, 0.4, 0.05, 0.44, 0.22, 0.05, 0.81);
  b(kast, green, 0.02, 0.4, 0.03, 0.42, 0.2, 0.795); b(kast, M.dark, 0.36, 0.05, 0.42, 0.21, 0, 0.81); b(kast, M.dark, 0.004, 0.045, 0.08, 0.402, 0.5, 0.92);
  for (const [r, h, y, mat] of [[0.078, 0.05, 0.46, green], [0.082, 0.05, 0.22, green], [0.062, 0.075, 0.22, panel], [0.02, 0.085, 0.22, M.catGrey]]) put(kast, new THREE.CylinderGeometry(r, r, h, 28), mat, 0.43, y, 0.7).rotation.z = Math.PI / 2;
  for (const d of [0.72, 0.91]) put(kast, new THREE.CylinderGeometry(0.076, 0.076, 0.05, 28), green, 0.22, 0.745, d);

  // Twee spiraalbuizen naast elkaar langs het dak. De buitenste gaat in de nok naar buiten, de binnenste keert halverwege om en loopt langs de muur omlaag naar het witte ventiel.
  const pipes = new THREE.Group(); pipes.name = 'afzuigbuizen'; wall.add(pipes);
  const A = (d) => [0.52, under(d) - 0.17, d], B = (d) => [0.345, under(d) - 0.16, d], C = (d) => [0.29, under(d) - 0.13, d];
  duct(pipes, 0.085, A(0.98), A(2.92), [0.36, 0.62, 0.97]); duct(pipes, 0.066, B(1.0), B(1.8), [0.4, 0.94]);
  flex(pipes, 0.055, [[0.11, 0.74, 0.76], [0.14, 0.82, 0.755], [0.3, 0.88, 0.78], A(0.93), A(1.02)]);
  flex(pipes, 0.047, [[0.11, 0.74, 0.857], [0.12, 0.84, 0.87], [0.24, 0.95, 0.94], B(1.03)]);
  flex(pipes, 0.042, [[0.22, 0.59, 0.75], [0.3, 0.58, 0.735], [0.36, 0.44, 0.65], [0.37, 0.14, 0.52], [0.37, 0, 0.5]]); // naar de kamers beneden
  tube(pipes, zinc, 0.085, [A(2.88), A(3.0), [0.5, 3.3, 3.2], [0.48, 3.42, 3.29], [0.48, 3.68, 3.3]]);
  tube(pipes, zinc, 0.066, [B(1.76), B(1.84), [0.3, 2.04, 1.98], [0.2, 2.03, 2.1], [0.115, 1.92, 2.18], [0.1, 1.78, 2.2]]); duct(pipes, 0.066, [0.1, 1.8, 2.2], [0.1, 1.45, 2.2], [0.04]);
  flex(pipes, 0.064, [[0.1, 1.48, 2.2], [0.1, 1.42, 2.2], [0.13, 1.35, 2.17], [0.1, 1.26, 2.2], [0.1, 1.2, 2.2]]); duct(pipes, 0.066, [0.1, 1.22, 2.2], [0.1, 0.96, 2.2]);
  for (const [r, h, x] of [[0.045, 0.06, 0.18], [0.062, 0.025, 0.215], [0.036, 0.035, 0.22]]) put(pipes, new THREE.CylinderGeometry(r, r, h, 28), panel, x, 1.12, 2.2).rotation.z = Math.PI / 2;
  for (const d of [1.35, 2.5]) b(pipes, M.metal, d < 2 ? 0.34 : 0.19, 0.012, 0.025, d < 2 ? 0.44 : 0.52, under(d) - 0.045, d); // beugels
  // Zwarte ontluchting ernaast, ook het dak door.
  tube(pipes, M.black, 0.052, [[0.2, 2.02, 2.3], [0.24, 2.3, 2.27], C(2.38), C(2.94), [0.3, 3.36, 3.15], [0.3, 3.5, 3.25], [0.3, 3.68, 3.26]]);

  // Cv-ketel met leidingen, vloerverwarmingspomp en rood expansievat.
  const cv = new THREE.Group(); cv.name = 'cv-ketel'; wall.add(cv);
  b(cv, M.white, 0.24, 0.56, 0.42, 0.125, 0.7, 1.33); b(cv, M.ceramic, 0.25, 0.1, 0.43, 0.128, 0.61, 1.33); b(cv, M.metal, 0.004, 0.006, 0.28, 0.254, 0.69, 1.36); b(cv, M.dark, 0.003, 0.012, 0.07, 0.254, 0.645, 1.27); b(cv, M.linen, 0.003, 0.17, 0.11, 0.246, 1.05, 1.21);
  tube(cv, panel, 0.04, [[0.085, 1.25, 1.4], [0.085, 1.4, 1.42], [0.085, 1.66, 1.62], [0.085, 2.85, 2.75], [0.12, 3.35, 3.17], [0.12, 3.68, 3.26]]); tube(cv, panel, 0.034, [[0.085, 1.25, 1.26], [0.085, 1.33, 1.28], [0.085, 1.5, 1.45], [0.085, 1.62, 1.58]]); // rookgasafvoer en luchttoevoer
  [[1.17, zinc], [1.24, copper], [1.32, copper], [1.39, copper], [1.47, zinc]].forEach(([d, mat], i) => tube(cv, mat, i % 4 ? 0.011 : 0.015, [[0.1, 0.62, d], [0.1, 0.4, d], [0.09, 0.2, d + (i % 2) * 0.02], [0.08, 0.02, d]]));
  tube(cv, pvc, 0.022, [[0.06, 0.6, 1.2], [0.06, 0.12, 1.2], [0.06, 0.1, 1.1]]); tube(cv, zinc, 0.013, [[0.13, 0.45, 1.06], [0.13, 0.47, 1.12], [0.13, 0.49, 1.46]]);
  put(cv, new THREE.SphereGeometry(0.022, 14, 10), M.blue, 0.13, 0.56, 1.4); put(cv, new THREE.CylinderGeometry(0.022, 0.022, 0.02, 18), M.red, 0.125, 0.55, 1.17).rotation.z = Math.PI / 2;
  b(cv, M.catGrey, 0.1, 0.12, 0.1, 0.1, 0.24, 1.07); b(cv, M.black, 0.012, 0.05, 0.1, 0.155, 0.24, 1.07); put(cv, new THREE.CylinderGeometry(0.014, 0.014, 0.01, 18), M.ledGreen, 0.163, 0.265, 1.08).rotation.z = Math.PI / 2;
  const tank = put(cv, new THREE.CapsuleGeometry(0.13, 0.1, 10, 24), red, 0.3, 0.27, 1.4); tank.scale.set(1, 1.05, 1); put(cv, new THREE.CylinderGeometry(0.132, 0.132, 0.012, 28), red, 0.3, 0.27, 1.4); tube(cv, red, 0.018, [[0.3, 0.45, 1.4], [0.27, 0.49, 1.42], [0.14, 0.5, 1.45]]);
}
