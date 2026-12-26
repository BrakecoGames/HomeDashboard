// Maakt van de gedownloade pompoen één klein bestand: src/models/pumpkin.glb. Straal 1, onderkant op 0, gezicht naar +z.
// Gebruik: node tools/pumpkin.mjs <map met scene.gltf>
// De kleur van elk punt zegt hoeveel kaarslicht erop valt: 1 = binnenkant, ertussenin = de snijranden, 0 = buitenkant.
import fs from 'node:fs';
import * as THREE from 'three';
import { chromium } from '@playwright/test';

const dir = process.argv[2], j = JSON.parse(fs.readFileSync(`${dir}/scene.gltf`)), bin = fs.readFileSync(`${dir}/scene.bin`), TYPES = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3 };
function read(i) {
  const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type], w = n * T.BYTES_PER_ELEMENT, step = v.byteStride ?? w, at = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Float64Array(a.count * n);
  for (let k = 0; k < a.count; k++) out.set(new T(bin.buffer.slice(at + k * step, at + k * step + w)), k * n); return out;
}
const R = 228, MID = new THREE.Vector3(0, 0.72, 0), P = [], N = [], U = [], C = [], I = [], v = new THREE.Vector3(), n = new THREE.Vector3(), r = new THREE.Vector3();
for (const i of j.nodes[2].children) {
  const o = j.nodes[i], m = new THREE.Matrix4().fromArray(o.matrix), nm = new THREE.Matrix3().getNormalMatrix(m), p = j.meshes[j.nodes[o.children[0]].mesh].primitives[0], base = P.length / 3, pos = read(p.attributes.POSITION), nor = read(p.attributes.NORMAL), uv = read(p.attributes.TEXCOORD_0);
  for (let q = 0; q < pos.length; q += 3) {
    v.fromArray(pos, q).applyMatrix4(m).divideScalar(R); n.fromArray(nor, q).applyMatrix3(nm).normalize(); P.push(v.x, v.y, v.z); N.push(...n.toArray().map((x) => Math.round(x * 127)), 0);
    const out = n.dot(r.copy(v).sub(MID).normalize()), hollow = o.name.startsWith('Body'); C.push(...Array(3).fill(hollow ? Math.round(255 * (1 - THREE.MathUtils.smoothstep(out, -0.35, 0.3))) : 0), 255);
  }
  for (const x of uv) U.push(x); for (const x of read(p.indices)) I.push(base + x);
}
if (P.length / 3 > 65535) throw new Error('te veel punten');
const chunks = [], bufferViews = [], accessors = []; let size = 0;
const view = (buf, extra = {}) => { const pad = (4 - buf.length % 4) % 4; chunks.push(buf, Buffer.alloc(pad)); bufferViews.push({ buffer: 0, byteOffset: size, byteLength: buf.length, ...extra }); size += buf.length + pad; return bufferViews.length - 1; };
const put = (arr, type, componentType, count, extra = {}, v = {}) => { accessors.push({ bufferView: view(Buffer.from(arr.buffer), v), componentType, count, type, ...extra }); return accessors.length - 1; };
const count = P.length / 3, edge = (f, s) => [0, 1, 2].map((c) => P.reduce((a, x, i) => (i % 3 === c ? f(a, x) : a), s)), min = edge(Math.min, Infinity), max = edge(Math.max, -Infinity);
const attributes = { POSITION: put(Float32Array.from(P), 'VEC3', 5126, count, { min, max }), NORMAL: put(Int8Array.from(N), 'VEC3', 5120, count, { normalized: true }, { byteStride: 4 }), TEXCOORD_0: put(Float32Array.from(U), 'VEC2', 5126, count), COLOR_0: put(Uint8Array.from(C), 'VEC4', 5121, count, { normalized: true }) }, indices = put(Uint16Array.from(I), 'SCALAR', 5123, I.length);
const b = await chromium.launch(), page = await b.newPage(), images = [];
for (const [f, q] of [['Pumpkin_baseColor.png', 0.86], ['Pumpkin_normal.png', 0.8]]) {
  const s = await page.evaluate(async ([src, q]) => { const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 1024, 1024); return c.toDataURL('image/webp', q).split(',')[1]; }, [`data:image/png;base64,${fs.readFileSync(`${dir}/textures/${f}`).toString('base64')}`, q]);
  images.push({ mimeType: 'image/webp', bufferView: view(Buffer.from(s, 'base64')) });
}
await b.close();
const ext = ['KHR_mesh_quantization', 'EXT_texture_webp'], out = { asset: { version: '2.0', copyright: "Jack-o'-lantern, patrakeevasveta, CC-BY-4.0, https://sketchfab.com/3d-models/jack-o-lantern-cda283e2838844559748720ee075d0df" }, extensionsUsed: ext, extensionsRequired: ext, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'pompoen', mesh: 0 }], meshes: [{ primitives: [{ attributes, indices, material: 0 }] }],
  materials: [{ doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.5 }, normalTexture: { index: 1 } }], textures: [0, 1].map((source) => ({ sampler: 0, extensions: { EXT_texture_webp: { source } } })), samplers: [{ magFilter: 9729, minFilter: 9987 }], images, accessors, bufferViews, buffers: [{ byteLength: size }] };
let text = Buffer.from(JSON.stringify(out)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]);
const head = (...x) => { const h = Buffer.alloc(x.length * 4); x.forEach((k, i) => h.writeUInt32LE(k, i * 4)); return h; };
fs.writeFileSync(process.argv[3] ?? 'src/models/pumpkin.glb', Buffer.concat([head(0x46546c67, 2, 28 + text.length + size, text.length, 0x4e4f534a), text, head(size, 0x004e4942), ...chunks])); console.log(`${Math.round((28 + text.length + size) / 1024)} kB, ${I.length / 3} driehoeken, ${count} punten`, min, max);
