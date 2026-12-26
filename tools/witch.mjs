// Maakt van de gedownloade heks één klein bestand: src/models/witch.glb. Vliegt naar +z, ongeveer 3,2 m lang, midden op 0.
// Gebruik: node tools/witch.mjs <sand_witch.glb>
// Het origineel is van zandsteen. Hier krijgt ze per punt een kleur (hoed, huid, gewaad, laarzen) en een nieuwe bezem van stro.
import fs from 'node:fs';
import * as THREE from 'three';
import { chromium } from '@playwright/test';

const src = fs.readFileSync(process.argv[2]), jl = src.readUInt32LE(12), j = JSON.parse(src.toString('utf8', 20, 20 + jl)), bin = src.subarray(28 + jl), TYPES = { 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3 };
function read(i) {
  const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type], w = n * 4, step = v.byteStride ?? w, at = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Float64Array(a.count * n);
  for (let k = 0; k < a.count; k++) out.set(new T(bin.buffer.slice(at + k * step, at + k * step + w)), k * n); return out;
}
const part = (m) => { const p = j.meshes[m].primitives[0]; return { P: read(p.attributes.POSITION), N: read(p.attributes.NORMAL), U: read(p.attributes.TEXCOORD_0), I: read(p.indices) }; };
// Losse stukken van de huid (in de texture) horen steeds bij één lichaamsdeel.
function islands({ P, U, I }, uv = true) {
  const n = P.length / 3, key = new Map(), id = []; for (let i = 0; i < n; i++) { const k = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], ...(uv ? [U[i * 2], U[i * 2 + 1]] : [])].map((x) => x.toFixed(4)).join(); if (!key.has(k)) key.set(k, key.size); id.push(key.get(k)); }
  const up = [...key.values()], top = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; }; for (let i = 0; i < I.length; i += 3) { up[top(id[I[i]])] = top(id[I[i + 1]]); up[top(id[I[i + 1]])] = top(id[I[i + 2]]); }
  const box = new Map(), of = id.map((x) => top(x)); of.forEach((r, i) => { let b = box.get(r); if (!b) box.set(r, b = new THREE.Box3()); b.expandByPoint(new THREE.Vector3().fromArray(P, i * 3)); }); return of.map((r) => box.get(r));
}
const K = 0.32, MID = [0.15, 2.1, -2.7], out = { P: [], N: [], U: [], C: [], I: [] }, tint = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b].map((x) => Math.round(x * 255)); };
const HAT = tint('#4a3a68'), SKIN = tint('#86b356'), ROBE = tint('#54328c'), BOOT = tint('#3a2c2c'), WOOD = tint('#8a5c34'), STRAW = ['#d8a648', '#c08a34', '#e6bd62', '#a87428'].map(tint), BAND = tint('#c2571c'), FLAT = [0.0005, 0.0005]; // FLAT: hoekje van de texture dat wit wordt gemaakt
function add(P, N, U, I, color) { const base = out.P.length / 3; for (let i = 0; i < P.length / 3; i++) { for (let c = 0; c < 3; c++) { out.P.push((P[i * 3 + c] - MID[c]) * K); out.N.push(Math.round(N[i * 3 + c] * 127)); } out.N.push(0); out.U.push(...(U ? [U[i * 2], U[i * 2 + 1]] : FLAT)); out.C.push(...color(i), 255); } for (const x of I) out.I.push(base + x); }

