// Stokke Tripp Trapp (wit): 79 hoog, 49 diep, 46 cm breed volgens Stokke; de overige maten zijn geschat van productfoto's.
// Voorkant wijst naar z+. Elke stoel bestaat uit twee meshes (wit hout, zwart metaal) met gedeelde vorm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const H = 0.79, FRONT = 0.245, LEAN = 0.345 / H, DEEP = 0.085, FOOT = 0.065, OUT = 0.23, INNER = 0.195;
const TILT = -Math.atan(LEAN), SEAT = 0.497, STEP = 0.257;
const face = (y) => FRONT - y * LEAN; // voorkant van de schuine poot op hoogte y
const shape = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
const extrude = (s, depth, bevel = 0) => new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, curveSegments: 5, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1 }).translate(0, 0, bevel);
// Vorm in het zijaanzicht (z, y), dik van x0 tot x0 + dikte.
const side = (s, x0, thick, bevel) => extrude(s, thick, bevel).rotateY(-Math.PI / 2).translate(x0 + thick, 0, 0);
const block = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
const rod = (r, len, x, y, z) => new THREE.CylinderGeometry(r, r, len, 10).toNonIndexed().rotateZ(Math.PI / 2).translate(x, y, z);

// Plank: past tussen de poten, erachter iets breder dan de stoel, met afgeronde hoeken.
function plank(y, front, back) {
  const mid = face(y) - DEEP, w = INNER + 0.012, wide = OUT + 0.012, r = 0.03, s = new THREE.Shape();
  s.moveTo(-w + r + 0.02, -front); s.lineTo(w - r - 0.02, -front); s.quadraticCurveTo(w - 0.02, -front, w - 0.015, -front + r);
  s.lineTo(w, -mid - 0.004); s.lineTo(w, -mid + 0.004); s.lineTo(wide, -mid + 0.012); s.lineTo(wide, -back - 0.015); s.quadraticCurveTo(wide, -back, wide - 0.015, -back);
  s.lineTo(-wide + 0.015, -back); s.quadraticCurveTo(-wide, -back, -wide, -back - 0.015); s.lineTo(-wide, -mid + 0.012); s.lineTo(-w, -mid + 0.004); s.lineTo(-w, -mid - 0.004);
  s.lineTo(-w + 0.015, -front + r); s.quadraticCurveTo(-w + 0.02, -front, -w + r + 0.02, -front);
  return extrude(s, 0.016, 0.003).rotateX(-Math.PI / 2).translate(0, y, 0);
}

// Rugleuning: gebogen lat die met de poten mee achterover leunt.
function slat(y, h) {
  const n = 12, w = INNER + 0.004, pts = [], bow = (x) => 0.05 * (1 - (x / w) ** 2);
  for (let i = 0; i <= n; i++) { const x = -w + 2 * w * i / n; pts.push([x, bow(x)]); }
  for (let i = n; i >= 0; i--) { const x = -w + 2 * w * i / n; pts.push([x, bow(x) + 0.015]); }
  return extrude(shape(pts), h, 0.002).rotateX(-Math.PI / 2).rotateX(TILT).translate(0, y, face(y) - DEEP * 0.4);
}

function build() {
  const wood = [], black = [];
  const back = -FRONT, heel = face(FOOT) - DEEP;
  const outline = shape([[back, 0], [FRONT, 0], [face(H), H], [face(H) - DEEP, H], [heel, FOOT], [back + 0.03, FOOT]]);
  // Binnenkant van de poot: losse blokjes met daartussen de gleuven waar de planken in schuiven.
  const part = (a, b) => shape([[face(a), a], [face(b), b], [face(b) - DEEP, b], [face(a) - DEEP, a]]);
  const blocks = [shape([[back, 0], [FRONT, 0], [face(0.13), 0.13], [face(0.13) - DEEP, 0.13], [heel, FOOT], [back + 0.03, FOOT]])];
  let y = 0.13; for (; y < 0.56; y += 0.04) blocks.push(part(y + 0.012, y + 0.04));
  blocks.push(part(y, H));
  for (const k of [-1, 1]) {
    wood.push(side(outline, k > 0 ? OUT - 0.02 : -OUT, 0.02, 0.003), side(blocks, k > 0 ? INNER : -OUT + 0.02, 0.015, 0));
    for (const [h, z] of [[0.7, face(0.7) - DEEP * 0.45], [0.605, face(0.605) - DEEP * 0.45], [0.4, face(0.4) - DEEP / 2], [0.085, face(0.085) - DEEP / 2], [0.034, -0.06]]) black.push(rod(0.005, 0.002, k * OUT, h, z)); // schroeven
    for (const z of [back + 0.035, FRONT - 0.035]) black.push(block(0.034, 0.004, 0.05, k * (OUT - 0.0175), -0.001, z)); // viltjes
  }
  wood.push(plank(SEAT, 0.2, -0.13), plank(STEP, 0.275, -0.02), slat(0.565, 0.08), slat(0.675, 0.08), block(INNER * 2, 0.05, 0.02, 0, 0.034, -0.06));
  for (const h of [0.4, 0.085]) black.push(rod(0.007, INNER * 2, 0, h, face(h) - DEEP / 2));
  return [mergeGeometries(wood), mergeGeometries(black)];
}

let parts;
export function trippTrapp(M) {
  parts ??= build();
  const g = new THREE.Group();
  for (const [i, mat] of [M.white, M.black].entries()) { const m = new THREE.Mesh(parts[i], mat); m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}
