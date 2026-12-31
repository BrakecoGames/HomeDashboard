// Inbouwspots: vierkante spotjes in het plafond die recht naar beneden schijnen (plan.js: at = de plekken van één groep).
// Alle spots samen zijn één echte lichtbron hoog boven het huis, met een plaatje ervoor dat alleen bij elke spot licht doorlaat.
// Zo valt het licht ook op de bank en de tafel, met één schaduwkaart in plaats van een lamp per spot. Dat houdt het licht voor een iPad.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR_Y, W } from './plan.js';

const HIGH = 80, HALF = 6.6, MID_D = 5.2, SIZE = 512, DEEP = 10.53; // DEEP = binnendiepte van het huis

// De spotjes zelf, met een vage lichtkegel eronder. Geeft de groep en het materiaal van de kegels.
export function spotFixtures(l, y, bulb, M) {
  const g = new THREE.Group(), rims = [], lenses = [], cones = [], put = (list, geo, x, h, d) => list.push(geo.toNonIndexed().translate(x - l.x, h, l.d - d));
  for (const [x, d] of l.at) {
    for (const k of [-1, 1]) { put(rims, new THREE.BoxGeometry(0.13, 0.014, 0.018), x, 0, d + k * 0.056); put(rims, new THREE.BoxGeometry(0.018, 0.014, 0.095), x + k * 0.056, 0, d); }
    put(lenses, new THREE.CylinderGeometry(0.036, 0.036, 0.012, 20), x, 0, d);
    const long = 1.7; put(cones, new THREE.CylinderGeometry(0.04, 0.6, long, 32, 1, true), x, -long / 2 - 0.01, d);
  }
  const plates = l.at.map(([x, d]) => new THREE.BoxGeometry(0.096, 0.006, 0.096).toNonIndexed().translate(x - l.x, 0, l.d - d));
  g.add(new THREE.Mesh(mergeGeometries(rims), M.white), new THREE.Mesh(mergeGeometries(plates), M.black), new THREE.Mesh(mergeGeometries(lenses), bulb));
  const beam = new THREE.ShaderMaterial({
    uniforms: { tone: { value: new THREE.Color(0) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: 'varying vec3 n; varying vec3 e; varying float t; void main() { t = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tone; varying vec3 n; varying vec3 e; varying float t; void main() { float a = abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(tone * a * a * t * t * t, 1.0); }',
  });
  const cone = new THREE.Mesh(mergeGeometries(cones), beam); cone.name = 'lichtkegels'; cone.renderOrder = 3; g.add(cone);
  return { group: g, beam: beam.uniforms.tone.value };
}

export function makeDownlights(root) {
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const c = cv.getContext('2d'), map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  const light = new THREE.SpotLight('#ffffff', 0, 0, Math.atan(HALF / HIGH), 0.02, 0); light.name = 'inbouwspots';
  light.position.set(W / 2, HIGH, -MID_D); light.target.position.set(W / 2, 0, -MID_D - 0.001); light.map = map;
  light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.camera.near = HIGH - 5; light.shadow.camera.far = HIGH + 1; light.shadow.bias = -0.0006; light.shadow.normalBias = 0.02; light.shadow.radius = 4; light.shadow.autoUpdate = false;
  root.add(light, light.target);
  let was = '';
  // groups: [{ at, level, color }]. Tekent alleen opnieuw als er iets veranderde.
  return { light, set(groups, power) {
    const live = groups.filter((q) => q.level > 0), key = JSON.stringify(live.map((q) => [q.at, q.level.toFixed(3), q.color.getHex()]));
    light.intensity = live.length ? power : 0; if (key === was || !live.length) return; was = key;
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, SIZE, SIZE); c.globalCompositeOperation = 'lighter';
    const px = SIZE / (HALF * 2), rgb = new THREE.Color();
    c.save(); c.beginPath(); c.rect(SIZE / 2 - W / 2 * px, SIZE / 2 - (DEEP - MID_D) * px, W * px, DEEP * px); c.clip(); // niets op of buiten de muren
    for (const { at, level, color } of live) for (const [x, d] of at) {
      const X = SIZE / 2 + (x - W / 2) * px, Y = SIZE / 2 - (d - MID_D) * px, r = 1.25 * px, f = c.createRadialGradient(X, Y, 0, X, Y, r);
      for (let i = 0; i <= 12; i++) { const t = i / 12, k = level * (Math.exp(-t * t * 7.5) - Math.exp(-7.5)) / (1 - Math.exp(-7.5)); f.addColorStop(t, `#${rgb.copy(color).multiplyScalar(Math.max(0, k)).getHexString()}`); }
      c.fillStyle = f; c.fillRect(X - r, Y - r, r * 2, r * 2);
    }
    c.restore(); map.needsUpdate = true;
  } };
}

export const spotHeight = (f) => FLOOR_Y[f] + 2.62;
