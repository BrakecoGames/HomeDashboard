// Alle texturen worden in de browser getekend: geen losse bestanden nodig.
import * as THREE from 'three';
import { PLANTS } from './season.js';

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

function texture(c, meters, srgb) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / meters, 1 / meters);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Hoogtekaart (grijs) omzetten naar een normal map.
function normalFrom(hc, strength) {
  const n = hc.width;
  const src = hc.getContext('2d').getImageData(0, 0, n, n).data;
  const [c, g] = canvas(n);
  const out = g.createImageData(n, n);
  const h = (x, y) => src[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h(x - 1, y) - h(x + 1, y)) * strength;
    const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    out.data[i] = (dx / l * 0.5 + 0.5) * 255;
    out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
    out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
    out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
}

// draw(kleurCtx, hoogteCtx, size) tekent beide kaarten.
function material(meters, size, strength, draw, opts = {}) {
  const [cc, cg] = canvas(size), [hc, hg] = canvas(size);
  draw(cg, hg, size);
  return new THREE.MeshStandardMaterial({
    map: texture(cc, meters, true),
    normalMap: texture(normalFrom(hc, strength), meters, false),
    roughness: 0.85, ...opts,
  });
}

const shade = (r, g, b, v) => `rgb(${r * v | 0},${g * v | 0},${b * v | 0})`;

