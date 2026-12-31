// Buitenverlichting naar foto's: kerstlampjes aan de vier huizen, de lichtboom, de strik op de voordeur, lampen van de buren en de lantaarn.
// Alles hangt in de groep van de buren en is dus alleen te zien in de stand Buiten. Het gaat vanzelf aan als het donker wordt.
import * as THREE from 'three';
import { XMAS } from './plan.js';
import { rnd } from './textures.js';
import { bake } from './street.js';

const FRONT = 0.355; // voorgevel (z)

export function nightLights(next, M) {
  const g = new THREE.Group(); g.name = 'verlichting'; next.add(g);
  const lit = [], glows = []; // lit: lampjes zelf, glows: lichtschijnsel op muur of grond
  const bulbMat = (color, emissive, power) => { const m = new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: 0, roughness: 0.5 }); lit.push([m, power]); return m; };
  const glowMat = (o, color, power) => { const m = new THREE.MeshBasicMaterial({ ...o, color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); glows.push([m, new THREE.Color(color), power]); return m; };
  const paint = (w, h, fn) => { // grijswaarden als doorzichtigheid, op het tweede stel uv's
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), im = c.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = 255 * THREE.MathUtils.clamp(fn((i + 0.5) / w, (j + 0.5) / h), 0, 1); im.data.set([v, v, v, 255], (j * w + i) * 4); }
    c.putImageData(im, 0, 0); return new THREE.CanvasTexture(cv);
  };
  const bulbs = (mat, r, pts) => {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r, 0), mat, pts.length), o = new THREE.Object3D();
    pts.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); g.add(m); return m;
  };
  const wire = (pts, r = 0.004, closed = false, mat = M.black) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), pts.length * 6, r, 5, closed), mat); g.add(m); return m; };
  const soft = paint(64, 64, (u, v) => (1 - THREE.MathUtils.smoothstep(Math.hypot(u - 0.5, v - 0.5) * 2, 0, 1)) ** 1.6);
  const pool = (color, power, x, y, z, w, h, flat = true) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowMat({ map: soft }, color, power)); m.position.set(x, y, z); if (flat) m.rotation.x = -Math.PI / 2; g.add(m); };

  // Vlak vlak voor een muur, met de stenen doorlopend in het licht. side: 0 = voorgevel, -1 / 1 = linker- / rechterzijgevel.
  const onWall = (mat, side, at, u, y, w, h) => {
    const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv, p = geo.attributes.position; geo.setAttribute('uv1', uv.clone());
    for (let i = 0; i < p.count; i++) uv.setXY(i, u + p.getX(i), y + p.getY(i));
    const m = new THREE.Mesh(geo, mat); if (side) { m.position.set(at, y, -u); m.rotation.y = side * Math.PI / 2; } else m.position.set(u, y, at); g.add(m);
  };

  // --- buren rechts: vier lampen die naar beneden schijnen en licht achter de jaloezieën
  const cone = paint(64, 128, (u, v) => { const x = Math.abs(u - 0.5) * 2, half = 0.25 + v * 0.6; return (1 - THREE.MathUtils.smoothstep(x, half * 0.5, half)) / (1 + 5 * v * v) * (1 - THREE.MathUtils.smoothstep(v, 0.55, 1)); }); cone.channel = 1;
  const down = glowMat({ map: M.brick.map, alphaMap: cone }, new THREE.Color(1, 1.15, 0.55), 4);
  for (const x of [12.35, 17.05]) onWall(down, 0, FRONT + 0.012, x, 1.3, 0.8, 1.3);
  for (const d of [1.3, 5.2, 8.0]) onWall(down, 1, 17.868, d, 1.3, 0.8, 1.3);
  const slats = paint(8, 256, (u, v) => (v * 26 % 1 < 0.6 ? 0.75 : 0.2)), room = glowMat({ map: slats }, '#ffc773', 0.8);
  for (const x of [15.595, 16.305]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.83), room); m.position.set(x, 1.245, FRONT + 0.085); g.add(m); }

  // --- straatlantaarn: kelk van glas onder een platte ronde kap
  const lamp = bulbMat('#d9d2c0', '#ffc35a', 2.2);
  for (const [LX, LZ, pole] of [[-7.4, 6.75, false], [-28.9, 6.6, true]]) { // de tweede staat bij de parkeervakken van de speeltuin
  if (pole) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 4.55, 14), M.pergola); m.position.set(LX, 2.02, LZ); m.castShadow = true; g.add(m); }
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.09, 0.42, 20), lamp); cup.position.set(LX, 4.5, LZ); g.add(cup);
  for (const [r0, r1, h, y] of [[0.29, 0.31, 0.035, 4.73], [0.08, 0.27, 0.05, 4.77]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 24), M.pergola); m.position.set(LX, y, LZ); m.castShadow = true; g.add(m); }
  pool('#ffb550', 0.5, LX, 4.5, LZ + 0.24, 1.7, 1.7, false); pool('#ff9c3a', 0.16, LX, -0.1, LZ, 9, 9);
  }

  if (XMAS) {
    const first = g.children.length;
    const warm = bulbMat('#e6d6b4', '#ff9d1e', 2.1), rose = bulbMat('#ead8cc', '#ff9a72', 2);
    // IJspegelverlichting onder de witte band: beide zijgevels, de voorgevel, en met een sprong omlaag langs het eigen huis.
    const pts = [], z = FRONT + 0.09, TOP = 3.0, LOW = 2.43, A = 0.77, B = 4.93;
    const row = (from, to, y, at, max) => { const n = Math.round(Math.abs(to - from) / 0.105); for (let i = 0; i <= n; i++) { const s = from + (to - from) * i / n, len = [0.5, 0.22, 0.36, 0.14, 0.44, 0.28][i % 6] * max + rnd() * 0.06; for (let k = 0; k * 0.085 <= len; k++) { const [x, zz] = at(s + (rnd() - 0.5) * 0.03); pts.push([x, y - k * 0.085 - rnd() * 0.07, zz + (rnd() - 0.5) * 0.025]); } } };
    const front = (s) => [s, z], left = (s) => [-6.21, -s], right = (s) => [17.91, -s];
    row(-0.35, 8.65, TOP, left, 1); row(-6.15, A, TOP, front, 1); row(A, B, LOW, front, 0.55); row(B, 17.85, TOP, front, 1); row(-0.35, 8.65, TOP, right, 1);
    for (const x of [A, B]) for (let y = LOW; y < TOP; y += 0.05) pts.push([x + (rnd() - 0.5) * 0.05, y, z]);
    bulbs(warm, 0.017, pts).name = 'ijspegels';
    const fade = paint(4, 64, (u, v) => (1 - v) ** 2.2); fade.channel = 1;
    const wash = glowMat({ map: M.brick.map, alphaMap: fade }, new THREE.Color(1, 1.05, 0.42), 1.7);
    for (const [a, b] of [[-6.15, A], [B, 17.85]]) onWall(wash, 0, FRONT + 0.062, (a + b) / 2, 2.52, b - a, 1.0);
    onWall(wash, -1, -6.168, 4.17, 2.52, 9.05, 1.0); onWall(wash, 1, 17.868, 4.17, 2.52, 9.05, 1.0);

    // Lichtbomen bij de buren rechts, voor en achter: snoeren van de mast naar de grond, met een ster.
    for (const [tx, tz, name] of [[8.75, 2.55, 'lichtboom'], [8.65, -15.4, 'lichtboom-achter']]) {
    const top = 2.95, foot = -0.12, tree = [];
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, top - foot, 8), M.metal); mast.position.set(tx, (top + foot) / 2, tz); g.add(mast);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, at = (t) => { const r = 0.03 + 1.22 * (0.62 * t + 0.38 * t * t); return [tx + Math.cos(a) * r, top - (top - foot) * t, tz + Math.sin(a) * r]; };
      wire([0, 0.35, 0.7, 1].map(at), 0.004); for (let k = 0; k <= 36; k++) tree.push(at(k / 36));
    }
    const star = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.08 : 0.19; return [tx + Math.cos(a) * r, top + 0.17 + Math.sin(a) * r, tz]; });
    star.forEach((p, i) => { const q = star[(i + 1) % 10]; for (let k = 0; k < 3; k++) tree.push([p[0] + (q[0] - p[0]) * k / 3, p[1] + (q[1] - p[1]) * k / 3, tz]); });
    bulbs(rose, 0.018, tree).name = name; pool('#ff9f6a', 0.22, tx, tz > 0 ? -0.1 : -0.085, tz, 4.6, 4.6);
    }
    // Rendier met cadeaus van lichtdraad op het dak van hun schuur.
    const deco = [], line = (...p) => { for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)); wire([a, b].map(([d, y]) => [10.0, 2.6 + y, -20.0 - d]), 0.006, false, M.cap); for (let k = 0; k < n; k++) deco.push([10.0, 2.6 + a[1] + (b[1] - a[1]) * k / n, -(20.0 + a[0] + (b[0] - a[0]) * k / n)]); } };
    for (const [d, y, w, h] of [[-0.45, 0, 0.5, 0.42], [-0.4, 0.42, 0.36, 0.3]]) { line([d, y], [d + w, y], [d + w, y + h], [d, y + h], [d, y]); line([d + w / 2, y], [d + w / 2, y + h]); } line([-0.22, 0.72], [-0.32, 0.86], [-0.12, 0.86], [-0.22, 0.72]);
    line([0.25, 0], [0.3, 0.5], [0.42, 0.72], [0.78, 0.66], [0.86, 0.45], [0.84, 0]); line([0.42, 0.72], [0.3, 1.05], [0.12, 1.02], [0.14, 1.12], [0.32, 1.2], [0.42, 0.95], [0.78, 0.66]); line([0.3, 1.2], [0.2, 1.42], [0.1, 1.5]); line([0.24, 1.34], [0.32, 1.52]); line([0.34, 1.18], [0.46, 1.4], [0.56, 1.48]);
    bulbs(rose, 0.014, deco).name = 'rendier';
    // Witte raamstickers op hun schuifpui: vlokken, een krans en een rij huisjes.
    { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const c = cv.getContext('2d'); c.strokeStyle = c.fillStyle = '#fff'; c.lineCap = 'round';
      const flake = (x, y, r) => { c.lineWidth = Math.max(2, r * 0.14); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, p = (k, b) => [x + Math.cos(a + b) * r * k, y + Math.sin(a + b) * r * k]; c.beginPath(); c.moveTo(x, y); c.lineTo(...p(1, 0)); c.moveTo(...p(0.8, 0.32)); c.lineTo(...p(0.55, 0)); c.lineTo(...p(0.8, -0.32)); c.stroke(); } };
      for (let i = 0; i < 70; i++) { const h = (k) => { const s = Math.sin(i * k + 1.7) * 43758.5453; return s - Math.floor(s); }, x = 40 + h(12.9898) * 950, y = 260 + h(78.233) * 560, r = 5 + (i * 7) % 5 * 5; if (Math.hypot(x - 620, y - 640) > 90) flake(x, y, r); }
      c.lineWidth = 12; c.beginPath(); c.arc(620, 640, 48, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) flake(620 + Math.cos(i * 0.52) * 50, 640 + Math.sin(i * 0.52) * 50, 13);
      for (let i = 0; i < 13; i++) { const x = 20 + i * 76, w = 62, h = 70 + (i * 37) % 55, y = 1010; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); if (i % 3 === 1) for (const [a, b] of [[0, 14], [16, 14], [16, 30], [46, 30], [46, 14], [62, 14]]) c.lineTo(x + a, y - h - b); else c.lineTo(x + w / 2, y - h - 38); c.lineTo(x + w, y - h); c.lineTo(x + w, y); c.closePath(); c.stroke(); for (let q = 0; q < 2; q++) for (let r = 0; r * 28 < h - 40; r++) c.fillRect(x + 13 + q * 24, y - h + 10 + r * 28, 12, 16); c.fillRect(x + 25, y - 22, 13, 22); }
      const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.1), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false })); m.position.set(10.0, 1.12, -10.955); m.rotation.y = Math.PI; m.name = 'raamstickers'; g.add(m); }

    // Verlicht struikje naast de deur van de buren rechts, en lampjes in hun krans.
    const bushy = Array.from({ length: 70 }, () => { const a = rnd() * 6.28, t = rnd(), r = 0.2 * (1 - t * 0.7); return [14.65 + Math.cos(a) * r, 0.25 + t * 0.7, 0.85 + Math.sin(a) * r]; });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.32, 20), M.dark), green = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.8, 12), M.pine); pot.position.set(14.65, 0.03, 0.85); green.position.set(14.65, 0.58, 0.85); g.add(pot, green);
    bulbs(rose, 0.012, bushy); bulbs(warm, 0.014, Array.from({ length: 26 }, (_, i) => { const a = i * 0.2417, r = 0.17 + (rnd() - 0.5) * 0.07; return [13.5 + Math.cos(a) * r, 1.62 + Math.sin(a) * r, FRONT + 0.185]; }));

    // Strik van zwart draad met lampjes op onze voordeur, en sneeuwvlokken op het glas.
    const S = 0.5 / 1050, X = 1.54, Y = 1.66, Z = 0.315, bow = [];
    const side = (list, k) => list.map(([x, y]) => [X + k * (x - 800) * S, Y - (y - 830) * S, Z]);
    const outer = [[765, 745], [560, 615], [330, 562], [240, 650], [290, 830], [330, 970], [400, 1105], [520, 1090], [745, 920]], inner = [[735, 800], [560, 705], [400, 690], [370, 760], [420, 900], [470, 985], [560, 960], [735, 855]], tail = [[745, 930], [560, 1160], [370, 1345], [535, 1385], [580, 1530], [700, 1330], [798, 940]];
    for (const k of [-1, 1]) {
      const o = new THREE.CatmullRomCurve3(side(outer, k).map((p) => new THREE.Vector3(...p))), i = new THREE.CatmullRomCurve3(side(inner, k).map((p) => new THREE.Vector3(...p)));
      wire(side(outer, k)); wire(side(inner, k)); const t = side(tail, k); t.forEach((p, n) => { if (n) wire([t[n - 1], p]); });
      for (let n = 0; n < 34; n++) { const s = n / 33; bow.push(o.getPoint(s).lerp(i.getPoint(s), 0.15 + rnd() * 0.7).toArray()); }
      for (let n = 0; n < 26; n++) { const s = rnd(), c = side([[770 - 300 * s + (rnd() - 0.5) * 130 * (0.3 + s), 940 + 470 * s + (rnd() - 0.3) * 60]], k)[0]; bow.push(c); }
    }
    wire(Array.from({ length: 10 }, (_, i) => [X + Math.cos(i * 0.628) * 0.032, Y + Math.sin(i * 0.628) * 0.05, Z + 0.01]), 0.004, true); wire([[X, Y + 0.05, Z], [X, 2.24, Z]], 0.002);
    for (let n = 0; n < 12; n++) bow.push([X + (rnd() - 0.5) * 0.06, Y + (rnd() - 0.5) * 0.09, Z + 0.012]);
    bulbs(warm, 0.0065, bow.map(([x, y, zz]) => [x, y, zz + 0.004])).name = 'strik'; pool('#ffb766', 0.2, X, Y - 0.05, 0.296, 0.85, 0.85, false);
    for (const [x, y, r] of [[0.03, 1.36, 0.03], [-0.025, 0.8, 0.04], [0.04, 0.6, 0.025]]) for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.005, 0.002), M.cap); m.position.set(X + x, y, 0.288); m.rotation.z = k * Math.PI / 3; g.add(m); }
    // Alles van kerst in één groep: met Halloween gaat die even weg.
    const kerst = new THREE.Group(); kerst.name = 'kerst'; kerst.add(...g.children.slice(first)); g.add(kerst); bake(kerst); kerst.userData.apart = true;
  }

  // v: 0 = overdag uit, 1 = donker en aan
  return (v) => {
    for (const [m, power] of lit) m.emissiveIntensity = v * power;
    for (const [m, color, power] of glows) { m.color.copy(color).multiplyScalar(v * power); m.visible = v > 0.01; }
  };
}
