// Tweede tuinverlichting: vier grondspots in de borders die op de schutting schijnen, en de lantaarn aan de schuur.
// Alle vijf zitten aan één schakelaar (light.tuinspots).
import * as THREE from 'three';

const WARM = '#ffcf8f', GROUND = -0.13;
export const SPOTS = [['left', 16.85], ['left', 14.3], ['right', 17.3], ['right', 14.2]];

export function gardenSpots(g, M, { left, right }) { // left en right: { x, d0, s, n, top } van de schuttingen
  const smooth = THREE.MathUtils.smoothstep, group = new THREE.Group(); group.name = 'tuinspots'; g.add(group);
  const glow = new THREE.MeshStandardMaterial({ color: '#efe6d6', emissive: WARM, emissiveIntensity: 0, roughness: 0.3 });
  const mesh = (geo, mat, x, y, d) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, -d); group.add(m); return m; };
  const paint = (w, h, fn) => { // zwart-wit plaatje: hoe sterk het licht waar valt
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), im = c.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = 255 * fn((i + 0.5) / w * 2 - 1, 1 - (j + 0.5) / h); im.data.set([k, k, k, 255], (j * w + i) * 4); }
    c.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.channel = 1; return t;
  };
  // Bundel van een grondspot: smal onderaan, breder en zachter naar boven. En een ronde vlek voor de lantaarn.
  const cone = paint(128, 128, (x, y) => { const half = 0.3 + 0.62 * y; return smooth(y, 0, 0.12) * (1 - smooth(Math.abs(x), half * 0.25, half)) / (1 + 2.6 * y * y); });
  const disc = paint(64, 64, (x, y) => Math.max(0, 1 - Math.hypot(x, y * 2 - 1)) ** 1.6);
  const add = { color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
  const washes = [];
  // Vlak met licht erop. list: rechthoeken [x, z0, z1, y0, y1, nulpunt van de planken]; het licht zelf loopt van middle ± wide en van low tot high.
  const wash = (map, alphaMap, list, power) => {
    const pos = [], uv = [], uv1 = [];
    for (const [x, z0, z1, y0, y1, zero, middle, wide, low, high] of list) for (const [z, y] of [[z0, y0], [z1, y0], [z1, y1], [z0, y0], [z1, y1], [z0, y1]]) { pos.push(x, y, z); uv.push(z - zero, y); uv1.push(0.5 + (z - middle) / wide / 2, (y - low) / (high - low)); }
    const geo = new THREE.BufferGeometry(); for (const [k, l, n] of [['position', pos, 3], ['uv', uv, 2], ['uv1', uv1, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(l, n));
    const m = new THREE.MeshBasicMaterial({ ...add, map, alphaMap, side: THREE.DoubleSide }); group.add(new THREE.Mesh(geo, m)); washes.push([m, power]);
  };

  const rects = [], halos = [], lights = [], lamp = (x, y, d, power, far) => { const l = new THREE.PointLight(WARM, 0, far, 1.4); l.position.set(x, y, -d); group.add(l); lights.push([l, power]); };
  for (const [side, d] of SPOTS) {
    const f = side === 'left' ? left : right, k = side === 'left' ? 1 : -1, x = f.x + k * 0.5, wide = 0.95;
    // Zwart spotje op een pin, schuin omhoog naar de schutting gericht.
    mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.12, 6), M.black, x, GROUND + 0.05, d);
    const head = mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.1, 14), M.black, x, GROUND + 0.14, d), lens = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.006, 14), glow, x - k * 0.036, GROUND + 0.177, d);
    head.rotation.z = lens.rotation.z = k * 0.8; head.castShadow = true; lens.name = 'tuinspot'; halos.push(new THREE.Vector3(x - k * 0.05, GROUND + 0.19, -d));
    for (let i = 0; i < f.n; i++) { // per scherm, zodat de betonpalen donker blijven
      const middle = -(f.d0 + (i + 0.5) * f.s), half = (f.s - 0.1) / 2, z0 = Math.max(middle - half, -d - wide), z1 = Math.min(middle + half, -d + wide);
      if (z0 < z1) rects.push([f.x + k * 0.033, z0, z1, -0.2, f.top, middle, -d, wide, -0.2, f.top]);
    }
    if (d === 17.3) lamp(x - k * 0.1, GROUND + 0.45, d, 0.7, 2); // hier hangt klimop voor de schutting: die heeft echt licht nodig. De andere niet, dat scheelt rekenwerk op een iPad
  }
  wash(M.planksUp.map, cone, rects, 3);

  // Lantaarn aan de schuur: het glas brandt, met licht op het hout en de deur.
  const [lx, ly, ld] = [2.36, 1.82, 18.8]; mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.16, 10), glow, lx, ly, ld).name = 'schuurlamp'; halos.push(new THREE.Vector3(lx, ly, -ld));
  const on = (x, d0, d1, y0, y1) => [x, -d1, -d0, y0, y1, 0, -ld, 1.25, ly - 1.45, ly + 1.05];
  wash(M.shedWood.map, disc, [on(2.206, 18.65, 20.05, 0.35, 2.52)], 2.6); wash(null, disc, [on(2.249, 18.89, 19.81, 0.35, 2.0)], 0.35);
  lamp(lx + 0.3, ly - 0.1, ld, 1.1, 3);

  const halo = new THREE.PointsMaterial({ ...add, map: paint(64, 64, (x, y) => Math.max(0, 1 - Math.hypot(x, y * 2 - 1)) ** 2), size: 0.6 }); halo.map.channel = 0;
  group.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(halos), halo));
  return (level, daylight) => { // level: 0 is uit, 1 is vol
    const dark = level * (1 - daylight * 0.8); glow.emissiveIntensity = level * 3; halo.color.set(WARM).multiplyScalar(dark); halo.visible = level > 0;
    for (const [m, power] of washes) { m.color.set('#ffc27a').multiplyScalar(dark * power); m.visible = level > 0; }
    for (const [l, power] of lights) l.intensity = dark * power;
  };
}
