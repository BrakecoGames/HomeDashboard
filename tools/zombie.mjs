// Maakt van het gedownloade model één klein bestand: src/models/zombie.glb.
// Gebruik: node tools/zombie.mjs <map met scene.gltf>
// Vier delen worden één, punten in korte getallen, plaatjes als webp, en stilstaande botten gaan uit de beweging.
import fs from 'node:fs';
import { chromium } from '@playwright/test';

const dir = process.argv[2], j = JSON.parse(fs.readFileSync(`${dir}/scene.gltf`)), bin = fs.readFileSync(`${dir}/scene.bin`);
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function read(i) {
  const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type], w = n * T.BYTES_PER_ELEMENT, step = v.byteStride ?? w, at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Float32Array(a.count * n);
  for (let k = 0; k < a.count; k++) out.set(new T(bin.buffer.slice(bin.byteOffset + at + k * step, bin.byteOffset + at + k * step + w)), k * n);
  return out;
}
const chunks = [], views = [], accessors = []; let size = 0;
const view = (buf, extra = {}) => { const pad = (4 - buf.length % 4) % 4; chunks.push(buf, Buffer.alloc(pad)); views.push({ buffer: 0, byteOffset: size, byteLength: buf.length, ...extra }); size += buf.length + pad; return views.length - 1; };
const put = (arr, type, componentType, extra = {}, v = {}) => { accessors.push({ bufferView: view(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), v), componentType, count: arr.length / (v.width ?? SIZE[type]), type, ...extra }); if (v.width) delete views.at(-1).width; return accessors.length - 1; };

// --- vorm
const P = [], N = [], U = [], J = [], W = [], I = [];
for (const m of j.meshes) for (const p of m.primitives) {
  const base = P.length / 3, get = (k) => read(p.attributes[k]); for (const x of get('POSITION')) P.push(x);
  const nor = get('NORMAL'); for (let i = 0; i < nor.length; i += 3) N.push(...[0, 1, 2].map((c) => Math.round(nor[i + c] * 127)), 0);
  for (const x of get('TEXCOORD_0')) { if (x < 0 || x > 1) throw new Error('uv buiten 0..1'); U.push(Math.round(x * 65535)); }
  for (const x of get('JOINTS_0')) J.push(x);
  const w = get('WEIGHTS_0'); for (let i = 0; i < w.length; i += 4) { const r = [0, 1, 2, 3].map((c) => Math.round(w[i + c] * 255)), big = r.indexOf(Math.max(...r)); r[big] += 255 - r.reduce((a, b) => a + b); W.push(...r); }
  for (const x of read(p.indices)) I.push(base + x);
}
const min = [0, 1, 2].map((c) => P.reduce((a, x, i) => (i % 3 === c ? Math.min(a, x) : a), Infinity)), max = [0, 1, 2].map((c) => P.reduce((a, x, i) => (i % 3 === c ? Math.max(a, x) : a), -Infinity));
const attributes = { POSITION: put(Float32Array.from(P), 'VEC3', 5126, { min, max }), NORMAL: put(Int8Array.from(N), 'VEC3', 5120, { normalized: true }, { byteStride: 4, width: 4 }), TEXCOORD_0: put(Uint16Array.from(U), 'VEC2', 5123, { normalized: true }), JOINTS_0: put(Uint8Array.from(J), 'VEC4', 5121), WEIGHTS_0: put(Uint8Array.from(W), 'VEC4', 5121, { normalized: true }) };
const indices = put(Uint16Array.from(I), 'SCALAR', 5123);

// --- botten en beweging
const nodes = j.nodes.map(({ mesh, skin, ...n }) => ({ ...n, name: n.name?.replace(/^mixamorig:/, '').replace(/_0\d+$/, '') })), first = j.nodes.findIndex((n) => n.mesh != null); nodes[first] = { ...nodes[first], name: 'zombielijf', mesh: 0, skin: 0 };
const skins = [{ joints: j.skins[0].joints, inverseBindMatrices: put(read(j.skins[0].inverseBindMatrices), 'MAT4', 5126) }];
const anim = j.animations[0], times = new Map(), samplers = [], channels = [];
for (const c of anim.channels) {
  const s = anim.samplers[c.sampler], t = read(s.input), v = read(s.output), n = v.length / t.length, node = nodes[c.target.node], still = v.every((x, i) => Math.abs(x - v[i % n]) < 1e-4);
  if (still) { node[c.target.path] = [...v.slice(0, n)]; continue; }
  const key = [...t].join(); if (!times.has(key)) times.set(key, put(t, 'SCALAR', 5126, { min: [t[0]], max: [t.at(-1)] }));
  channels.push({ sampler: samplers.length, target: c.target }); samplers.push({ input: times.get(key), output: put(v, n === 4 ? 'VEC4' : 'VEC3', 5126), interpolation: s.interpolation ?? 'LINEAR' });
}

// --- plaatjes
const b = await chromium.launch(), page = await b.newPage();
const webp = async (name, q) => { const src = `data:image/png;base64,${fs.readFileSync(`${dir}/textures/${name}`).toString('base64')}`; return Buffer.from(await page.evaluate(async ([src, q]) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = Math.min(1024, im.width); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/webp', q).split(',')[1]; }, [src, q]), 'base64'); };
const images = []; for (const [n, q] of [['Scene_-_Root_diffuse.png', 0.86], ['Scene_-_Root_normal.png', 0.8]]) images.push({ mimeType: 'image/webp', bufferView: view(await webp(n, q)) });
await b.close();

const out = { asset: { version: '2.0', copyright: 'Zombie Walk Test, OSCAR CREATIVO, CC-BY-4.0, https://sketchfab.com/3d-models/zombie-walk-test-165fd9342c364216bfdd8c2f1102223c' }, extensionsUsed: ['KHR_mesh_quantization', 'EXT_texture_webp'], extensionsRequired: ['KHR_mesh_quantization', 'EXT_texture_webp'], scene: 0, scenes: j.scenes, nodes, skins, meshes: [{ primitives: [{ attributes, indices, material: 0 }] }],
  materials: [{ name: 'zombie', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.78 }, normalTexture: { index: 1 } }], textures: [0, 1].map((source) => ({ sampler: 0, extensions: { EXT_texture_webp: { source } } })), samplers: [{ magFilter: 9729, minFilter: 9987 }], images,
  animations: [{ name: 'lopen', samplers, channels }], accessors, bufferViews: views, buffers: [{ byteLength: size }] };
let text = Buffer.from(JSON.stringify(out)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
const head = (n, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(n, 0); h.writeUInt32LE(t, 4); return h; }, body = Buffer.concat([head(text.length, 0x4e4f534a), text, head(size, 0x004e4942), ...chunks]), top = Buffer.alloc(12); top.writeUInt32LE(0x46546c67, 0); top.writeUInt32LE(2, 4); top.writeUInt32LE(12 + body.length, 8);
fs.writeFileSync('src/models/zombie.glb', Buffer.concat([top, body])); console.log(`${Math.round((12 + body.length) / 1024)} kB, ${I.length / 3} driehoeken, ${P.length / 3} punten, bewegende sporen ${channels.length}, maat ${min.map(Math.round)} tot ${max.map(Math.round)}`);
