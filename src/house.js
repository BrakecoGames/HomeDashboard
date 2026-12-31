// Bouwt het huis: muren uit plan.js, dak, gevel, trappen, tuin en buren.
import * as THREE from 'three';
import { spotFixtures, spotHeight } from './downlights.js';
import { W, FLOOR_Y, WALL_H, RIDGE_D, RIDGE_Y, mainRoof, roofAt, WALLS, FLOORS, ROOMS, LAMPS, CAMERAS } from './plan.js';
import { makeMaterials, rnd } from './textures.js';
import { furnish } from './furniture.js';
import { garden } from './garden.js';
import { neighbour, bake } from './street.js';

export const M = makeMaterials();

export function box(parent, mat, w, h, d, x, y, depth, rot = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (mat.map) { // texturen op ware grootte in plaats van uitgerekt
    const { uv, position: p, normal: n } = m.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i) + x, Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i) + y + h / 2);
  }
  m.position.set(x, y + h / 2, -depth); m.rotation.y = rot;
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Verzamelt vierkanten in groepen per materiaal.
class Quads {
  constructor(groups) { this.g = Array.from({ length: groups }, () => ({ p: [], n: [], u: [] })); }
  add(group, pts, normal, uvs) {
    const [a, b, c] = pts;
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const flip = cr[0] * normal[0] + cr[1] * normal[1] + cr[2] * normal[2] < 0;
    const g = this.g[group];
    for (let i = 1; i < pts.length - 1; i++) for (const k of flip ? [0, i + 1, i] : [0, i, i + 1]) {
      g.p.push(...pts[k]); g.n.push(...normal); g.u.push(...uvs[k]);
    }
  }
  build(geo = new THREE.BufferGeometry()) {
    geo.clearGroups();
    let start = 0;
    this.g.forEach((g, i) => { const c = g.p.length / 3; if (c) geo.addGroup(start, c, i); start += c; });
    const flat = (k) => new THREE.Float32BufferAttribute(this.g.flatMap((g) => g[k]), k === 'u' ? 2 : 3);
    geo.setAttribute('position', flat('p')); geo.setAttribute('normal', flat('n')); geo.setAttribute('uv', flat('u'));
    geo.computeBoundingSphere();
    return geo;
  }
}

// Muur met openingen, tot hoogte h (of tot onder het dak).
function wallGeometry(w, h, geo) {
  const q = new Quads(3), base = FLOOR_Y[w.f], n0 = w.at - w.t / 2, n1 = w.at + w.t / 2;
  const alongX = w.axis === 'x';
  const P = (s, y, n) => (alongX ? [s, base + y, -n] : [n, base + y, -s]);
  const N = (s, n) => (alongX ? [s, 0, -n] : [n, 0, -s]);
  const top = (s) => {
    if (!w.roof) return h;
    const r = alongX ? roofAt(s, Math.max(0, w.at)) : roofAt(w.at < 0 ? 0 : Math.min(W, w.at), s);
    return Math.max(0, Math.min(h, r - base - 0.12 - (alongX && w.at > 3 ? 1.08 * w.t / 2 : 0)));
  };
  const cuts = new Set([w.from, w.to]);
  for (const o of w.open) { cuts.add(o.s0); cuts.add(o.s1); }
  if (w.roof) for (let s = Math.ceil(w.from * 4) / 4; s < w.to; s += 0.25) cuts.add(s);
  if (w.roof) { const k = alongX ? W / 2 : RIDGE_D; if (k > w.from && k < w.to) cuts.add(k); }
  const list = [...cuts].sort((a, b) => a - b);
  const span = (a, b, y0, ya, yb, capTop, capBottom) => {
    if (ya <= y0 && yb <= y0) return;
    ya = Math.max(ya, y0); yb = Math.max(yb, y0);
    const uv = [[a, y0], [b, y0], [b, yb], [a, ya]];
    q.add(0, [P(a, y0, n1), P(b, y0, n1), P(b, yb, n1), P(a, ya, n1)], N(0, 1), uv);
    q.add(1, [P(a, y0, n0), P(b, y0, n0), P(b, yb, n0), P(a, ya, n0)], N(0, -1), uv);
    const z4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
    if (capTop) q.add(2, [P(a, ya, n0), P(b, yb, n0), P(b, yb, n1), P(a, ya, n1)], [0, 1, 0], z4);
    if (capBottom) q.add(2, [P(a, y0, n0), P(b, y0, n0), P(b, y0, n1), P(a, y0, n1)], [0, -1, 0], z4);
  };
  const side = (s, y0, y1, dir) => {
    if (y1 <= y0) return;
    q.add(2, [P(s, y0, n0), P(s, y0, n1), P(s, y1, n1), P(s, y1, n0)], N(dir, 0), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i], b = list[i + 1];
    if (b - a < 1e-6) continue;
    const ta = top(a), tb = top(b), o = w.open.find((k) => a >= k.s0 - 1e-6 && b <= k.s1 + 1e-6);
    if (!o) { span(a, b, 0, ta, tb, true, false); continue; }
    if (o.y0 > 0) span(a, b, 0, Math.min(o.y0, ta), Math.min(o.y0, tb), true, false);
    span(a, b, o.y1, ta, tb, true, true);
    if (a === o.s0) side(a, o.y0, Math.min(o.y1, ta), 1);
    if (b === o.s1) side(b, o.y0, Math.min(o.y1, tb), -1);
  }
  side(w.from, 0, top(w.from), -1);
  side(w.to, 0, top(w.to), 1);
  return q.build(geo);
}