const w = part(0), isl = islands(w);
add(w.P, w.N, w.U, w.I, (i) => {
  const [x, y, z] = [w.P[i * 3], w.P[i * 3 + 1], w.P[i * 3 + 2]], b = isl[i], h = b.max.x - b.min.x;
  if (b.min.y > 3.6 && (h > 1 || b.max.y > 4.22)) return HAT;
  if (b.min.y > 2.9 && b.min.z > -0.7 && b.min.x > -0.6) return SKIN; // gezicht en hals
  if ((x < -0.3 && z > 1.2) || (y < 0.93 && x > 0.2 && z > -0.72)) return SKIN; // handen
  return z < -3.62 && y > 1.9 ? BOOT : ROBE;
});
const s = part(2), rod = islands(s, false).map((b) => b.max.z > 0), renum = new Map(), keep = []; rod.forEach((ok, i) => { if (ok) { renum.set(i, keep.length); keep.push(i); } });
add(keep.flatMap((i) => [...s.P.slice(i * 3, i * 3 + 3)]), keep.flatMap((i) => [...s.N.slice(i * 3, i * 3 + 3)]), null, [...s.I].filter((i) => rod[i]).map((i) => renum.get(i)), () => WOOD);
const geo = (g, color) => { g.computeVertexNormals(); add(g.attributes.position.array, g.attributes.normal.array, null, g.index.array, () => color); };
// Bezem: bundel gebogen strootjes rond het eind van de steel, met twee touwtjes.
let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, core = (z0, z1) => { const b = new THREE.Box3(); keep.forEach((i) => { if (s.P[i * 3 + 2] > z0 && s.P[i * 3 + 2] < z1) b.expandByPoint(new THREE.Vector3().fromArray(s.P, i * 3)); }); return b.getCenter(new THREE.Vector3()); }, tail = core(-9, -6.1), before = core(-5.8, -5.2), dir = tail.clone().sub(before).normalize(), from = before.clone().addScaledVector(dir, 0.1), a1 = new THREE.Vector3(1, 0, 0), a2 = new THREE.Vector3().crossVectors(dir, a1).normalize();
for (let i = 0; i < 150; i++) {
  const a = rnd() * 6.283, r = Math.sqrt(rnd()), long = 2.3 + rnd() * 0.6 - r * 0.35, wide = 0.62 + rnd() * 0.16, off = (k) => a1.clone().multiplyScalar(Math.cos(a) * k).addScaledVector(a2, Math.sin(a) * k), at = (t, k) => from.clone().addScaledVector(dir, t * long).add(off(k));
  geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(-0.06, 0.1 * r + 0.06), at(0.14, 0.2 * r), at(0.45, wide * r), at(0.78, wide * r * 0.98), at(1, wide * r * (0.75 + rnd() * 0.3))]), 6, 0.045, 4), STRAW[Math.floor(rnd() * 4)]);
}
for (const [t, r] of [[0.28, 0.2], [0.42, 0.25]]) { const g = new THREE.TorusGeometry(r, 0.05, 6, 18); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)).translate(...from.clone().addScaledVector(dir, t).toArray()); geo(g, BAND); }
// Ogen: twee eenvoudige gloeiende bollen op de plek van de oude.
const e = part(1), mid = (Math.max(...e.P.filter((_, i) => i % 3 === 0)) + Math.min(...e.P.filter((_, i) => i % 3 === 0))) / 2, eyes = [0, 1].map((side) => { const b = new THREE.Box3(); for (let i = 0; i < e.P.length; i += 3) if ((e.P[i] > mid) === !!side) b.expandByPoint(new THREE.Vector3().fromArray(e.P, i)); return b; }), eye = { P: [], I: [] };
for (const b of eyes) { const c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), g = new THREE.SphereGeometry(0.5, 14, 10).scale(z.x, z.y, z.z).translate(c.x, c.y, c.z), base = eye.P.length / 3; g.attributes.position.array.forEach((x, i) => eye.P.push((x - MID[i % 3]) * K)); g.index.array.forEach((x) => eye.I.push(base + x)); }