function noise(ctx, n, count, alpha, max = 3) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${alpha * rnd()})` : `rgba(0,0,0,${alpha * rnd()})`;
    const s = 1 + rnd() * max;
    ctx.fillRect(rnd() * n, rnd() * n, s, s);
  }
}

export function makeMaterials() {
  const brick = material(1.76, 512, 2.2, (c, h, n) => {
    c.fillStyle = '#4b3a35'; c.fillRect(0, 0, n, n);
    h.fillStyle = '#333'; h.fillRect(0, 0, n, n);
    const rows = 28, bw = n / 8, bh = n / rows;
    for (let r = 0; r < rows; r++) for (let i = -1; i < 9; i++) {
      seed = 1000 + r * 97 + ((i + 8) % 8) * 13; rnd(); rnd();
      const v = 0.62 + rnd() * 0.55, x = i * bw + (r % 2) * bw / 2;
      c.fillStyle = shade(122, 55 + rnd() * 12, 42, v);
      c.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      h.fillStyle = shade(255, 255, 255, 0.7 + rnd() * 0.2);
      h.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
    noise(c, n, 9000, 0.12);
  });

  const siding = material(1.36, 512, 5, (c, h, n) => {
    const rows = 8, s = n / rows;
    for (let r = 0; r < rows; r++) {
      const v = 0.95 + rnd() * 0.08;
      c.fillStyle = shade(103, 126, 134, v); c.fillRect(0, r * s, n, s);
      const g = h.createLinearGradient(0, r * s, 0, (r + 1) * s);
      g.addColorStop(0, '#666'); g.addColorStop(0.9, '#eee'); g.addColorStop(0.93, '#111'); g.addColorStop(1, '#222');
      h.fillStyle = g; h.fillRect(0, r * s, n, s);
      c.fillStyle = 'rgba(20,35,45,.5)'; c.fillRect(0, (r + 1) * s - 4, n, 4);
    }
    noise(c, n, 3000, 0.05);
  }, { roughness: 0.7 });

  const roof = material(2.4, 512, 5, (c, h, n) => {
    const cols = 8, rows = 7, w = n / cols, t = n / rows;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      c.fillStyle = shade(50, 50, 53, 0.9 + rnd() * 0.18);
      c.fillRect(i * w, r * t, w + 1, t + 1);
      for (let x = 0; x < w; x++) {
        const wave = 0.5 + 0.4 * Math.sin(x / w * Math.PI * 2);
        const g = h.createLinearGradient(0, r * t, 0, (r + 1) * t);
        g.addColorStop(0, shade(255, 255, 255, wave * 0.6));
        g.addColorStop(0.92, shade(255, 255, 255, wave * 0.6 + 0.35));
        g.addColorStop(1, '#000');
        h.fillStyle = g; h.fillRect(i * w + x, r * t, 1.5, t);
      }
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(i * w, (r + 1) * t - 5, w + 1, 5);
    }
  }, { roughness: 0.6 });

  const boards = (R, G, B, rows, dark) => material(2.4, 1024, 1.2, (c, h, n) => {
    const t = n / rows;
    h.fillStyle = '#ccc'; h.fillRect(0, 0, n, n);
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * n * 0.5;
      while (x < n) {
        const len = n * (0.35 + rnd() * 0.4), v = 0.82 + rnd() * 0.32;
        c.fillStyle = shade(R, G, B, dark ? v : 0.92 + (v - 0.82) * 0.5); c.fillRect(x, r * t, len, t);
        for (let k = 0; k < 26; k++) {
          c.fillStyle = `rgba(70,38,14,${rnd() * 0.13})`;
          c.fillRect(x + rnd() * len * 0.5, r * t + rnd() * t, len * (0.2 + rnd() * 0.5), 1 + rnd() * 1.5);
        }
        c.fillStyle = 'rgba(40,20,8,.55)'; c.fillRect(x, r * t, 2, t); c.fillRect(x, r * t, len, 1.5);
        h.fillStyle = '#444'; h.fillRect(x, r * t, 3, t); h.fillRect(x, r * t, len, 2);
        x += len;
      }
    }
  }, { roughness: 0.5 });
  const wood = boards(168, 118, 74, 13, true), planks = boards(190, 162, 132, 10, false);

  const tiles = (r, g, b, count, meters) => material(meters, 512, 1.5, (c, h, n) => {
    const s = n / count;
    c.fillStyle = shade(r, g, b, 0.62); c.fillRect(0, 0, n, n);
    h.fillStyle = '#555'; h.fillRect(0, 0, n, n);
    for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
      c.fillStyle = shade(r, g, b, 0.92 + rnd() * 0.1); c.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
      h.fillStyle = '#ccc'; h.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
    }
    noise(c, n, 5000, 0.05);
  }, { roughness: 0.45 });

  // Visgraat: planken van 13 x 65 cm, schuin op de muren.
  const herringbone = material(1.3, 1000, 1.2, (c, h, n) => {
    const k = 5, s = n / (2 * k), tone = {};
    h.fillStyle = '#ccc'; h.fillRect(0, 0, n, n);
    for (let y = 0; y < 2 * k; y++) for (let x = 0; x < 2 * k; x++) {
      const m = (((x - y) % (2 * k)) + 2 * k) % (2 * k), flat = m < k, P = 2 * k;
      const id = flat ? `h${(x - m + P) % P},${y}` : `v${x},${(y - (2 * k - 1 - m) + P) % P}`;
      const v = (tone[id] ??= 0.88 + rnd() * 0.2), X = x * s, Y = y * s;
      c.fillStyle = shade(172, 150, 127, v); c.fillRect(X, Y, s + 1, s + 1);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = `rgba(105,72,40,${rnd() * 0.13})`; const o = rnd() * s;
        if (flat) c.fillRect(X, Y + o, s, 1 + rnd() * 2); else c.fillRect(X + o, Y, 1 + rnd() * 2, s);
      }
      const line = (a, b, w, d) => { c.fillStyle = 'rgba(70,45,22,.6)'; c.fillRect(a, b, w, d); h.fillStyle = '#444'; h.fillRect(a, b, w, d); };
      if (flat) { line(X, Y, s, 2); if (m === 0) line(X, Y, 2, s); } else { line(X, Y, 2, s); if (m === 2 * k - 1) line(X, Y, s, 2); }
    }
  }, { roughness: 0.55 });
  herringbone.map.rotation = herringbone.normalMap.rotation = Math.PI / 4;

  const wallpaper = material(1.2, 512, 1.5, (c, h, n) => {
    c.fillStyle = '#cfc4b0'; c.fillRect(0, 0, n, n); h.fillStyle = '#777'; h.fillRect(0, 0, n, n);
    for (let i = 0; i < 16; i++) {
      const p = Array.from({ length: 6 }, () => rnd() * n);
      for (const [g, col] of [[c, '#eee7d9'], [h, '#ddd']]) for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
        g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.moveTo(p[0] + ox, p[1] + oy); g.quadraticCurveTo(p[2] + ox, p[3] + oy, p[4] + ox, p[5] + oy); g.stroke();
      }
    }
  });

  // Goudkleurig behang met waaiers (overloop).
  const fans = material(1.3, 1024, 2, (c, h, n) => {
    c.fillStyle = '#a98d62'; c.fillRect(0, 0, n, n); h.fillStyle = '#666'; h.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * n, y = rnd() * n, r = 90 + rnd() * 60, a = rnd() * 6.28, wide = 1.5 + rnd() * 1.2, v = 0.82 + rnd() * 0.3;
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
        const X = x + ox, Y = y + oy; if (X < -160 || X > n + 160 || Y < -160 || Y > n + 160) continue;
        for (const [g, col] of [[c, shade(180, 150, 105, v)], [h, '#999']]) { g.fillStyle = col; g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, r, a, a + wide); g.fill(); }
        for (let k = 0; k <= 26; k++) {
          const q = a + (wide * k) / 26; const line = (g, col) => { g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(q) * r, Y + Math.sin(q) * r); g.stroke(); };
          line(c, k % 2 ? 'rgba(235,212,165,.5)' : 'rgba(95,70,38,.4)'); line(h, k % 2 ? '#eee' : '#444');
        }
      }
    }
  }, { roughness: 0.5 });

  // Beige behang met glanzende rozetten (slaapkamer).
  const rosettes = material(1.2, 512, 0.8, (c, h, n) => {
    c.fillStyle = '#c9baa0'; c.fillRect(0, 0, n, n); h.fillStyle = '#777'; h.fillRect(0, 0, n, n);
    for (const [x, y] of [[0, 0], [n, 0], [0, n], [n, n], [n / 2, n / 2]]) for (const [g, col] of [[c, '#e2d7c2'], [h, '#bbb']]) {
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 5;
      for (const r of [60, 95]) { g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(x + Math.cos(k * 1.0472) * r, y + Math.sin(k * 1.0472) * r); g.stroke(); }
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * 1.0472) * 26, y + Math.sin(k * 1.0472) * 26, 20, 9, k * 1.0472, 0, 6.3); g.fill(); }
    }
  }, { roughness: 0.55 });

  // Eigen tekening voor de muur in de kinderkamer: lucht, wolken, bomen, busje en auto.
  const mural = material(3.17, 1024, 0.01, (c, h, n) => {
    h.fillStyle = '#888'; h.fillRect(0, 0, n, n);
    const g = c.createLinearGradient(0, n * 0.15, 0, n); g.addColorStop(0, '#9dbfae'); g.addColorStop(0.5, '#e6e6d8'); g.addColorStop(0.8, '#efeadb'); c.fillStyle = g; c.fillRect(0, 0, n, n);
    const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); };
    for (const [x, y, s, col] of [[260, 330, 1, '#f1efe6'], [560, 440, 1.5, '#a9cdd0'], [800, 350, 0.9, '#d5e2dc']]) for (const [a, b, r] of [[-50, 8, 26], [-18, -10, 36], [22, -4, 32], [54, 10, 22]]) dot(x + a * s, y + b * s, r * s, col);
    for (let i = 0; i < 70; i++) dot(i * 15, 905 + Math.sin(i * 0.6) * 14, 34, i % 2 ? '#a9b87a' : '#bcc890');
    c.fillStyle = '#7f9a55'; c.fillRect(0, 920, n, n);
    for (const [x, s] of [[70, 1.15], [180, 0.7], [960, 1.05], [880, 0.6]]) {
      c.strokeStyle = '#7b6650'; c.lineCap = 'round';
      for (let k = 0; k < 9; k++) { const y = 900 - k * 62 * s, d = k % 2 ? 1 : -1; c.lineWidth = (20 - k * 1.7) * s; c.beginPath(); c.moveTo(x, y + 30); c.lineTo(x, y - 45 * s); c.stroke(); if (k > 1) { c.lineWidth = 6 * s; c.beginPath(); c.moveTo(x, y); c.lineTo(x + d * 80 * s, y - 40 * s); c.stroke(); for (let j = 0; j < 9; j++) { c.fillStyle = j % 2 ? '#6f9a62' : '#8fb27a'; c.beginPath(); c.ellipse(x + d * (40 + rnd() * 60) * s, y - (15 + rnd() * 50) * s, 20 * s, 7 * s, rnd() * 3, 0, 6.3); c.fill(); } } }
    }
    const wheel = (x, y) => { dot(x, y, 22, '#2e2c2a'); dot(x, y, 11, '#d9d4c8'); };
    c.fillStyle = '#d2592a'; c.beginPath(); c.roundRect(390, 790, 250, 90, 18); c.fill(); c.fillStyle = '#f0ece0'; c.beginPath(); c.roundRect(396, 735, 238, 62, 22); c.fill();
    c.fillStyle = '#5d7480'; for (let i = 0; i < 4; i++) c.fillRect(412 + i * 54, 748, 42, 36); wheel(445, 882); wheel(588, 882);
    c.fillStyle = '#a9c6cc'; c.beginPath(); c.arc(760, 862, 58, Math.PI, 0); c.fill(); c.beginPath(); c.roundRect(690, 845, 150, 38, 16); c.fill(); wheel(722, 884); wheel(806, 884);
    for (const [x, y] of [[330, 480], [420, 590], [690, 560], [820, 520], [610, 330]]) for (const k of [-1, 1]) { c.fillStyle = x % 20 ? '#d0703c' : '#4d8796'; c.beginPath(); c.ellipse(x + k * 8, y, 9, 5, k * 0.6, 0, 6.3); c.fill(); }
  }, { roughness: 0.9 });

  // Eigen tekening voor de zolderkamer: boerenerf met schuur, koe, varken en zonnebloemen.
  const farm = material(3.65, 1024, 0.01, (c, h, n) => {
    h.fillStyle = '#888'; h.fillRect(0, 0, n, n);
    const dot = (x, y, rx, ry, col, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 6.3); c.fill(); };
    const bar = (x, y, w, hh, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, hh, r); c.fill(); };
    bar(0, 0, n, n, '#e8e3d9'); bar(0, 440, n, 300, '#9cc3da'); for (let i = 0; i < 9; i++) dot(40 + i * 45, 500 + (i % 3) * 30, 60, 22, '#e3edf0');
    for (let x = 0; x < 390; x += 48) bar(x, 640, 40, 220, x % 96 ? '#8a7460' : '#77634f'); bar(0, 690, 390, 20, '#6d5a48');
    for (let x = 390; x < n; x += 30) bar(x, 440, 29, 410, x % 60 ? '#b2352a' : '#a02c24');
    bar(455, 560, 110, 120, '#eee'); bar(467, 572, 86, 96, '#3c4d58'); bar(507, 572, 6, 96, '#eee'); bar(467, 616, 86, 6, '#eee');
    bar(740, 600, 190, 250, '#2a211d'); bar(850, 600, 110, 250, '#9a5b32'); bar(755, 760, 90, 90, '#d8a640', 8);
    bar(0, 835, n, 190, '#b08a55'); for (let i = 0; i < 130; i++) dot(rnd() * n, 850 + rnd() * 170, 26, 6, rnd() > 0.45 ? '#6f8a3c' : '#c39d66');
    for (let i = 0; i < 8; i++) { const x = 30 + i * 46, y = 640 + (i % 3) * 34; for (let k = 0; k < 10; k++) dot(x + Math.cos(k * 0.63) * 20, y + Math.sin(k * 0.63) * 20, 11, 6, '#efb62c', k * 0.63); dot(x, y, 12, 12, '#5a3a1c'); }
    for (let i = 0; i < 40; i++) dot(rnd() * 120, 770 + rnd() * 90, 10, 9, i % 2 ? '#f0b938' : '#5f7d35');
    for (const [x, y] of [[425, 865], [470, 865], [610, 865], [655, 865]]) bar(x, y - 10, 24, 105, '#eeeae2', 8);
    dot(545, 815, 145, 72, '#f1ede5'); for (const [x, y, a, b] of [[480, 790, 48, 36], [580, 830, 46, 32], [640, 780, 36, 26]]) dot(x, y, a, b, '#201e20', 0.4);
    dot(710, 755, 50, 36, '#201e20', 0.5); dot(735, 772, 26, 20, '#f1ede5', 0.5); dot(752, 785, 12, 10, '#d99a94'); dot(672, 718, 22, 10, '#201e20', -0.6);
    for (const x of [815, 845, 895, 920]) bar(x, 905, 15, 55, '#e0a094', 6); dot(870, 890, 75, 42, '#eab0a4'); dot(800, 862, 34, 30, '#eab0a4'); dot(772, 868, 12, 14, '#d58d84'); dot(812, 834, 12, 16, '#d58d84');
    for (const [x, col] of [[250, '#f1ede5'], [330, '#8d4a22'], [980, '#f1ede5']]) { dot(x, 945, 32, 24, col); dot(x + 24, 915, 11, 14, col); dot(x + 26, 900, 7, 6, '#c2302a'); dot(x - 30, 928, 14, 20, '#26262a', -0.5); bar(x - 4, 965, 4, 20, '#d59a35'); }
  }, { roughness: 0.9 });

  const lawn = (meters, base, R, G, B) => material(meters, 512, 2.5, (c, h, n) => {
    c.fillStyle = base; c.fillRect(0, 0, n, n);
    h.fillStyle = '#777'; h.fillRect(0, 0, n, n);
    for (let i = 0; i < 26000; i++) {
      const x = rnd() * n, y = rnd() * n, v = 0.55 + rnd() * 0.75;
      c.fillStyle = shade(R, G, B, v); c.fillRect(x, y, 1.4, 2 + rnd() * 4);
      h.fillStyle = shade(255, 255, 255, rnd()); h.fillRect(x, y, 1.4, 3);
    }
  }, { roughness: 1 });

  // Straat van roodbruine klinkers (10 x 20 cm) in visgraat.
  const street = material(1.6, 512, 2, (c, h, n) => {
    const k = 16, s = n / k; c.fillStyle = '#4a3d37'; c.fillRect(0, 0, n, n); h.fillStyle = '#444'; h.fillRect(0, 0, n, n);
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
      const m = (x - y + k) % 4; if (m !== 0 && m !== 3) continue;
      const w = m === 0 ? 2 : 1, t = 3 - w, v = 0.88 + rnd() * 0.2;
      for (const [ox, oy] of [[0, 0], [-n, 0], [0, -n]]) for (const [g, col] of [[c, shade(138, 103, 90, v)], [h, '#ccc']]) { g.fillStyle = col; g.fillRect(x * s + ox + 1.5, y * s + oy + 1.5, w * s - 3, t * s - 3); }
    }
    noise(c, n, 6000, 0.08);
  });
  const gravel = material(1.4, 512, 3, (c, h, n) => { // grijs split
    c.fillStyle = '#4c5054'; c.fillRect(0, 0, n, n); h.fillStyle = '#333'; h.fillRect(0, 0, n, n);
    for (let i = 0; i < 5200; i++) { const x = rnd() * n, y = rnd() * n, r = 2 + rnd() * 3.5, v = 0.6 + rnd() * 0.65; for (const [t, col] of [[c, shade(124, 128, 133, v)], [h, shade(255, 255, 255, 0.4 + rnd() * 0.6)]]) { t.fillStyle = col; t.beginPath(); t.ellipse(x, y, r, r * 0.7, rnd() * 3, 0, 6.3); t.fill(); } }
  });
  const grass = lawn(5, ...PLANTS.grass);
  // Verweerde planken: liggend (schuur) of staand (schutting).
  const weathered = (upright, count, meters, R, G, B) => material(meters, 512, 3, (c, h, n) => {
    const s = n / count, bar = (g, a, b, w, l) => (upright ? g.fillRect(a, b, w, l) : g.fillRect(b, a, l, w));
    for (let i = 0; i < count; i++) {
      c.fillStyle = shade(R, G, B, 0.82 + rnd() * 0.3); bar(c, i * s, 0, s + 1, n); h.fillStyle = i % 2 && upright ? '#999' : '#ccc'; bar(h, i * s, 0, s + 1, n);
      for (let k = 0; k < 40; k++) { c.fillStyle = rnd() > 0.5 ? `rgba(40,28,20,${rnd() * 0.2})` : `rgba(225,220,210,${rnd() * 0.14})`; bar(c, i * s + rnd() * s, rnd() * n, 1 + rnd() * 2, n * (0.1 + rnd() * 0.4)); }
      c.fillStyle = 'rgba(20,14,10,.75)'; bar(c, i * s, 0, 5, n); h.fillStyle = '#000'; bar(h, i * s, 0, 6, n);
    }
  }, { roughness: 0.95 });
  // Terrastegels in wisselende maten en bruingrijze tinten.
  const flag = material(1.8, 512, 1.8, (c, h, n) => {
    c.fillStyle = '#4b433b'; c.fillRect(0, 0, n, n); h.fillStyle = '#444'; h.fillRect(0, 0, n, n); const s = n / 6;
    for (const [x, y, w, l] of [[0, 0, 2, 2], [2, 0, 3, 2], [5, 0, 1, 1], [5, 1, 1, 2], [0, 2, 3, 2], [3, 2, 2, 2], [5, 3, 1, 2], [0, 4, 1, 2], [1, 4, 2, 2], [3, 4, 2, 1], [3, 5, 2, 1], [5, 5, 1, 1]]) {
      const v = 0.82 + rnd() * 0.32; c.fillStyle = shade(128, 111 + rnd() * 6, 100, v); c.fillRect(x * s + 2, y * s + 2, w * s - 4, l * s - 4); h.fillStyle = '#bbb'; h.fillRect(x * s + 2, y * s + 2, w * s - 4, l * s - 4);
    }
    noise(c, n, 9000, 0.12, 4); noise(h, n, 3000, 0.15, 6);
  }, { roughness: 0.9 });

  const flat = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  return {
    brick, siding, roof, wood, planks, fans, rosettes, mural, farm, grass,
    turf: lawn(2, ...PLANTS.turf), field: lawn(6, ...PLANTS.field), flag,
    shedWood: weathered(false, 14, 1.96, 138, 124, 110), planksUp: weathered(true, 12, 1.56, 124, 100, 80),
    wicker: tiles(196, 190, 180, 24, 0.6),
    bank: flat(PLANTS.bank, 1), water: flat('#7d8f96', 0.12, { metalness: 0.5, name: 'water' }), straw: flat(PLANTS.straw, 1), soil: flat(PLANTS.soil, 1), earth: flat('#4a3b2f', 1),
    shedDoor: flat('#8b9ea5', 0.6), pergola: flat('#3a4046', 0.7), cover: flat('#a8947f', 1), silver: flat(PLANTS.silver, 1), dry: flat(PLANTS.dry, 1), ivy: flat(PLANTS.ivy, 0.9), conifer: flat(PLANTS.conifer, 1), beech: flat(PLANTS.beech, 1),
    twig: flat(PLANTS.twig, 1), leafGold: flat(PLANTS.leafGold, 1), binGreen: flat('#3f6b3a', 0.7), bay: tiles(104, 98, 92, 10, 2),
    gravel, whiteBrick: tiles(228, 227, 222, 4, 0.5), doorLight: flat('#8f9893', 0.6), playWood: flat('#665f57', 1), rubber: flat('#2c2a2a', 1), rubberGreen: flat('#6d7a68', 1), plume: flat(PLANTS.plume, 1), dryTwig: flat(PLANTS.dryTwig, 1),
    redWood: flat('#5e2a20', 0.35),
    jute: flat('#b8935c', 1),
    yellow: flat('#d9a414', 0.6),
    camo: flat('#4a5238', 0.9),
    red: flat('#b3262b', 0.7),
    ledRed: flat('#f33', 0.5, { emissive: '#ff2a2a', emissiveIntensity: 1.8 }),
    ledGreen: flat('#3f6', 0.5, { emissive: '#1dff5a', emissiveIntensity: 1.4 }),
    ledBlue: flat('#36f', 0.5, { emissive: '#2a5cff', emissiveIntensity: 2.2 }),
    display: flat('#0d141a', 0.3, { emissive: '#37607a', emissiveIntensity: 0.8 }),
    bigTile: tiles(222, 220, 214, 4, 1.4),
    beige: flat('#c9bba4', 0.95),
    taupe: flat('#7d7069', 0.95),
    ochre: flat('#a68f6c', 0.95),
    greyOak: flat('#84766a', 0.6),
    brownTop: flat('#5b4238', 0.5),
    palePink: flat('#e6c3bf', 1),
    candy: flat('#d98a9c', 0.95),
    rose: flat('#dda0a6', 0.7),
    lilac: flat('#a893b8', 0.95),
    teal: flat('#3f93a5', 0.7, { emissive: '#1f6f86', emissiveIntensity: 0.25, side: THREE.DoubleSide }),
    sage: flat('#6b8a66', 0.95),
    orange: flat('#cf5a26', 0.9),
    led: flat('#fff', 0.5, { emissive: '#e8f1ff', emissiveIntensity: 2 }), herringbone, wallpaper,
    darkTile: tiles(92, 88, 90, 2, 1.0),
    blue: flat('#173f50', 0.9),
    cognac: flat('#8f5a22', 0.9),
    saddle: flat('#583722', 0.85),
    table: flat('#77604c', 0.4),
    counter: flat('#7f6b58', 0.5),
    blackOak: flat('#211d1e', 0.55),
    wine: flat('#7a1c30', 0.8),
    gold: flat('#c9a24a', 0.3, { metalness: 0.75 }),
    amber: flat('#8a4a16', 0.12),
    bottleGreen: flat('#20301f', 0.12),
    cream: flat('#e3dac8', 0.6),
    greige: flat('#c9beab', 0.7),
    oakTall: flat('#a3907a', 0.65),
    top: flat('#a58a6c', 0.5),
    gloss: flat('#0c0c0e', 0.12),
    black: flat('#1b1c20', 0.6),
    carpet: flat('#8c7c6d', 1),
    curtain: flat('#6f6142', 1),
    blinds: flat('#94806f', 0.7),
    mat: flat('#836350', 1),
    marble: flat('#d3c6b4', 0.2),
    copper: flat('#b4714c', 0.35, { metalness: 0.7 }),
    mirror: flat('#b9c6ca', 0.08, { metalness: 0.35 }),
    pine: flat('#2c4a2a', 1),
    pink: flat('#c65a72', 0.9),
    navy: flat('#1d3a5c', 0.95),
    catGrey: flat('#8f8a86', 1),
    bathTile: tiles(196, 200, 200, 5, 1.5),
    wallTile: tiles(232, 232, 226, 5, 1.5),
    paving: Object.assign(tiles(94, 94, 95, 4, 1.6), { roughness: 0.95 }),
    street,
    plaster: flat('#e8e3d9', 0.95),
    plasterCool: flat('#c9cbc4', 0.95),
    accent: flat('#5e6b60', 0.95),
    cap: flat('#efece6', 0.8),
    white: flat('#f1efe9', 0.55),
    concrete: flat('#8d8a85', 0.95),
    flatRoof: flat('#2b2d30', 0.95),
    dark: flat('#24262a', 0.6),
    metal: flat('#a9adb2', 0.3, { metalness: 0.8 }),
    oak: flat('#b98a5a', 0.6),
    walnut: flat('#6b4630', 0.55),
    sofa: flat('#6d7466', 0.95),
    sofaDark: flat('#4b5049', 0.95),
    linen: flat('#e6dfd2', 0.95),
    terra: flat('#a5573a', 0.95),
    rug: flat('#b9a88d', 1),
    ceramic: flat('#f7f7f5', 0.15),
    kitchen: flat('#3f4c42', 0.6),
    worktop: flat('#dcd6ca', 0.35),
    green: flat('#3f5f2f', 0.95),
    hedge: flat(PLANTS.hedge, 1),
    leaf: flat(PLANTS.leaf, 1),
    bark: flat(PLANTS.bark, 1), canopy: flat(PLANTS.canopy, 1), reed: flat(PLANTS.reed, 1),
    doorFront: flat('#666c64', 0.5),
    fence: flat('#7a6a5a', 0.95),
    shed: flat('#c9c8c2', 0.8),
    screen: flat('#0c0f14', 0.15),
    solar: flat('#0d1a30', 0.2, { metalness: 0.5 }),
    shutter: flat('#ebe8df', 0.6),
    glass: new THREE.MeshStandardMaterial({ color: '#9fb8c4', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28 }),
  };
}