// Vlakke plaat met dikte langs drie of meer hoekpunten [x, y, d]; voor de dakvlakken.
function slab(parent, mat, pts, thick, edge = M.dark) {
  const v = pts.map((p) => new THREE.Vector3(p[0], p[1], -p[2]));
  const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])).normalize();
  if (n.y < 0) n.negate();
  // U loopt horizontaal, V omhoog langs de helling.
  const u = new THREE.Vector3(0, 1, 0).cross(n).normalize(), up = n.clone().cross(u);
  const uv = v.map((p) => [p.dot(u), p.dot(up)]), low = v.map((p) => p.clone().addScaledVector(n, -thick));
  const q = new Quads(2), A = (p) => [p.x, p.y, p.z];
  q.add(0, v.map(A), A(n), uv);
  q.add(1, low.map(A), A(n.clone().negate()), uv);
  const mid = v.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(v.length);
  v.forEach((p, i) => {
    const j = (i + 1) % v.length, out = v[j].clone().sub(p).cross(n).normalize();
    if (out.dot(p.clone().sub(mid)) < 0) out.negate();
    q.add(1, [p, v[j], low[j], low[i]].map(A), A(out), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  });
  const m = new THREE.Mesh(q.build(), [mat, edge]);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Balk tussen twee punten [x, y, d].
function beam(parent, mat, a, b, w, h) {
  const p = new THREE.Vector3(a[0], a[1], -a[2]), q = new THREE.Vector3(b[0], b[1], -b[2]);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, p.distanceTo(q)), mat);
  m.position.copy(p).lerp(q, 0.5); m.lookAt(q);
  m.castShadow = true; parent.add(m);
  return m;
}