if (out.P.length / 3 > 65535) throw new Error('te veel punten');
const chunks = [], bufferViews = [], accessors = []; let size = 0;
const view = (buf, extra = {}) => { const pad = (4 - buf.length % 4) % 4; chunks.push(buf, Buffer.alloc(pad)); bufferViews.push({ buffer: 0, byteOffset: size, byteLength: buf.length, ...extra }); size += buf.length + pad; return bufferViews.length - 1; };
const put = (arr, type, componentType, count, extra = {}, v = {}) => { accessors.push({ bufferView: view(Buffer.from(arr.buffer), v), componentType, count, type, ...extra }); return accessors.length - 1; };
const edge = (P, f, s) => [0, 1, 2].map((c) => P.reduce((a, x, i) => (i % 3 === c ? f(a, x) : a), s)), pos = (P) => put(Float32Array.from(P), 'VEC3', 5126, P.length / 3, { min: edge(P, Math.min, Infinity), max: edge(P, Math.max, -Infinity) }), count = out.P.length / 3;
const body = { attributes: { POSITION: pos(out.P), NORMAL: put(Int8Array.from(out.N), 'VEC3', 5120, count, { normalized: true }, { byteStride: 4 }), TEXCOORD_0: put(Float32Array.from(out.U), 'VEC2', 5126, count), COLOR_0: put(Uint8Array.from(out.C), 'VEC4', 5121, count, { normalized: true }) }, indices: put(Uint16Array.from(out.I), 'SCALAR', 5123, out.I.length), material: 0 };
const look = { attributes: { POSITION: pos(eye.P) }, indices: put(Uint16Array.from(eye.I), 'SCALAR', 5123, eye.I.length), material: 1 };
// Texture: alleen de schaduw in de plooien (roodkanaal van het origineel), plus het reliëf.
const b = await chromium.launch(), page = await b.newPage(), images = [], img = (i) => { const v = j.bufferViews[j.images[i].bufferView]; return bin.subarray(v.byteOffset, v.byteOffset + v.byteLength).toString('base64'); };
for (const [i, ao, q] of [[1, true, 0.8], [2, false, 0.6]]) {
  const t = await page.evaluate(async ([src, ao, q]) => {
    const im = new Image(); im.src = src; await im.decode(); const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, N, N);
    if (ao) { const d = x.getImageData(0, 0, N, N); for (let k = 0; k < d.data.length; k += 4) { const v = 255 * (0.3 + 0.7 * (d.data[k] / 255) ** 1.2); d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); }
    x.fillStyle = ao ? '#fff' : 'rgb(128,128,255)'; x.fillRect(0, 0, 10, 10); return c.toDataURL('image/webp', q).split(',')[1];
  }, [`data:image/png;base64,${img(i)}`, ao, q]);
  images.push({ mimeType: 'image/webp', bufferView: view(Buffer.from(t, 'base64')) });
}
await b.close();
const ext = ['KHR_mesh_quantization', 'EXT_texture_webp'], g = { asset: { version: '2.0', copyright: 'Sand Witch, zachwise, CC-BY-4.0, https://sketchfab.com/3d-models/sand-witch-4e589a9f448f429f826f807f3d25c795' }, extensionsUsed: ext, extensionsRequired: ext, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'heksmodel', mesh: 0 }], meshes: [{ primitives: [body, look] }],
  materials: [{ name: 'heks', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.85 }, normalTexture: { index: 1 } }, { name: 'ogen', emissiveFactor: [1, 0.72, 0.1], pbrMetallicRoughness: { baseColorFactor: [1, 0.8, 0.2, 1], metallicFactor: 0 } }], textures: [0, 1].map((source) => ({ sampler: 0, extensions: { EXT_texture_webp: { source } } })), samplers: [{ magFilter: 9729, minFilter: 9987 }], images, accessors, bufferViews, buffers: [{ byteLength: size }] };
let text = Buffer.from(JSON.stringify(g)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
const head = (...x) => { const h = Buffer.alloc(x.length * 4); x.forEach((k, i) => h.writeUInt32LE(k, i * 4)); return h; };
fs.writeFileSync(process.argv[3] ?? 'src/models/witch.glb', Buffer.concat([head(0x46546c67, 2, 28 + text.length + size, text.length, 0x4e4f534a), text, head(size, 0x004e4942), ...chunks])); console.log(`${Math.round((28 + text.length + size) / 1024)} kB, ${(out.I.length + eye.I.length) / 3} driehoeken, ${count} punten`, 'steel', before.toArray(), tail.toArray());
