// Quatt-warmtepomp voor het huis (één buitenunit van 105 x 70 x 38 cm), naar foto: zandkleurige kast, zwarte voorkant met golvende lijnen en een houtkleurige golf onderaan. Hij staat op twee zwarte voeten in een grindbak.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 1.05, H = 0.7, D = 0.38, FOOT = 0.14;
const canvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// Voorkant: lijnen die in het midden van hoog naar laag golven, met daaronder de houtkleurige rand en de naam.
const front = () => canvas(1536, 1024, (c, w, h) => {
  c.fillStyle = '#17181a'; c.fillRect(0, 0, w, h);
  const wave = (x) => { const t = Math.min(1, Math.max(0, (x / w - 0.22) / 0.56)); return t * t * (3 - 2 * t); }; // 0 links, 1 rechts
  c.strokeStyle = '#b9bbba'; c.lineWidth = 6;
  for (let i = 0; i < 46; i++) { const k = i / 45, y0 = 28 + k * 905, lift = 150 * Math.sin(Math.PI * Math.min(1, k * 0.5 + 0.02)) ** 2; c.beginPath(); for (let x = 0; x <= w; x += 12) c.lineTo(x, y0 - lift * wave(x)); c.stroke(); }
  const wood = c.createLinearGradient(0, 0, w, 0); wood.addColorStop(0, '#a9743a'); wood.addColorStop(0.55, '#c98f4b'); wood.addColorStop(1, '#b57f40');
  c.fillStyle = wood; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 12) c.lineTo(x, 960 - 165 * wave(x)); c.lineTo(w, h); c.fill();
  c.fillStyle = '#1d1a16'; c.font = '500 104px "Segoe UI", Arial, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('Quatt', w - 62, 905);
});

// x en d: het midden van de kast. De voorkant kijkt naar de straat.
export function heatPump(parent, M, box, x, d, ground) {
  const g = new THREE.Group(); g.name = 'warmtepomp'; g.position.set(x, ground, -d); parent.add(g);
  const sand = new THREE.MeshStandardMaterial({ color: '#b9aa97', roughness: 0.5, metalness: 0.15 }), face = new THREE.MeshStandardMaterial({ map: front(), roughness: 0.45 });
  const put = (geo, mat, px, py, pz, name) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; if (name) m.name = name; g.add(m); return m; };
  // Grindbak: betonnen banden met split erin, tot tegen de gevel.
  const bw = W + 0.1, bd = 0.84, z0 = 0.06, t = 0.06, bed = new THREE.PlaneGeometry(bw - t * 2, bd - t * 2), uv = bed.attributes.uv, p = bed.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i));
  put(bed, M.gravel, 0, 0.055, z0, 'grindbak').rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) { put(new THREE.BoxGeometry(bw, 0.09, t), M.concrete, 0, 0.045, z0 + s * (bd - t) / 2); put(new THREE.BoxGeometry(t, 0.09, bd - t * 2), M.concrete, s * (bw - t) / 2, 0.045, z0); }
  // Voeten met montagerail, en daarop de kast.
  for (const s of [-1, 1]) { put(new RoundedBoxGeometry(0.15, 0.1, 0.5, 3, 0.02), M.black, s * 0.34, 0.105, 0); put(new THREE.BoxGeometry(0.05, 0.03, 0.42), M.metal, s * 0.34, 0.17, 0); }
  const y = 0.045 + FOOT, mid = y + H / 2;
  put(new RoundedBoxGeometry(W, H, D, 5, 0.045), sand, 0, mid, 0);
  put(new RoundedBoxGeometry(W - 0.012, H - 0.012, 0.03, 4, 0.014), M.black, 0, mid, D / 2);
  put(new THREE.PlaneGeometry(W - 0.05, H - 0.05), face, 0, mid, D / 2 + 0.0165, 'warmtepomp-voorkant');
  // Roosters opzij.
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) put(new THREE.BoxGeometry(0.004, 0.014, 0.2), M.black, s * W / 2, y + 0.11 + i * 0.03, 0.02);
  return g;
}
