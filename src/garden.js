// De tuin van foto's: terras, kunstgras, schuur, loungehoek, sloot en het veld erachter. Voorkant: voortuin, laadpaal, auto's en straat.
import * as THREE from 'three';
import { rnd, rnd as shared } from './textures.js';
import { BAY, CHARGER, TESLA } from './plan.js';
import { loadModelY, loadRaval, modelY, raval } from './cars.js';
import { surroundings } from './street.js';
import { nightLights } from './nightlights.js';
import { garland } from './garland.js';
import { gardenSpots } from './spots.js';
import { SUMMER } from './season.js';
import { summerGarden } from './summer.js';
import { neighbourGarden } from './neighbourgarden.js';
import { bin } from './bins.js';
import { heatPump } from './heatpump.js';
import { cornerGarden, onDock } from './cornergarden.js';
import { BANK, END, TOP, WATER, groundY } from './bank.js';

// De lader: witte plaat, links recht en rechts naar onderen toe smaller, met naam en groen lampje. Hij kijkt naar de oprit.
function wallConnector(parent, M, x, d) {
  const g = new THREE.Group(); g.position.set(x, 0.8, -d - 0.06); g.rotation.y = Math.PI; parent.add(g);
  const s = new THREE.Shape(); s.moveTo(-0.075, -0.165); s.lineTo(-0.078, 0.14); s.quadraticCurveTo(-0.078, 0.165, -0.05, 0.168); s.lineTo(0.05, 0.178); s.quadraticCurveTo(0.072, 0.178, 0.075, 0.15); s.bezierCurveTo(0.085, 0.05, 0.085, 0, 0.066, -0.05); s.lineTo(0.025, -0.155); s.quadraticCurveTo(0.018, -0.172, 0, -0.174); s.lineTo(-0.06, -0.172); s.quadraticCurveTo(-0.075, -0.172, -0.075, -0.165);
  const draw = (fn) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; fn(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const map = draw((c) => { c.fillStyle = '#f4f4f2'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#77797c'; c.font = '600 27px Arial'; c.textAlign = 'center'; [...'TESLA'].forEach((l, i) => c.fillText(l, 76 + i * 28, 190)); c.fillStyle = '#c9cbc9'; c.fillRect(144, 345, 4, 62); });
  const emissiveMap = draw((c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 512); const r = c.createRadialGradient(146, 372, 4, 146, 372, 105); r.addColorStop(0, '#5cff8a'); r.addColorStop(0.35, '#1f8a3c'); r.addColorStop(1, '#000'); c.fillStyle = r; c.fillRect(0, 0, 256, 512); c.fillStyle = '#fff'; c.fillRect(143, 345, 6, 62); });
  const led = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#22ff66', emissiveIntensity: 0, roughness: 0.18 }), plate = new THREE.ShapeGeometry(s, 16), uv = plate.attributes.uv, p = plate.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 0.09) / 0.18, (p.getY(i) + 0.18) / 0.36);
  const face = new THREE.Mesh(plate, led), body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 16 }), M.ceramic), back = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.3, 0.075), M.black);
  face.position.z = 0.0885; body.position.z = 0.076; back.position.set(-0.012, 0, 0.0375); body.castShadow = back.castShadow = true; g.add(face, body, back);
  const handle = new THREE.Group(); // stekker in de houder: weg zodra de kabel in de auto zit
  for (const [r, l, hx, hy, a] of [[0.024, 0.13, -0.14, -0.03, -0.55], [0.036, 0.05, -0.185, -0.125, -0.15]]) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 5, 14), M.black); m.position.set(hx, hy, 0.04); m.rotation.z = a; m.castShadow = true; handle.add(m); }
  g.add(handle); return { led, handle };
}

