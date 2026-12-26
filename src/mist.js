// Mist rond het huis als het mistig is, met een zombie die over de stoep komt sjokken (zombie.js). Alleen in de stand Buiten.
// Ook hier geen rnd() uit textures.js: dat is één vaste reeks, waar alle planten van afhangen.
import * as THREE from 'three';
import { makeZombie } from './zombie.js';

const { lerp, smoothstep: smooth } = THREE.MathUtils;
const LAYERS = 8, DENSE = 14 / LAYERS,  TOP = 4.4, SIZE = 120; // dunne lagen boven elkaar: zo is er nergens een harde rand langs muren en hagen

// Wolkerige vlekken die aan alle kanten op elkaar aansluiten.
function noiseMap() {
  const N = 256, out = new Uint8Array(N * N * 4), grids = [4, 8, 16, 32].map((n) => ({ n, v: Array.from({ length: n * n }, Math.random) }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, k = 0.5;
    for (const { n, v } of grids) {
      const a = x / N * n, b = y / N * n, i = Math.floor(a), j = Math.floor(b), u = smooth(a - i, 0, 1), w = smooth(b - j, 0, 1), at = (p, q) => v[(q % n) * n + (p % n)];
      s += k * lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), w); k /= 2;
    }
    out.fill(Math.round(s / 0.9375 * 255), (y * N + x) * 4, (y * N + x) * 4 + 4);
  }
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

function veil(tint) {
  const pos = [], high = [], index = [];
  for (let i = 0; i < LAYERS; i++) { // van onder naar boven, dus van achter naar voren gezien vanuit de camera
    const h = i / (LAYERS - 1), n = pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(a * SIZE / 2, h * TOP, b * SIZE / 2); high.push(h); }
    index.push(n, n + 2, n + 1, n, n + 3, n + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setIndex(index); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('high', new THREE.Float32BufferAttribute(high, 1));
  const u = { time: { value: 0 }, map: { value: noiseMap() }, tint, much: { value: 1 } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: 'attribute float high; varying float h; varying vec2 at; void main(){ h=high; at=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform float time, much; uniform vec3 tint; varying float h; varying vec2 at;
      void main(){
        vec2 bend = vec2(texture2D(map, at*.021 + time*.0022).r, texture2D(map, at*.021 + 9.3 - time*.0018).r) - .5;
        float a = texture2D(map, at*.03 + bend*.16 + vec2(time*.0065, h*.10)).r, b = texture2D(map, at*.077 - bend*.2 + vec2(-time*.004, time*.003 + h*.17)).r;
        float wisp = smoothstep(.43 + h*.09, .62 + h*.07, a*.66 + b*.34); // hoe hoger, hoe dunner en slierter
        float d = (.02 + .30*wisp) * (1. - h*.6) * smoothstep(58., 26., length(at)) * much;
        gl_FragColor = vec4(tint, 1. - pow(1. - d, ${DENSE.toFixed(3)})); // minder lagen, elk wat dichter: samen even dik
      }`,
  }));
  mesh.name = 'mistlagen'; mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.position.y = -0.1; return { mesh, time: u.time, much: u.much };
}

export function makeMist(parent, redraw) {
  const tint = { value: new THREE.Color() }, group = new THREE.Group(); group.name = 'mist'; group.visible = false; parent.add(group);
  const layers = veil(tint), zombie = makeZombie(redraw); group.add(layers.mesh, zombie.g);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let on = false, spooky = false;
  return {
    group, zombie, tint, get on() { return on; },
    // spooky = Halloween: een dunne laag over de grond, en de zombie doet mee.
    set(value, color, party = false) { on = value; spooky = party; layers.much.value = on ? 1 : 0.42; document.body.classList.toggle('mist', on); tint.value.copy(color).convertLinearToSRGB(); }, // de laag tekent zonder kleurcorrectie, net als de mist van three.js
    alive(outside) { group.visible = (on || spooky) && outside; if (group.visible) zombie.load(); return group.visible && !calm.matches; },
    step(dt) { if (!group.visible) return; layers.time.value += dt; zombie.step(dt); },
  };
}