export function buildHouse() {
  const root = new THREE.Group();
  root.position.set(-W / 2, 0, 5);
  const floors = [0, 1, 2].map(() => { const g = new THREE.Group(); root.add(g); return g; });
  const furniture = floors.map((g) => { const f = new THREE.Group(); g.add(f); return f; });
  const upDecor = new THREE.Group(), outside = new THREE.Group(), neighbours = new THREE.Group();
  root.add(upDecor, outside, neighbours);
  const glassByRoom = {}, covers = {}, doors = {};

  const roomGlass = (room) => (glassByRoom[room] ??= new THREE.MeshStandardMaterial({ color: '#2b3a44', roughness: 0.06, metalness: 0.35, emissive: '#ffb765', emissiveIntensity: 0, transparent: true, opacity: 0.9 }));

  // --- muren
  const invisible = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const walls = WALLS.map((w) => {
    const inner = M[w.inner ?? 'plaster'];
    let mats = w.skins ? [M[w.skins[0]], M[w.skins[1]], M.cap] : [inner, inner, M.cap];
    if (w.side) {
      const skin = w.side === 'front' ? (w.f === 0 ? M.brick : M.siding) : w.side === 'back' ? (w.f === 0 ? M.brick : M.plaster) : w.side === 'left' && w.f === 0 ? M.brick : M.concrete;
      mats = w.side === 'front' || w.side === 'left' ? [inner, skin, M.cap] : [skin, inner, M.cap];
    }
    const full = WALL_H[w.f] + (w.side && w.f === 0 ? 0.25 : 0);
    const mesh = new THREE.Mesh(wallGeometry(w, full), mats);
    mesh.receiveShadow = true;
    const parts = w.open.filter((o) => o.type !== 'gap').map((o) => opening(w, o));
    floors[w.f].add(mesh, ...parts.map((p) => p.group));
    // Onzichtbare muur op volle hoogte: houdt het lamplicht binnen de kamer, ook als de muur verlaagd is.
    const proxy = new THREE.Mesh(wallGeometry(w, full), invisible);
    proxy.castShadow = true; floors[w.f].add(proxy);
    return { ...w, mesh, parts, full, h: full, goal: full };
  });

  function opening(w, o) {
    const g = new THREE.Group(), wide = o.s1 - o.s0, high = o.y1 - o.y0, mid = (o.s0 + o.s1) / 2;
    const y = FLOOR_Y[w.f] + o.y0;
    // Lokaal: x langs de muur, z = binnen (-) / buiten (+) voor de voorgevel.
    if (w.axis === 'x') g.position.set(mid, y, -w.at); else { g.position.set(w.at, y, -mid); g.rotation.y = Math.PI / 2; }
    const out = w.side === 'back' ? -1 : 1, z = w.side ? out * (w.t / 2 - 0.1) : 0;
    const frame = (x0, x1, y0, y1, bar = 0.07, mat = M.white, depth = 0.1, zz = z) => {
      const add = (bw, bh, x, yy) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, depth), mat); m.position.set(x, yy, zz); m.castShadow = true; g.add(m); };
      add(bar, y1 - y0, x0 + bar / 2, (y0 + y1) / 2); add(bar, y1 - y0, x1 - bar / 2, (y0 + y1) / 2);
      add(x1 - x0, bar, (x0 + x1) / 2, y1 - bar / 2); add(x1 - x0, bar, (x0 + x1) / 2, y0 + bar / 2);
    };
    const glass = (x0, x1, y0, y1, zz = z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), o.room ? roomGlass(o.room) : M.glass);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, zz); if (out < 0) m.rotation.y = Math.PI;
      g.add(m);
    };
    const L = -wide / 2, R = wide / 2;
    if (o.type === 'window') {
      frame(L, R, 0, high, 0.08);
      if (wide > 1) { frame(L + 0.06, 0, 0.06, high - 0.06, 0.06); frame(0, R - 0.06, 0.06, high - 0.06, 0.06); }
      glass(L + 0.05, R - 0.05, 0.05, high - 0.05);
      frame(L - 0.1, R + 0.1, -0.1, high + 0.1, 0.12, M.white, 0.06, out * (w.t / 2 + 0.03));
      if (o.blind) for (let y = 0.03; y < high; y += 0.05) { const s = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.052, 0.01), M.taupe); s.position.set(0, y, -w.t / 2 + 0.06); s.rotation.x = 0.35; g.add(s); }
      if (o.shutter) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(wide, high, 0.03), M.shutter);
        s.geometry.translate(0, -high / 2, 0); s.position.set(0, high, z + 0.09); g.add(s);
        const lines = 16;
        for (let i = 1; i < lines; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.008, 0.034), M.metal); l.position.set(0, -high * i / lines, 0); s.add(l); }
        covers[`cover.${o.room}`] = s;
      }
    } else if (o.type === 'sliding') {
      // Links de schuifdeur, rechts het grote raam.
      frame(L, R, 0, high, 0.09);
      const mid = L + wide * 0.45;
      for (const [a, b, bar] of [[L + 0.06, mid + 0.06, 0.12], [mid, R - 0.06, 0.07]]) { frame(a, b, 0.03, high - 0.03, bar); glass(a + 0.06, b - 0.06, 0.08, high - 0.08); }
    } else if (o.type === 'french') {
      frame(L, R, 0, high, 0.07);
      for (const [a, b] of [[L + 0.06, 0], [0, R - 0.06]]) {
        frame(a, b, 0.03, high - 0.05, 0.13); glass(a + 0.1, b - 0.1, 0.12, high - 0.15);
        const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.1, 0.1), M.white); m.position.set((a + b) / 2, high - 0.5, z); g.add(m);
      }
      // Houten jaloezie aan de binnenkant.
      for (let y = 0.25; y < high; y += 0.075) { const s = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.078, 0.02), M.blinds); s.position.set(0, y, -w.t / 2 - 0.02); s.rotation.x = 0.35; g.add(s); }
    } else if (o.type === 'frontdoor') {
      frame(L, R, 0, high, 0.08);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(wide - 0.16, high - 0.1, 0.06), M.doorFront); leaf.position.set(0, high / 2, z); leaf.castShadow = true; g.add(leaf);
      for (const [a, b] of [[0.35, 0.92], [1.22, 2.05]]) { glass(-0.09, 0.09, a, b, z + 0.035); frame(-0.12, 0.12, a - 0.03, b + 0.03, 0.03, M.doorFront, 0.08); }
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.02), M.metal); slot.position.set(0, 1.08, z + 0.04); g.add(slot);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.05), M.metal); knob.position.set(R - 0.17, 1.08, z + 0.05); g.add(knob);
    } else {
      // Binnendeur, op een kier. Met een deursensor gaat hij ook dicht (main.js).
      const post = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, high, w.t + 0.03), M.white); m.position.set(x, high / 2, 0); g.add(m); };
      post(L + 0.025); post(R - 0.025);
      const hinge = new THREE.Group(); const k = o.far ? -1 : 1; hinge.position.set(k * (L + 0.05), 0, 0); hinge.rotation.y = o.out ? -0.5 * k : 0.5 * k; // out: de deur draait de hal of kamer in. far: scharnier aan de andere kant
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(wide - 0.1, high - 0.05, 0.04), o.glassDoor ? M.glass : M.white);
      leaf.position.set(k * (wide - 0.1) / 2, high / 2, 0); leaf.castShadow = !o.glassDoor; hinge.add(leaf);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.1), M.metal); knob.position.set(k * (wide - 0.2), 1.02, 0); hinge.add(knob);
      g.add(hinge);
      // De zichtbare deur zakt mee met de muur. Een onzichtbare deur op volle hoogte houdt het licht uit de kast tegen, zodat het alleen door de kier valt.
      const shade = o.far ? new THREE.Group() : null;
      if (shade) { const m = new THREE.Mesh(new THREE.BoxGeometry(wide + 0.02, high, 0.04), invisible); m.position.set(k * (wide - 0.22) / 2, high / 2, 0); // iets breder aan de kant van het scharnier: daar mag geen streepje licht door
        m.castShadow = true; shade.add(m); const at = new THREE.Group(); at.position.copy(g.position); at.rotation.copy(g.rotation); shade.position.copy(hinge.position); shade.rotation.copy(hinge.rotation); at.add(shade); floors[w.f].add(at); }
      if (o.id) doors[o.id] = { hinge, shade, ajar: hinge.rotation.y, f: w.f, shut: 0, goal: 0 }; // shut: 0 = op een kier, 1 = dicht
    }
    return { group: g, y0: o.y0, y1: o.y1 };
  }

  // --- vloeren (met trapgat) en plafondplaten
  for (const { f, mat, r } of FLOORS) for (const [x0, d0, x1, d1] of r) {
    const geo = new THREE.PlaneGeometry(x1 - x0, d1 - d0);
    const uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) + (x0 + x1) / 2, p.getY(i) + (d0 + d1) / 2);
    const m = new THREE.Mesh(geo, M[mat]);
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, FLOOR_Y[f] + 0.005, -(d0 + d1) / 2);
    m.receiveShadow = true; floors[f].add(m);
  }
  const plate = (g, y, r) => r.forEach(([x0, d0, x1, d1]) => box(g, M.concrete, x1 - x0, 0.24, d1 - d0, (x0 + x1) / 2, y - 0.24, (d0 + d1) / 2));
  plate(floors[0], 0, [[-0.15, -0.35, 5.85, 10.88]]);
  plate(floors[1], FLOOR_Y[1], [[-0.15, -0.34, 5.85, 2.25], [1.27, 2.25, 5.85, 5.12], [-0.15, 5.12, 5.85, 8.69]]);
  plate(floors[2], FLOOR_Y[2], [[-0.15, -0.34, 5.85, 2.2], [1.27, 2.2, 5.85, 5.12], [-0.15, 5.12, 5.85, 5.99]]);
  box(floors[0], M.dark, 1.2, 0.02, 2.8, 0.62, 0.0, 3.7);

  // --- trappen: kwart draaien, recht, kwart draaien
  const stairs = [0, 1].map((f) => {
    const g = new THREE.Group(); floors[f].add(g);
    const rise = (FLOOR_Y[f + 1] - FLOOR_Y[f]) / 14, x1 = 1.22, lo = 2.35, hi = 5.05;
    const steps = [];
    const wedge = (px, pd, a0, a1, edgeD) => {
      const hit = (a) => { const c = Math.cos(a), s = Math.sin(a); const tx = c < -1e-6 ? -px / c : 1e9; const td = Math.abs(s) > 1e-6 ? (edgeD - pd) / s : 1e9; const t = Math.min(tx, td > 0 ? td : 1e9); return [px + c * t, pd + s * t]; };
      const A = hit(a0), B = hit(a1), pts = [[px, pd], A];
      if (A[0] > 0.001 !== B[0] > 0.001) pts.push([0, edgeD]);
      pts.push(B); return pts;
    };
    const H = Math.PI / 2;
    for (let i = 0; i < 5; i++) steps.push(wedge(1.05, 3.3, -H - (H * i) / 5, -H - (H * (i + 1)) / 5, lo));
    for (let i = 0; i < 4; i++) { const a = 3.3 + 0.2 * i; steps.push([[0, a], [1.05, a], [1.05, a + 0.2], [0, a + 0.2]]); }
    for (let i = 0; i < 5; i++) steps.push(wedge(1.05, 4.1, Math.PI - (H * i) / 5, Math.PI - (H * (i + 1)) / 5, hi));
    steps.forEach((pts, i) => {
      const s = new THREE.Shape(pts.map(([x, d]) => new THREE.Vector2(x, d)));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: rise, bevelEnabled: false }), [M.carpet, M.white]);
      m.rotation.x = -Math.PI / 2; m.position.y = FLOOR_Y[f] + rise * i;
      m.castShadow = m.receiveShadow = true; g.add(m);
    });
    for (const d of [3.3, 4.1]) box(g, M.white, 0.1, 1.0 + rise * (d < 4 ? 5 : 9), 0.1, x1 - 0.12, FLOOR_Y[f], d);
    // Spijlen, schuine leuning en houten handregel langs de muur.
    const yAt = (d) => FLOOR_Y[f] + rise * (5 + (d - 3.3) / 0.2);
    for (let d = 3.42; d < 4.05; d += 0.13) box(g, M.white, 0.03, 0.85, 0.03, x1 - 0.12, yAt(d), d);
    beam(g, M.white, [x1 - 0.12, yAt(3.3) + 0.9, 3.3], [x1 - 0.12, yAt(4.1) + 0.9, 4.1], 0.06, 0.09);
    beam(g, M.oak, [0.06, yAt(3.0) + 0.85, 3.0], [0.06, yAt(4.4) + 0.85, 4.4], 0.045, 0.045);
    return g;
  });
  // Balustrade rond het trapgat op zolder.
  for (let d = 2.3; d <= 4.3; d += 0.12) box(floors[2], M.white, 0.025, 0.85, 0.025, 1.3, FLOOR_Y[2], d);
  box(floors[2], M.white, 0.07, 0.07, 2.1, 1.3, FLOOR_Y[2] + 0.85, 3.28); box(floors[2], M.white, 0.11, 1.0, 0.11, 1.3, FLOOR_Y[2], 4.33);
  for (let x = 0.12; x < 1.2; x += 0.12) box(floors[2], M.white, 0.025, 0.85, 0.025, x, FLOOR_Y[2], 5.14);
  box(floors[2], M.white, 1.2, 0.07, 0.07, 0.62, FLOOR_Y[2] + 0.85, 5.14); box(floors[2], M.white, 0.1, 1.0, 0.1, 1.25, FLOOR_Y[2], 5.14);
  box(floors[2], M.white, 1.3, 0.9, 0.05, 0.64, FLOOR_Y[2], 2.22);

  const mounts = furnish(furniture, M, box);

  // --- lampen
  const lamps = {}, facade = { front: [], back: [] }; // facade: wat buiten aan de voor- of achtergevel zit, zakt mee met de muur
  // Lichtval van een buitenlamp: een waaier omhoog en een omlaag, smal bij de lamp en zachter naar het eind.
  const fan = (() => {
    const cv = document.createElement('canvas'), w = cv.width = 96, h = cv.height = 256, c = cv.getContext('2d'), im = c.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = Math.abs((i + 0.5) / w * 2 - 1) * 0.32, y = Math.abs((j + 0.5) / h * 2 - 1) * 0.95 - 0.06, half = 0.05 + y * 0.5;
      const v = y < 0 ? 0 : (1 - THREE.MathUtils.smoothstep(x, half * 0.55, half * 1.1)) * (1 - THREE.MathUtils.smoothstep(x, 0.24, 0.315)) / (1 + 5 * y * y) * (1 - THREE.MathUtils.smoothstep(y, 0.5, 0.88));
      im.data.set([v * 255, v * 255, v * 255, 255], (j * w + i) * 4);
    }
    c.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.channel = 1; return t;
  })();
  for (const [id, l] of Object.entries(LAMPS)) {
    if (l.kind === 'garden') continue; // staan in de tuin (spots.js)
    if (l.kind === 'string') { // lampjes in een kleine kerstboom (de boom zelf staat in furniture.js)
      const f = ROOMS[l.room].f, [n, turn, r0, y0, high] = l.string, g = new THREE.Group(), geo = new THREE.SphereGeometry(0.015, 8, 6), o = new THREE.Object3D();
      const bulbs = l.leds.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, roughness: 0.5 }));
      g.position.set(l.x, FLOOR_Y[f], -l.d);
      bulbs.forEach((mat, k) => {
        const count = Math.floor((n - 1 - k) / bulbs.length) + 1, m = new THREE.InstancedMesh(geo, mat, count);
        for (let j = 0; j < count; j++) { const i = j * bulbs.length + k, t = i / n, a = i * turn + 0.3, r = (r0 + 0.02) * (1 - t) + 0.02; o.position.set(Math.cos(a) * r, y0 + t * high, Math.sin(a) * r); o.updateMatrix(); m.setMatrixAt(j, o.matrix); }
        g.add(m);
      });
      furniture[f].add(g);
      lamps[id] = { ...l, f, bulb: bulbs[0], bulbs, pos: new THREE.Vector3(l.x, FLOOR_Y[f] + l.h, -l.d), group: g };
      continue;
    }
    const f = l.room === 'buiten' ? -1 : [0, 1, 2].find((n) => id && n === ROOMS[l.room].f);
    const y = (f < 0 ? 0 : FLOOR_Y[f]) + l.h, g = new THREE.Group();
    g.position.set(l.x, y, -l.d);
    const bulb = new THREE.MeshStandardMaterial({ color: { cloud: '#8f90a8', hex: '#15324f' }[l.kind] ?? '#f3e7d3', emissive: l.color ?? '#ffbf7a', emissiveIntensity: 0, roughness: 0.6 });
    if (l.kind === 'wall') { // antraciet kubus, van boven en onder open
      const back = l.d > 0, n = back ? -1 : 1, beam = new THREE.MeshBasicMaterial({ map: M.brick.map, alphaMap: fan, color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const case_ = new THREE.MeshStandardMaterial({ color: '#26282b', roughness: 0.55, metalness: 0.3 }), spots = [l.x, l.twin].filter((x) => x != null);
      g.position.set(0, 0, 0);
      for (const x of spots) {
        const z = -l.d + n * 0.065, cube = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), case_); cube.position.set(x, l.h, z); cube.castShadow = true; g.add(cube);
        for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.004, 0.1), bulb); m.position.set(x, l.h + k * 0.065, z); g.add(m); }
        const geo = new THREE.PlaneGeometry(0.64, 1.9), p = geo.attributes.position, uv = geo.attributes.uv; geo.setAttribute('uv1', uv.clone());
        for (let i = 0; i < p.count; i++) uv.setXY(i, x + n * p.getX(i), l.h + p.getY(i)); // de stenen lopen door in het licht
        const light = new THREE.Mesh(geo, beam); light.position.set(x, l.h, -l.d + n * (back ? 0.012 : 0.042)); if (back) light.rotation.y = Math.PI; g.add(light);
      }
      root.add(g); facade[back ? 'back' : 'front'].push(g);
      lamps[id] = { ...l, f, bulb, beam, group: g, spots: spots.map((x) => new THREE.Vector3(x, 0.9, -l.d + n * 0.5)) };
      continue;
    }
    if (l.kind === 'tractor') { // platte houten tractor, met het licht erachter zodat er een gloed op de muur valt
      const green = new THREE.MeshStandardMaterial({ color: '#4d7a45', roughness: 0.8 }), z = (m, v) => { m.position.z = v; return m; };
      const flat = (pts, mat, thick) => { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), mat); g.add(m); return m; };
      const disc = (r, thick, mat, a, c, front) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, thick, 32), mat); m.rotation.x = Math.PI / 2; m.position.set(a, c, front); g.add(m); };
      const halo = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.012), bulb); halo.position.set(0.02, -0.01, 0.012); g.add(halo);
      // Licht op de muur, naar foto: een waaier naar boven en naar beneden, met een donkere baan links en rechts waar de tractor het licht tegenhoudt.
      const cv = document.createElement('canvas'), N = cv.width = cv.height = 256, c2 = cv.getContext('2d'), im = c2.createImageData(N, N), step = THREE.MathUtils.smoothstep;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = ((i + 0.5) / N * 2 - 1) * 0.95, y = (1 - (j + 0.5) / N * 2) * 0.95 - 0.02, r = Math.hypot(x, y), a = Math.atan2(y + 0.05, Math.abs(x));
        const v = (0.06 + 0.94 * step(Math.abs(a), 0.05, 0.75)) * (y < 0 ? 0.8 : 1) / (1 + (r / 0.34) ** 2 * 1.5) * (1 - step(r, 0.45, 0.94)) * (0.94 + 0.06 * Math.sin(i * 1.9) * Math.sin(j * 2.3));
        im.data.set([v * 255, v * 255, v * 255, 255], (j * N + i) * 4);
      }
      c2.putImageData(im, 0, 0);
      const wall = new THREE.MeshBasicMaterial({ alphaMap: new THREE.CanvasTexture(cv), color: '#000', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), board = new THREE.MeshStandardMaterial({ color: '#b9dcae', roughness: 0.8, emissive: '#000' });
      const shine = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), wall); shine.name = 'muurgloed'; shine.position.z = 0.004; shine.renderOrder = 1; g.add(shine);
      const clip = (room) => { const p = shine.geometry.attributes.position, top = Math.min(0.95, room); for (const i of [0, 1]) { p.setY(i, top); shine.geometry.attributes.uv.setY(i, (top + 0.95) / 1.9); } p.needsUpdate = shine.geometry.attributes.uv.needsUpdate = true; }; // nooit boven de muur uit
      z(flat([[-0.17, -0.07], [0.15, -0.07], [0.15, 0.02], [0.02, 0.03], [-0.17, 0.025]], green, 0.05), 0.025); // motorkap en onderstel
      for (const [a, b, c, d] of [[0.0, 0.025, 0.026, 0.17], [0.125, 0.15, 0.015, 0.17], [-0.015, 0.165, 0.165, 0.185]]) z(flat([[a, c], [b, c], [b, d], [a, d]], green, 0.05), 0.025); // cabine: open raam met licht
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.14), board); glass.position.set(0.075, 0.095, 0.03); g.add(glass);
      const under = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), board); under.position.set(-0.005, -0.075, 0.02); g.add(under); for (const [r, a, c] of [[0.09, 0.103, -0.083], [0.059, -0.117, -0.113]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), board); m.position.set(a, c, 0.02); g.add(m); }
      z(flat([[-0.1, 0.03], [-0.085, 0.03], [-0.085, 0.1], [-0.1, 0.1]], M.dark, 0.02), 0.04); // uitlaat
      for (const [r, a, c] of [[0.085, 0.095, -0.075], [0.055, -0.125, -0.105]]) { disc(r, 0.04, M.dark, a, c, 0.085); disc(r * 0.6, 0.046, M.red, a, c, 0.086); disc(r * 0.13, 0.052, M.metal, a, c, 0.087);
        for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3; disc(r * 0.05, 0.05, M.metal, a + Math.cos(q) * r * 0.36, c + Math.sin(q) * r * 0.36, 0.0865); } // wielmoeren
        const lugs = new THREE.InstancedMesh(new THREE.BoxGeometry(r * 0.13, r * 0.1, 0.038), M.dark, 26), o = new THREE.Object3D(); for (let i = 0; i < 26; i++) { const q = i / 26 * Math.PI * 2; o.position.set(a + Math.cos(q) * r * 1.03, c + Math.sin(q) * r * 1.03, 0.085); o.rotation.z = q + Math.PI / 2; o.updateMatrix(); lugs.setMatrixAt(i, o.matrix); } g.add(lugs); } // noppen
      const line = new THREE.MeshStandardMaterial({ color: '#7fa06a', roughness: 0.8 }), arc = (r, a, c, from, len) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 6, 24, len), line); m.position.set(a, c, 0.084); m.rotation.z = from; g.add(m); }; arc(0.1, 0.095, -0.075, 0.5, 2.3); arc(0.068, -0.125, -0.105, 0.4, 2.3);
      for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.004), line); m.position.set(-0.1 + i * 0.014, -0.005, 0.082); m.rotation.z = 0.15; g.add(m); } // grille
      { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.055, 8), M.dark), wheel = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.032, 0.012), M.dark), stem = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.01), M.dark); pipe.position.set(-0.09, 0.125, 0.05); pipe.rotation.z = -0.12; wheel.position.set(0.045, 0.052, 0.045); wheel.rotation.z = 0.45; stem.position.set(0.035, 0.04, 0.045); stem.rotation.z = 0.5; g.add(pipe, wheel, stem); } // uitlaatpijp en stuur
      floors[f].add(g); lamps[id] = { ...l, f, bulb, wall, board, clip, group: g, pos: new THREE.Vector3(l.x, y - 0.25, -l.d + 0.3) }; clip(2.6 - l.h);
      continue;
    }
    if (l.kind === 'pucks') { // platte ronde spotjes onder de planken van een kast
      g.position.set(0, 0, 0);
      for (const [x, h, d] of l.pucks) {
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 28), M.black), face = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.004, 28), bulb);
        rim.position.set(x, FLOOR_Y[f] + h, -d); face.position.set(x, FLOOR_Y[f] + h - 0.007, -d); g.add(rim, face);
      }
      (l.mount ? mounts[l.mount] : furniture[f]).add(g);
      lamps[id] = { ...l, f, bulb, group: g, pos: new THREE.Vector3(l.shine[0], FLOOR_Y[f] + l.shine[1], -l.shine[2]) };
      continue;
    }
    if (l.at) { // inbouwspots
      const s = spotFixtures(l, y, bulb, M); s.group.position.set(l.x, spotHeight(f), -l.d); floors[f].add(s.group);
      let wash = null;
      const near = l.at.filter(([x]) => x < 0.8); // vlak langs de blauwe muur: daar valt een boog licht op de muur
      if (near.length && l.room === 'woonkamer') {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), im = c.createImageData(128, 128), sm = THREE.MathUtils.smoothstep;
        for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const u = Math.abs((i + 0.5) / 64 - 1), v = (j + 0.5) / 128 * 2.1, half = 0.62 * Math.sqrt(Math.max(0, v - 0.22)) , k = half > 0 ? (1 - sm(u, half * 0.35, half)) * sm(v, 0.24, 0.6) / (1 + 0.9 * v * v) * (1 - sm(v, 1.3, 2.05)) : 0; im.data.set([k * 255, k * 255, k * 255, 255], (j * 128 + i) * 4); }
        c.putImageData(im, 0, 0); wash = new THREE.MeshBasicMaterial({ color: '#000', alphaMap: new THREE.CanvasTexture(cv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        for (const [, d] of near) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.1), wash); m.rotation.y = Math.PI / 2; m.position.set(0.006, FLOOR_Y[f] + 1.53, -d); m.name = 'muurlicht'; mounts.left.add(m); }
      }
      lamps[id] = { ...l, f, bulb, cone: s.beam, wash, pos: new THREE.Vector3(l.x, y, -l.d), group: s.group };
      continue;
    }
    let glow;
    const shape = { globe: () => new THREE.SphereGeometry(0.17, 24, 16), shade: () => new THREE.CylinderGeometry(0.1, 0.26, 0.2, 28), spot: () => new THREE.BoxGeometry(0.11, 0.03, 0.11), wire: () => new THREE.SphereGeometry(0.055, 16, 12), drum: () => new THREE.CylinderGeometry(0.15, 0.13, 0.13, 32), tree: () => new THREE.SphereGeometry(0.02, 6, 5), cloud: () => new THREE.IcosahedronGeometry(0.095, 1), hex: () => new THREE.CylinderGeometry(0.105, 0.105, 0.03, 6), strip: () => new THREE.BoxGeometry(2.7, 0.025, 0.03), bigdrum: () => new THREE.CylinderGeometry(0.27, 0.27, 0.17, 40), kids: () => new THREE.SphereGeometry(0.07, 16, 12) }[l.kind]();
    const m = l.kind === 'tree' ? new THREE.InstancedMesh(shape, bulb, 170) : l.kind === 'cloud' ? new THREE.InstancedMesh(shape, bulb, 340) : l.kind === 'hex' ? new THREE.InstancedMesh(shape, bulb, 21) : new THREE.Mesh(shape, bulb); g.add(m);
    if (l.kind === 'tree') { // lichtjes in een spiraal om de kegel van de boom
      const o = new THREE.Object3D();
      for (let i = 0; i < 170; i++) { const t = i / 170, a = i * 1.9 + rnd(), r = 0.74 * (1 - t) + 0.05; o.position.set(Math.cos(a) * r, -0.85 + t * 1.65, Math.sin(a) * r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    }
    if (l.kind === 'cloud') { // wattenwolk met een oranje ader, langs het schuine dak
      glow = new THREE.MeshStandardMaterial({ color: '#a08a8a', emissive: '#ff5a2a', emissiveIntensity: 0, roughness: 1 });
      const vein = new THREE.InstancedMesh(shape, glow, 34), o = new THREE.Object3D(); g.add(vein);
      const put = (mesh, i, t, spread, size) => { o.position.set((t - 0.5) * 2.0, Math.sin(t * 9) * 0.05 + (rnd() - 0.5) * spread * 0.7, (rnd() - 0.5) * spread + Math.sin(t * 6) * 0.07); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.scale.setScalar(size * (0.6 + rnd() * 0.7)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
      for (let i = 0; i < 340; i++) put(m, i, i / 339, 0.44, 1);
      for (let i = 0; i < 34; i++) { put(vein, i, i / 33, 0.08, 0.6); o.position.y += 0.17; o.updateMatrix(); vein.setMatrixAt(i, o.matrix); }
    }
    if (l.kind === 'hex') { // 21 zeshoekige panelen
      const o = new THREE.Object3D(), cells = [[-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-3, 1], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 2], [0, 2], [3, 1], [3, 2], [-4, 2], [-3, -1], [0, -1], [3, -1], [-4, 1]];
      cells.forEach(([q, r], i) => { o.position.set((q + (r & 1) * 0.5) * 0.19, r * 0.165, 0); o.rotation.set(Math.PI / 2, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    }
    if (l.kind === 'wire') { // open bol van draad met koperen kap
      const w = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.DodecahedronGeometry(0.3)), new THREE.LineBasicMaterial({ color: '#c9a77c' })); g.add(w);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, 0.05, 6), M.copper); top.position.y = 0.26; g.add(top);
    }
    if (l.kind === 'kids') { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 32, 1, true), M.teal); s.position.y = 0.06; g.add(s); }
    if (['globe', 'shade', 'wire', 'kids'].includes(l.kind)) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.6 - l.h, 6), M.dark); c.position.y = (2.6 - l.h) / 2 + 0.1; g.add(c); }
    (l.mount ? mounts[l.mount] : f < 0 ? root : floors[f]).add(g);
    lamps[id] = { ...l, f, bulb, glow, pos: new THREE.Vector3(l.x, y - (l.kind === 'spot' ? 0.08 : 0), -l.d - (l.kind === 'hex' ? 0.3 : l.kind === 'strip' ? -0.12 : 0)), group: g };
  }

  // --- camera's: een wit bolletje met zwarte lens, en de deurbel naast de voordeur
  for (const c of Object.values(CAMERAS)) {
    if (c.bell) {
      // Reolink-deurbel: donkere capsule met lens boven en een blauwe lichtring om de knop.
      const b = new THREE.Group(); b.position.set(c.x, c.h + 0.075, -c.d - 0.008); root.add(b); facade.front.push(b);
      const put = (geo, mat, y, z, flat) => { const m = new THREE.Mesh(geo, mat); m.position.set(0, y, z); if (flat) m.rotation.x = Math.PI / 2; b.add(m); return m; };
      const shell = put(new THREE.CapsuleGeometry(0.026, 0.09, 6, 24), M.dark, 0, 0); shell.scale.z = 0.8; shell.castShadow = true;
      put(new THREE.CylinderGeometry(0.0185, 0.0185, 0.004, 28), M.gloss, 0.038, 0.021, true); put(new THREE.CylinderGeometry(0.009, 0.009, 0.007, 20), M.metal, 0.038, 0.022, true); put(new THREE.SphereGeometry(0.0055, 12, 8), M.gloss, 0.038, 0.025);
      put(new THREE.TorusGeometry(0.0145, 0.0022, 8, 32), new THREE.MeshStandardMaterial({ color: '#1b4dff', emissive: '#0a4dff', emissiveIntensity: 1.3 }), -0.042, 0.0215);
      continue;
    }
    const f = ROOMS[c.room].f, g = new THREE.Group(); g.position.set(c.x, FLOOR_Y[f] + c.h, -c.d); (c.mount ? mounts[c.mount] : furniture[f]).add(g);
    if (c.mount) g.rotation.x = -Math.PI / 2; // voet tegen de voormuur, lens de kamer in
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 24), M.white), ball = new THREE.Mesh(new THREE.SphereGeometry(0.048, 24, 16), M.white), lens = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), M.black);
    base.position.y = 0.015; ball.position.y = 0.07; lens.position.set(...(c.mount ? [0, 0.1, -0.012] : [(W / 2 - c.x) * 0.012, 0.075, 0])); ball.castShadow = true; g.add(base, ball, lens);
  }

  // --- dak
  const e = 0.05, back = 9.2, s = 0.857;
  const R = (d) => mainRoof(d) + e, G = (dx) => RIDGE_Y + e - 1.26 * dx, C = W / 2;
  const roofFull = new THREE.Group(), roofLow = [null, new THREE.Group(), new THREE.Group()];
  root.add(roofFull, roofLow[1], roofLow[2]);
  const strip = (g, x0, x1, d0, d1) => slab(g, M.roof, [[x0, R(d0), d0], [x1, R(d0), d0], [x1, R(d1), d1], [x0, R(d1), d1]], 0.12);
  strip(roofFull, -0.15, 5.85, RIDGE_D, back);
  strip(roofLow[1], -0.15, 5.85, 8.62, back);
  strip(roofLow[2], -0.15, 5.85, 5.98, back);
  for (const k of [-1, 1]) {
    slab(roofFull, M.roof, [[C, G(0), -0.75], [C, G(0), RIDGE_D], [C + k * s * (RIDGE_D + 0.75), G(s * (RIDGE_D + 0.75)), -0.75]], 0.12);
    slab(roofFull, M.roof, [[C, R(RIDGE_D), RIDGE_D], [C + k * 3, R(RIDGE_D), RIDGE_D], [C + k * 3, R(-0.1), -0.1], [C + k * 2.957, R(-0.1), -0.1]], 0.12);
    // Witte windveren met klossen, zoals op de foto.
    const tip = 3.5;
    beam(roofFull, M.white, [C, G(0) - 0.1, -0.77], [C + k * tip, G(tip) - 0.1, -0.77], 0.05, 0.26);
    beam(roofFull, M.white, [C, G(0) - 0.2, -0.56], [C + k * tip, G(tip) - 0.2, -0.56], 0.4, 0.04);
    for (let i = 0; i < 8; i++) { const dx = 0.3 + i * 0.42; box(roofFull, M.white, 0.07, 0.15, 0.42, C + k * dx, G(dx) - 0.42, -0.55); }
  }
  beam(roofFull, M.dark, [-0.15, RIDGE_Y + 0.08, RIDGE_D], [5.85, RIDGE_Y + 0.08, RIDGE_D], 0.2, 0.1);
  beam(roofFull, M.dark, [C, RIDGE_Y + 0.08, -0.75], [C, RIDGE_Y + 0.08, RIDGE_D], 0.2, 0.1);

  // Op het achterdak: dakramen en zonnepanelen.
  const tiltBack = Math.atan(1.08);
  const onRoof = (g, mat, w, len, h, x, d) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat);
    m.position.set(x, R(d) + 0.05, -d); m.rotation.x = -tiltBack; m.castShadow = true; g.add(m); return m;
  };
  for (const g of [roofFull, roofLow[2]]) for (const x of [1.26, 4.45]) {
    onRoof(g, M.dark, 1.1, 1.2, 0.12, x, 8.15);
    onRoof(g, roomGlass('slaapkamer1'), 0.94, 1.04, 0.14, x, 8.15);
  }
  const solar = (g, cols, rows) => { for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) onRoof(g, M.solar, 1.0, 1.68, 0.05, 1.1 + i * 1.03, 4.25 + r * 1.17); };
  solar(roofFull, 5, 2);
  box(roofFull, M.dark, 0.32, 0.95, 0.42, 0.32, RIDGE_Y - 0.55, 3.75);
  // Goot
  for (const g of [roofFull, roofLow[1], roofLow[2]]) box(g, M.metal, 6, 0.12, 0.14, W / 2, R(back) - 0.2, back + 0.04);

  // Plat dak op de aanbouw: zichtbaar zodra je boven de begane grond kijkt.
  const extRoof = new THREE.Group(); root.add(extRoof);
  box(extRoof, M.flatRoof, 6, 0.1, 2.3, W / 2, 2.9, 9.8);
  box(extRoof, M.white, 6.06, 0.1, 0.06, W / 2, 2.94, 10.9); box(extRoof, M.white, 0.06, 0.1, 1.7, -0.18, 2.94, 10.05);
  box(extRoof, M.flatRoof, 6, 0.14, 0.3, W / 2, 2.9, 10.73); box(extRoof, M.flatRoof, 0.25, 0.14, 1.7, -0.03, 2.9, 10.05);
  for (const x of [1.7, 4.3]) { // buitendelen van de airco
    box(extRoof, M.black, 0.6, 0.08, 0.36, x, 3.0, 9.75); box(extRoof, M.white, 0.82, 0.56, 0.3, x, 3.08, 9.75); box(extRoof, M.black, 0.6, 0.42, 0.01, x - 0.06, 3.14, 9.597);
    const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.012, 32), M.black); fanRing.rotation.x = Math.PI / 2; fanRing.position.set(x + 0.1, 3.36, -9.905); extRoof.add(fanRing);
  }
  // Zonwering boven de schuifpui en de regenpijpen: zakken mee met de achtergevel.
  facade.back.push(box(root, M.pergola, 5.1, 0.17, 0.16, 2.85, 2.48, 10.96));
  for (const [x, mat] of [[5.71, M.metal], [5.84, M.white]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.95, 12), mat); p.position.set(x, 1.35, -10.93); p.castShadow = true; root.add(p); facade.back.push(p); }

  // --- voorgevel: baksteen aan de zijkanten, blauwe delen in het midden, witte banden
  box(upDecor, M.siding, 4.1, 0.3, 0.03, W / 2, 2.62, -0.365);
  box(upDecor, M.white, 4.3, 0.17, 0.07, W / 2, 2.45, -0.38);
  for (const x of [0.32, 5.38]) { box(upDecor, M.brick, 0.95, 0.42, 0.04, x, 2.65, -0.365); box(upDecor, M.white, 0.98, 0.16, 0.08, x, 3.05, -0.385); }
  for (const x of [-0.12, 5.82]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 5.2, 12), M.metal); p.position.set(x, 2.6, 0.45); p.castShadow = true; roofFull.add(p); }
  box(roofFull, M.white, 1.1, 0.14, 0.3, 2.89, FLOOR_Y[2] + 2.02, -0.5);
  box(roofFull, M.white, 1.62, 0.17, 0.22, 4.175, FLOOR_Y[1] + 2.13, -0.47); // rolluikkast
  box(outside, M.white, 0.24, 0.1, 0.02, 2.4, 1.75, -0.36);

  // --- buren, naar foto's
  for (const k of [-1, 1, 2]) neighbour(k, neighbours, M, { box, slab, beam, onRoof, solar });

  const charger = garden(outside, neighbours, M, box);
  bake(neighbours);

  function setWall(w, h) {
    if (Math.abs(w.h - h) < 1e-4) return;
    w.h = h; wallGeometry(w, h, w.mesh.geometry);
    if (w.mount === 'hex') { const t = lamps['light.tractor'], y = Math.min(LAMPS['light.tractor'].h, h - 0.22); t.group.position.y = FLOOR_Y[2] + y; t.clip(h - y); }
    // Wat aan de muur hangt verdwijnt als de muur zakt.
    if (w.mount) mounts[w.mount].visible = h > 1.6;
    if (w.f === 0) for (const o of facade[w.side] ?? []) o.visible = h > 2.1;
    for (const p of w.parts) {
      const f = THREE.MathUtils.clamp((h - p.y0) / (p.y1 - p.y0), 0, 1);
      p.group.visible = f > 0.05; p.group.scale.y = Math.max(f, 0.01);
    }
  }

  return { root, charger, mounts, floors, furniture, stairs, walls, setWall, lamps, glassByRoom, covers, doors, upDecor, outside, neighbours, roofFull, roofLow, extRoof };
}
