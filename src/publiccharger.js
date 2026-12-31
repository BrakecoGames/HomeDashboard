// Openbare laadpaal met parkeerbord bij de speeltuin, naar foto: blauwe zuil met schuin bovenvlak, zilveren voet en een P-bord voor de twee vakken ernaast.
import * as THREE from 'three';

const draw = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const BLUE = '#24457c', SIGN = '#1a4fa8';

function round(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
// Auto van opzij, zoals op het bord.
function sideCar(c, x, y, s) {
  c.beginPath(); for (const [i, [a, b]] of [[-1, 0.12], [-0.98, -0.1], [-0.55, -0.16], [-0.3, -0.42], [0.3, -0.42], [0.55, -0.16], [0.95, -0.1], [1, 0.12]].entries()) c[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s); c.closePath(); c.fill();
  const ink = c.fillStyle; for (const a of [-0.58, 0.58]) { c.fillStyle = '#f4f5f5'; c.beginPath(); c.arc(x + a * s, y + 0.12 * s, 0.22 * s, 0, 7); c.fill(); c.fillStyle = ink; c.beginPath(); c.arc(x + a * s, y + 0.12 * s, 0.15 * s, 0, 7); c.fill(); }
  c.fillStyle = '#f4f5f5'; for (const [a, b] of [[-0.24, -0.02], [0.03, 0.24]]) c.fillRect(x + a * s, y - 0.35 * s, (b - a) * s, 0.17 * s); c.fillStyle = ink;
}

export function publicCharger(parent, M, x, y, d) {
  const g = new THREE.Group(); g.name = 'laadpaal-speeltuin'; g.position.set(x, y, -d); parent.add(g);
  const put = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const flat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.45, ...o });

  // Zuil: van opzij een blok met een schuin bovenvlak dat naar de straat afloopt.
  const w = 0.32, deep = 0.26, h = 1.46, side = new THREE.Shape([[-deep / 2, 0], [deep / 2, 0], [deep / 2, h - 0.09], [-deep / 2, h]].map(([a, b]) => new THREE.Vector2(a, b)));
  const column = put(new THREE.ExtrudeGeometry(side, { depth: w, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0), flat({ color: BLUE }), 0, 0, 0); column.name = 'zuil';
  put(new THREE.BoxGeometry(0.46, 0.05, 0.4), M.concrete, 0, 0, 0);
  const front = draw(320, 1360, (c) => {
    c.fillStyle = BLUE; c.fillRect(0, 0, 320, 1360); c.strokeStyle = '#e4eaf2'; c.fillStyle = '#e4eaf2'; c.lineWidth = 5;
    round(c, 50, 70, 130, 130, 14); c.stroke(); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(82 + (i % 3) * 33, 112 + Math.floor(i / 3) * 44, 11, 0, 7); c.stroke(); } // pasjes
    round(c, 212, 60, 62, 150, 10); c.fillStyle = '#cdd3da'; c.fill(); c.fillStyle = '#1a2230'; c.fillRect(224, 76, 38, 52); // kaartlezer met scherm
    c.fillStyle = '#e4eaf2'; c.beginPath(); c.moveTo(176, 262); c.lineTo(128, 350); c.lineTo(160, 350); c.lineTo(144, 422); c.lineTo(196, 326); c.lineTo(163, 326); c.closePath(); c.fill(); // bliksem
    c.lineWidth = 9; c.beginPath(); c.moveTo(60, 1130); c.quadraticCurveTo(70, 1000, 160, 900); c.stroke(); // tak met blaadjes
    for (const [a, b, r] of [[74, 1010, -0.5], [112, 1040, 1.0], [96, 930, -0.4], [150, 985, 1.0], [130, 860, -0.3], [196, 930, 1.0], [180, 850, 0.4], [232, 880, 1.1]]) { c.save(); c.translate(a, b); c.rotate(r); c.beginPath(); c.ellipse(0, 0, 15, 36, 0, 0, 7); c.fill(); c.restore(); }
    round(c, 60, 1168, 150, 92, 26); c.fill(); c.fillStyle = BLUE; round(c, 80, 1182, 110, 34, 10); c.fill(); for (const a of [84, 186]) { c.beginPath(); c.arc(a, 1238, 9, 0, 7); c.fill(); } // auto van voren met snoer
    c.beginPath(); c.moveTo(210, 1230); c.bezierCurveTo(262, 1240, 236, 1130, 262, 1090); c.stroke();
  });
  put(new THREE.PlaneGeometry(w - 0.004, h - 0.1), flat({ map: front }), 0, (h - 0.1) / 2, deep / 2 + 0.003);
  put(new THREE.BoxGeometry(w + 0.012, 0.09, deep + 0.012), M.metal, 0, 0.045, 0);
  for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20).rotateZ(Math.PI / 2), M.black, s * (w / 2 + 0.012), 0.98, 0); } // aan elke kant een contactdoos

  const PX = 0.42, PZ = -0.52; // achter de haag, aan de kant van de stoep
  // Bord op een eigen paal, met pijlen naar beide vakken.
  const post = put(new THREE.CylinderGeometry(0.026, 0.026, 3.1, 14), M.metal, PX, 1.55, PZ); post.name = 'bordpaal';
  const board = (bw, bh, py, map) => { put(new THREE.BoxGeometry(bw, bh, 0.012), M.metal, PX, py, PZ + 0.035); const m = put(new THREE.PlaneGeometry(bw - 0.006, bh - 0.006), flat({ map }), PX, py, PZ + 0.042); m.castShadow = false; return m; };
  board(0.46, 0.84, 2.72, draw(460, 840, (c) => {
    c.fillStyle = '#f4f5f5'; c.fillRect(0, 0, 460, 840); c.lineWidth = 8; c.strokeStyle = '#1b1d20'; round(c, 12, 12, 436, 816, 26); c.stroke();
    c.fillStyle = SIGN; round(c, 60, 46, 340, 340, 30); c.fill(); c.lineWidth = 8; c.strokeStyle = '#fff'; round(c, 74, 60, 312, 312, 20); c.stroke();
    c.fillStyle = '#fff'; c.font = '700 290px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', 234, 228);
    c.fillStyle = '#15171a'; sideCar(c, 230, 480, 150); c.font = '700 54px Arial, sans-serif'; ['uitsluitend', 'laden', 'elektrische', 'voertuigen'].forEach((t, i) => c.fillText(t, 230, 580 + i * 62));
  })).name = 'parkeerbord';
  board(0.46, 0.24, 2.165, draw(460, 240, (c) => {
    c.fillStyle = '#f4f5f5'; c.fillRect(0, 0, 460, 240); c.lineWidth = 8; c.strokeStyle = '#1b1d20'; round(c, 10, 10, 440, 220, 22); c.stroke(); c.fillStyle = '#15171a';
    for (const s of [-1, 1]) { c.save(); c.translate(230 + s * 105, 118); c.rotate(-s * Math.PI / 4); c.fillRect(-13, -80, 26, 100); c.beginPath(); c.moveTo(-44, 12); c.lineTo(44, 12); c.lineTo(0, 78); c.closePath(); c.fill(); c.restore(); }
  }));
  return g;
}