export function garden(g, next, M, box) {
  const add = (geo, mat, x, y, d, to = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, -d); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const many = (geo, mat, n, put, to = g, shadow = true) => {
    const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { o.rotation.set(0, 0, 0); o.scale.setScalar(1); put(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    m.castShadow = shadow; m.receiveShadow = true; to.add(m); return m;
  };
  const plane = (mat, x0, d0, x1, d1, y) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, d1 - d0), uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
    const m = add(geo, mat, (x0 + x1) / 2, y, (d0 + d1) / 2); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m;
  };
  const pave = (mat, x0, d0, x1, d1, y = -0.12, to = g) => {
    const m = box(to, mat, x1 - x0, 0.12, d1 - d0, (x0 + x1) / 2, y - 0.12, (d0 + d1) / 2), uv = m.geometry.attributes.uv, p = m.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + x0, p.getZ(i) - d0);
    m.castShadow = false; return m;
  };

  // Strook gras tussen parkeervakken, iets hoger dan de stenen, met een stoeprand links, rechts en langs de straat.
  const verge = (x0, x1, to = g) => {
    pave(M.grass, x0, -12.3, x1, -6.5, -0.105, to);
    const curb = (a, b, c, d) => { box(to, M.concrete, b - a, 0.2, d - c, (a + b) / 2, -0.28, (c + d) / 2); };
    curb(x0, x0 + 0.12, -12.18, -7.25); curb(x1 - 0.12, x1, -12.18, -7.25); curb(x0, x1, -12.42, -12.18);
  };

  // --- grond met de sloot erin uitgespaard
  const D0 = BANK.top, D1 = BANK.land, shape = new THREE.Shape().absarc(0, 0, 90, 0, Math.PI * 2), hole = new THREE.Path();
  hole.moveTo(-70, D0); hole.lineTo(-70, D1); hole.lineTo(70, D1); hole.lineTo(70, D0); shape.holes.push(hole);
  const ground = add(new THREE.ShapeGeometry(shape, 48), M.grass, 0, -0.26, 0); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
  // Oevers: aan onze kant eerst flauw gras en dan de rietkant, aan de overkant een korte helling. Ze lopen onder water door.
  const deep = 0.4, over = (TOP - WATER) / (D1 - BANK.far);
  for (const [mat, a, ya, b, yb] of [[M.grass, D0, TOP, BANK.reed, groundY(BANK.reed)], [M.bank, BANK.reed, groundY(BANK.reed), BANK.wet + deep, groundY(BANK.wet + deep)], [M.bank, BANK.far - deep, WATER - deep * over, D1, TOP]]) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-70, ya, -a, 70, ya, -a, 70, yb, -b, -70, yb, -b], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute([-70, a, 70, a, 70, b, -70, b], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals(); const m = add(geo, mat, 0, 0, 0); m.castShadow = false; m.name = 'oever';
  }
  plane(M.water, -70, BANK.wet, 70, BANK.far, WATER);
  plane(M.field, -80, D1, 80, 37, -0.25); plane(M.straw, -80, 37, 80, 38.3, -0.24); plane(M.field, -78, 38.3, 78, 45, -0.25); plane(M.soil, -76, 45, 76, 80, -0.25);
  many(new THREE.IcosahedronGeometry(1.3, 1), M.canopy, 60, (o, i) => { o.position.set(-66 + i * 2.2 + rnd(), 1.4, -74 - rnd() * 2); o.scale.set(1, 1.3 + rnd() * 0.6, 1); }, g, false);
  many(new THREE.ConeGeometry(0.06, 0.9, 4), M.reed, SUMMER ? 1100 : 420, (o) => { o.position.set(-9 + rnd() * 26, 0, -BANK.reed - rnd() * 2.05); o.position.y = groundY(-o.position.z) + 0.4; o.rotation.set(rnd() * 0.4 - 0.2, rnd() * 3, rnd() * 0.5 - 0.25); o.scale.set(1, (0.5 + rnd() * 0.8) * (SUMMER ? 1.7 : 1), 1); if (onDock(o.position.x, -o.position.z)) o.scale.setScalar(0); });
  many(new THREE.CylinderGeometry(0.008, 0.012, 1.7, 4), M.reed, 90, (o) => { o.position.set(-8 + rnd() * 24, 0, -BANK.reed - 0.3 - rnd() * 1.7); o.position.y = groundY(-o.position.z) + 0.8; o.rotation.z = rnd() * 0.24 - 0.12; o.scale.y = 0.7 + rnd() * 0.4; if (onDock(o.position.x, -o.position.z)) o.scale.setScalar(0); });

  // Een gesnoeid blok groen; reeksen daarvan vormen een heg.
  const bush = (x, d, w, h, deep, mat, to = g, y = -0.24) => {
    const geo = new THREE.IcosahedronGeometry(0.5, 3), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], k = 1.45 + 0.12 * Math.sin(v[0] * 37 + v[1] * 53 + x * 9) * Math.cos(v[2] * 41 + d * 7); p.setXYZ(i, ...v.map((c) => THREE.MathUtils.clamp(c * k, -0.5, 0.5))); }
    geo.scale(w, h, deep); geo.computeVertexNormals(); return add(geo, mat, x, y + h / 2, d, to);
  };
  // Losse struik: blaadjes in een bolvorm, met takjes eronder.
  const shrub = (x, d, w, h, deep, mat, y = -0.2, to = g) => {
    const n = Math.round(130 + 420 * w * h * deep + 160 * h);
    many(new THREE.TetrahedronGeometry(0.055), mat, n, (o) => {
      const a = rnd() * 6.28, u = rnd() * 2 - 1, r = 0.5 * Math.cbrt(0.25 + rnd() * 0.75), s = Math.sqrt(1 - u * u);
      o.position.set(x + r * Math.cos(a) * s * w, y + h * (0.5 + r * u), -d + r * Math.sin(a) * s * deep); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.scale.set(1.5, 0.7, 1).multiplyScalar(0.7 + rnd() * 0.8);
    }, to);
    many(new THREE.CylinderGeometry(0.006, 0.012, h * 0.8, 4), M.bark, 5, (o, i) => { o.position.set(x + (i - 2) * w * 0.09, y + h * 0.38, -d); o.rotation.z = (2 - i) * 0.12; }, to);
  };
  // --- voortuin: bestrating tussen hagen, klimrek, containers en de laadpaal
  pave(M.flag, 0.1, -4.75, 5.6, -0.35); pave(M.paving, -22, -6.5, 28, -4.75);
  const winter = (x0, d0, x1, d1, h, w = 0.6, to = g, rnd = shared) => { // haag met groen en geel winterblad
    const len = Math.hypot(x1 - x0, d1 - d0), along = x1 - x0 > Math.abs(d1 - d0), n = Math.max(1, Math.round(len / 0.65));
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; bush(x0 + (x1 - x0) * t, d0 + (d1 - d0) * t, along ? len / n + 0.06 : w, h, along ? w : len / n + 0.06, M.twig, to); }
    for (const [mat, k] of [[M.hedge, 55], [M.leafGold, 40]]) many(new THREE.TetrahedronGeometry(0.042), mat, Math.round(len * k * (h + 0.35)), (o) => {
      const t = rnd(), side = rnd(), s = (rnd() - 0.5) * w, y = side < 0.45 ? h - 0.2 : rnd() * h - 0.2, off = side < 0.45 ? s : (side < 0.72 ? 1 : -1) * w * 0.52;
      o.position.set(x0 + (x1 - x0) * t + (along ? 0 : off), y, -(d0 + (d1 - d0) * t + (along ? off : 0))); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.scale.set(1.5, 0.6, 1);
    }, to);
  };
  winter(-0.12, -4.1, -0.12, -0.6, 0.95); winter(5.85, -4.1, 5.85, -0.6, 0.95); // opzij
  winter(-0.4, -4.4, 1.45, -4.4, 0.95); winter(2.75, -4.4, 9.7, -4.4, 0.95); winter(10.9, -4.4, 11.6, -4.4, 0.95); winter(-6, -4.4, -1.7, -4.4, 0.95); winter(-7.2, -6.95, 5.1, -6.95, 0.8);
  for (const k of [-1, 1]) many(new THREE.BoxGeometry(0.02, 1.15, 0.012), M.concrete, 5, (o, i) => { o.position.set(2.42 + i * 0.1, 0.75, 0.42 + k * 0.006); o.rotation.z = k * 0.42; });
  shrub(2.62, -0.52, 0.55, 1.25, 0.25, M.dry, -0.1); shrub(2.62, -0.65, 1.0, 0.42, 0.5, M.silver, -0.12);
  ['rest', 'gft', 'pmd'].forEach((kind, i) => bin(g, M, kind, 5.15, -0.12, -2.36 - i * 0.68, -Math.PI / 2)); // containers
  heatPump(g, M, box, 4.975, -0.72, -0.12); // Quatt in een grindbak, tussen het raam en de hoek
  // Laadpaal: houten paal met de witte lader van Tesla; het groene lampje brandt als er geladen wordt.
  const { x: cx, d: cd } = CHARGER, { led, handle } = wallConnector(g, M, cx, cd);
  box(g, M.playWood, 0.12, 1.12, 0.12, cx, -0.14, cd);
  for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.15 - i * 0.012, 0.014, 8, 32), M.black, cx, 0.5 - i * 0.02, cd + 0.085 + i * 0.022);

  // --- parkeervakken met de twee auto's, straat en lantaarn
  // Vier vakken, met rechts ervan een brede strook gras tot het volgende blok: naar foto's.
  pave(M.bay, BAY.x0, -12.3, BAY.x1, -7.25); verge(BAY.x1, 8.9); pave(M.street, -40, -17.6, 46, -12.3);
  many(new THREE.BoxGeometry(0.1, 0.01, 0.22), M.cap, 3 * 10, (o, i) => { o.position.set(BAY.x0 + (i % 3 + 1) * BAY.w, -0.115, 7.55 + Math.floor(i / 3) * 0.48); }, g, false);
  const cupra = new THREE.Group(), tesla = new THREE.Group(); cupra.name = 'cupra'; cupra.position.set(-2.175, -0.12, 9.75); tesla.position.set(TESLA.x, -0.12, -TESLA.d); g.add(cupra, tesla);
  // Laadkabels: van de lader over de haag, de stoep en de tweede haag naar de laadklep. Alleen zichtbaar tijdens het laden.
  const cable = (end, out, via) => { // end = laadklep, out = richting de auto uit
    const c = new THREE.Group(), v = (x, y, z) => new THREE.Vector3(x, y, z), z = -cd, x1 = 1.12, x2 = 1.4;
    const pts = [v(cx, 0.63, z - 0.1), v(cx, 0.5, z - 0.17), v(cx + 0.1, 0.42, z - 0.24), v(cx + 0.17, 0.55, z - 0.14), v(cx + 0.14, 0.76, z + 0.04), v(cx + 0.06, 0.8, z + 0.18), v(x1, 0.795, 4.4), v(x1, 0.78, 4.66), v(x1, 0.55, 4.82), v(x1, 0.05, 4.87), v(x1, -0.092, 5.0), v(x1 + 0.1, -0.095, 5.5), v(x2 - 0.1, -0.095, 6.1), v(x2, -0.09, 6.48), v(x2, 0.05, 6.59), v(x2, 0.45, 6.61), v(x2, 0.63, 6.74), v(x2, 0.645, 6.95), v(x2, 0.625, 7.18), v(x2, 0.42, 7.31), v(x2, 0.02, 7.34), v(x2 - 0.03, -0.05, 7.46), ...via.map((p) => v(...p)), end.clone().addScaledVector(out, 0.2).add(v(0, -0.12, 0)), end.clone().addScaledVector(out, 0.13), end.clone().addScaledVector(out, 0.07)];
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 260, 0.018, 8), M.black); tube.castShadow = tube.receiveShadow = true; c.add(tube);
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.16, 14), M.dark); plug.position.copy(end).addScaledVector(out, 0.05); plug.quaternion.setFromUnitVectors(v(0, 1, 0), out); plug.castShadow = true; c.add(plug);
    c.visible = false; g.add(c); return c;
  };
  const cables = {
    tesla: cable(new THREE.Vector3(1.155, 0.83, 7.97), new THREE.Vector3(1, 0, 0), [[1.43, -0.06, 7.75], [1.45, 0.0, 7.95], [1.44, 0.2, 8.03]]), // linksachter, bij het achterlicht
    cupra: cable(new THREE.Vector3(-3.055, 0.75, 11.05), new THREE.Vector3(-1, 0, 0), [[1.1, -0.095, 7.54], [-0.4, -0.095, 7.5], [-2.55, -0.095, 7.52], [-3.3, -0.095, 7.85], [-3.36, -0.095, 9.2], [-3.36, -0.09, 10.75], [-3.33, 0.15, 11.0]]),
  };
  const ready = loadModelY(M, { name: 'DEMO 1' }).catch((err) => { console.warn(err); return modelY(M); }).then((c) => { tesla.add(c); });
  // Witte Tesla op het tweede vak van het rechter parkeerblok, alleen te zien in de stand Buiten.
  const ferry = new THREE.Group(); ferry.name = 'ferry'; ferry.position.set(12.58, -0.12, 9.95);
  const both = Promise.all([ready, loadRaval(M, { name: 'DEMO 2' }).catch((err) => { console.warn(err); return raval(M); }).then((c) => { cupra.add(c); }), loadModelY(M, { color: '#eef0f1', name: 'DEMO 3' }).then((c) => { ferry.add(c); }, (err) => { console.warn(err); })]);
  add(new THREE.CylinderGeometry(0.045, 0.08, 4.6, 12), M.pergola, -7.4, 2.05, -6.75); 
  for (const [x, w] of [[-13, 1.1], [-3, 1.3], [1.5, 1], [7, 1.2], [15, 1.3]]) shrub(x, -18.6, w, 1.1, 0.9, M.straw);

  // --- achtertuin: terras, afvoergoot, pad, kunstgras en achterterras
  const L = -0.15, R = 5.85;
  pave(M.flag, -0.1, 10.88, 5.8, 14.0); pave(M.flag, 2.3, 14.0, 3.5, 18.7); pave(M.flag, 2.2, 18.7, 5.8, END); pave(M.flag, -6, 22.05, 2.2, END);
  for (const [a, b] of [[0.4, 2.3], [3.5, 5.75]]) box(g, M.concrete, b - a, 0.02, 0.1, (a + b) / 2, -0.125, 14.05);
  pave(M.turf, 0.45, 14.1, 2.3, 18.6, -0.105); pave(M.turf, 3.5, 14.1, 5.1, 18.7, -0.105);
  pave(M.earth, -0.1, 14.0, 0.45, 18.6, -0.13); pave(M.earth, 5.1, 14.1, 5.8, 18.7, -0.13);
  for (let i = 0; i < 4; i++) { const d = END + 0.35 + i * 0.52; box(g, M.flag, 0.95, 0.07, 0.38, 3.2, groundY(d) - 0.03, d, 0.06); } // trede voor trede de helling af

  // Schutting: houten schermen tussen betonpalen; langs het achterterras is hij laag.
  const fence = (x, d0, d1, h, n) => { const s = (d1 - d0) / n; for (let i = 0; i <= n; i++) box(g, M.concrete, 0.1, h + 0.1, 0.1, x, -0.24, d0 + i * s); for (let i = 0; i < n; i++) box(g, M.planksUp, 0.05, h, s - 0.1, x, -0.2, d0 + (i + 0.5) * s); };
  fence(L, 11.0, 18.55, 1.85, 4); fence(R, 11.0, 18.7, 1.85, 4); fence(R, 18.8, END, 0.95, 2);
  // Klimop op twee schermen.
  for (const d of [13.4, 17.6]) many(new THREE.TetrahedronGeometry(0.085), M.ivy, 420, (o) => { o.position.set(R - 0.13 - rnd() * 0.1, -0.15 + rnd() * 1.95, -d + rnd() * 1.1 - 0.55); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.scale.setScalar(0.7 + rnd() * 0.8); });
  // Laag hekje langs de sloot.
  many(new THREE.BoxGeometry(0.07, 0.75, 0.02), M.planksUp, 34, (o, i) => { o.position.set(1.0 + i * 0.145, groundY(25.75) + 0.38, -25.75); o.rotation.z = (rnd() - 0.5) * 0.08; });
  for (const y of [0.26, 0.58]) box(g, M.planksUp, 4.9, 0.05, 0.03, 3.4, groundY(25.75) + y, 25.78);

  // Schuur van verweerd hout met grijsblauwe deur en lantaarn.
  const sx = 0.4, sd = 20.35;
  box(g, M.shedWood, 3.6, 2.75, 3.4, sx, -0.22, sd); box(g, M.metal, 3.68, 0.09, 3.48, sx, 2.53, sd); box(g, M.flatRoof, 3.56, 0.03, 3.36, sx, 2.61, sd);
  box(g, M.shedDoor, 0.05, 2.15, 0.92, 2.22, -0.15, 19.35); box(g, M.screen, 0.02, 1.05, 0.62, 2.25, 0.8, 19.35); box(g, M.metal, 0.05, 0.03, 0.13, 2.27, 0.75, 19.0);
  for (const [y, h, r] of [[1.72, 0.2, 0.07], [1.92, 0.07, 0.1]]) add(new THREE.CylinderGeometry(r * 0.75, r, h, 6), y < 1.8 ? M.glass : M.shedDoor, 2.36, y + h / 2, 18.8); box(g, M.shedDoor, 0.16, 0.03, 0.03, 2.29, 2.02, 18.8);
  box(g, M.red, 0.12, 0.22, 0.16, 2.26, 1.1, 21.6);
  if (!SUMMER) bush(1.45, 22.65, 1.3, 1.25, 0.75, M.cover, g, -0.13); // barbecue onder een hoes

  // Loungehoek van vlechtwerk, tafel en kogelbarbecue.
  const y0 = -0.12;
  box(g, M.wicker, 1.8, 0.36, 0.78, 4.8, y0, 19.35); box(g, M.wicker, 1.8, 0.78, 0.13, 4.8, y0, 18.97); box(g, M.linen, 1.7, 0.09, 0.62, 4.8, y0 + 0.36, 19.4);
  box(g, M.wicker, 0.78, 0.36, 2.0, 5.35, y0, 20.85); box(g, M.wicker, 0.13, 0.78, 2.0, 5.7, y0, 20.85); box(g, M.linen, 0.62, 0.09, 1.9, 5.3, y0 + 0.36, 20.85);
  box(g, M.wicker, 0.5, 0.66, 0.95, 3.95, y0, 20.7); box(g, M.oak, 0.85, 0.05, 1.5, 3.95, y0 + 0.66, 20.7);
  const ball = add(new THREE.SphereGeometry(0.28, 24, 16), M.gloss, 4.4, 0.72, 22.1); ball.scale.y = 0.8;
  for (let i = 0; i < 3; i++) { const a = i * 2.09, m = add(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6), M.metal, 4.4 + Math.cos(a) * 0.17, 0.23, 22.1 + Math.sin(a) * 0.17); m.rotation.set(-Math.sin(a) * -0.25, 0, Math.cos(a) * 0.25); }

  // Potten en planten.
  const pot = (x, d, r, h, mat, plant, ph) => { add(new THREE.CylinderGeometry(r, r * 0.82, h, 20), mat, x, y0 + h / 2, d); if (plant) shrub(x, d, r * 2.3, ph, r * 2.3, plant, y0 + h - 0.05); };
  if (SUMMER) summerGarden(g, M, { many, shrub }); else {
  pot(2.15, 13.75, 0.19, 0.45, M.navy, M.dry, 0.42); pot(3.65, 13.75, 0.19, 0.45, M.navy, M.dry, 0.42);
  pot(3.75, 18.65, 0.17, 0.32, M.cream, M.leaf, 0.55); pot(2.5, 20.5, 0.16, 0.28, M.cream, null); pot(2.45, 21.0, 0.12, 0.2, M.terra, null); pot(3.95, 22.9, 0.3, 0.4, M.navy, M.dry, 0.35); pot(4.7, 23.0, 0.3, 0.4, M.navy, M.dry, 0.35);
  for (const [x, d, w, h, deep, mat] of [[0.2, 17.6, 0.75, 1.75, 1.3, M.silver], [0.15, 16.1, 0.55, 0.9, 1, M.silver], [0.1, 14.9, 0.45, 0.8, 0.9, M.dry], [5.5, 16.6, 0.6, 0.55, 0.9, M.ivy], [5.5, 15.6, 0.6, 0.45, 0.9, M.dry], [5.45, 14.7, 0.6, 0.4, 0.8, M.silver], [5.45, 18.2, 0.6, 0.4, 0.7, M.ivy], [1.9, 24.35, 1.15, 1.75, 1.05, M.conifer], [2.35, 25.1, 0.7, 0.75, 0.6, M.ivy]]) shrub(x, d, w, h, deep, mat);
  }

  // De paal van de pergola waar de lichtslinger aan hangt, staat er altijd.
  box(g, M.pergola, 0.13, 2.5, 0.13, 6.2, -0.2, 19.2);
  const fences = { left: { x: L, d0: 11.0, s: 7.55 / 4, n: 4, top: 1.65 }, right: { x: R, d0: 11.0, s: 7.7 / 4, n: 4, top: 1.65 } }, string = garland(g, M, fences), spots = gardenSpots(g, M, fences);

  // Meer riet over de hele lengte van de sloot, alleen in de stand Buiten. Eigen vaste toevalsreeks: rnd() is van de planten in de tuin.
  { let seed = 77123; const own = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    many(new THREE.ConeGeometry(0.05, 1, 4, 1, true).translate(0, 0.45, 0), M.reed, 2600, (o) => { const x = -36 + own() * 76, d = BANK.reed + 0.1 + own() * 2; o.position.set(x, groundY(d), -d); o.rotation.set(own() * 0.4 - 0.2, own() * 3, own() * 0.5 - 0.25); o.scale.set(1, (0.45 + own() * 0.8) * (SUMMER ? 1.5 : 1), 1); if (onDock(x, d)) o.scale.setScalar(0); }, next, false); }

  // --- tuinen van de buren, allebei naar foto's: rechts en links op de hoek
  neighbourGarden(next, M, box, { add, many, pave });
  cornerGarden(next, M, box, { add, many, pave });
  surroundings(next, M, box, { add, many, pave, verge, winter, bush, shrub });
  next.add(ferry);
  return { led, handle, night: nightLights(next, M), string, spots, cables, ready: both };
}
