// Lichtslinger in de achtertuin, naar foto: langs beide schuttingen, over de schuur en met een boog naar de pergola van de buren.
// Hij gaat samen aan en uit met de buitenlampen achter (light.achtertuin) en heeft geen eigen knop.
import * as THREE from 'three';

const WARM = '#ffcf8f';

export function garland(g, M, { left, right }) { // left en right: { x, d0, s, n, top } van de schuttingen
  const v = (x, y, d) => new THREE.Vector3(x, y, -d), rope = [], spots = [];
  // Een boog tussen twee haakjes, met n lampjes (het eerste aan het haakje).
  const swag = (a, b, drop, n) => {
    const at = (t) => a.clone().lerp(b, t).add(new THREE.Vector3(0, -drop * 4 * t * (1 - t), 0));
    for (let i = 0; i < 10; i++) rope.push(at(i / 10));
    for (let i = 0; i < n; i++) spots.push(at((i + 0.25) / n));
  };
  const lx = left.x + 0.09, rx = right.x - 0.09, hook = (f, x, i) => v(x, f.top - 0.05, f.d0 + i * f.s + (i ? -0.02 : 0.1));
  for (let i = 0; i < left.n; i++) swag(hook(left, lx, i), hook(left, lx, i + 1), 0.55, 4);
  const shed = [v(0.12, 1.78, 18.6), v(1.15, 1.86, 18.6), v(2.12, 1.8, 18.6), v(2.24, 2.6, 18.6)], pole = v(6.11, 2.28, 19.12);
  swag(hook(left, lx, left.n), shed[0], 0.02, 1); swag(shed[0], shed[1], 0.16, 3); swag(shed[1], shed[2], 0.16, 3); swag(shed[2], shed[3], 0, 1);
  swag(shed[3], pole, 0.42, 8); swag(pole, hook(right, rx, right.n), 0.05, 2);
  for (let i = right.n; i > 0; i--) swag(hook(right, rx, i), hook(right, rx, i - 1), 0.55, 4);
  rope.push(hook(right, rx, 0));

  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rope, false, 'centripetal'), rope.length * 2, 0.007, 5), M.black); g.add(wire);
  const o = new THREE.Object3D(), put = (geo, mat, dy) => { const m = new THREE.InstancedMesh(geo, mat, spots.length); spots.forEach((p, i) => { o.position.set(p.x, p.y + dy, p.z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); g.add(m); return m; };
  const glass = new THREE.MeshStandardMaterial({ color: '#efe6d6', emissive: WARM, emissiveIntensity: 0, roughness: 0.25 });
  put(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 8), M.black, -0.02); put(new THREE.SphereGeometry(0.036, 12, 10), glass, -0.075).name = 'slinger';

  // Zachte ronde vlek, voor de gloed om elk lampje en het licht op het hout.
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), im = c.createImageData(64, 64);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const k = 255 * Math.max(0, 1 - Math.hypot(i - 31.5, j - 31.5) / 31) ** 2; im.data.set([k, k, k, 255], (j * 64 + i) * 4); }
  c.putImageData(im, 0, 0); const soft = new THREE.CanvasTexture(cv), soft1 = new THREE.CanvasTexture(cv); soft1.channel = 1;
  const add = { color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
  const halo = new THREE.PointsMaterial({ ...add, map: soft, size: 0.55 });
  g.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(spots.map((p) => new THREE.Vector3(p.x, p.y - 0.075, p.z))), halo));

  // Licht op het hout: per lampje een vlek, afgesneden op de rand van het scherm, met de planken er doorheen.
  const wash = (mat, list) => { // list: [vlak, lampjes]; vlak: { at(u, y), u0, u1, y0, y1, zero }
    const pos = [], uv = [], uv1 = [], R = 0.62;
    for (const [f, dots] of list) for (const [u, y] of dots) {
      const a = Math.max(f.u0, u - R), b = Math.min(f.u1, u + R), lo = Math.max(f.y0, y - R * 1.25), hi = Math.min(f.y1, y + R); if (a >= b || lo >= hi) continue;
      for (const [s, t] of [[a, lo], [b, lo], [b, hi], [a, lo], [b, hi], [a, hi]]) { pos.push(...f.at(s, t)); uv.push(s - f.zero, t); uv1.push(0.5 + (s - u) / R / 2, 0.5 + (t - y) / (t < y ? R * 1.25 : R) / 2); }
    }
    const geo = new THREE.BufferGeometry(); for (const [k, list_, n] of [['position', pos, 3], ['uv', uv, 2], ['uv1', uv1, 2]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(list_, n));
    const m = new THREE.MeshBasicMaterial({ ...add, map: mat.map, alphaMap: soft1, side: THREE.DoubleSide }); g.add(new THREE.Mesh(geo, m)); return m;
  };
  const panels = (f, x) => Array.from({ length: f.n }, (_, i) => { const mid = -(f.d0 + (i + 0.5) * f.s), half = (f.s - 0.1) / 2; return [{ at: (u, y) => [x, y, u], u0: mid - half, u1: mid + half, y0: -0.2, y1: f.top, zero: mid }, spots.filter((p) => Math.abs(p.x - x) < 0.2 && p.z > -18.75).map((p) => [p.z, p.y - 0.075])]; });
  const wood = [wash(M.planksUp, [...panels(left, left.x + 0.031), ...panels(right, right.x - 0.031)]), wash(M.shedWood, [[{ at: (u, y) => [u, y, -18.64], u0: -1.4, u1: 2.2, y0: -0.2, y1: 2.5, zero: 0 }, spots.filter((p) => p.x > 0 && p.x < 2.6 && p.z < -18.5).map((p) => [p.x, p.y - 0.075])]])];

  // Twee zachte lampen voor het gras, de struiken en de loungehoek.
  const lights = [[2.8, 1.7, 15.6], [3.6, 2.0, 19.3]].map((p) => { const l = new THREE.PointLight(WARM, 0, 4.3, 1.3); l.position.copy(v(...p)); g.add(l); return l; });
  return (on, daylight) => {
    const k = on ? 1 : 0, dark = k * (1 - daylight * 0.8);
    glass.emissiveIntensity = k * 3; halo.color.set(WARM).multiplyScalar(dark * 1.1); halo.visible = on;
    for (const m of wood) { m.color.set('#ffc27a').multiplyScalar(dark * 2.2); m.visible = on; }
    for (const l of lights) l.intensity = dark * 3;
  };
}
