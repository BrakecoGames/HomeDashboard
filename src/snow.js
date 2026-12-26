// Sneeuw die blijft liggen, op alles buiten wat naar boven wijst: dak, haag, gras, straat en auto's. En een sneeuwpop in de voortuin.
import * as THREE from 'three';

export function makeSnow(house) {
  const amount = { value: 0 }, done = new Set(), { outside, neighbours, roofFull, roofLow, extRoof } = house;
  function cover(mat, name) {
    if (done.has(mat) || !mat.isMeshStandardMaterial || mat.transparent || name === 'dieren') return; done.add(mat);
    mat.onBeforeCompile = (s) => {
      s.uniforms.uSnow = amount;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnowAt;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 snowAt = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nsnowAt = instanceMatrix * snowAt;\n#endif\nvSnowAt = (modelMatrix * snowAt).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vSnowAt; uniform float uSnow;
        float snowHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float snowNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(snowHash(i),snowHash(i+vec2(1,0)),f.x), mix(snowHash(i+vec2(0,1)),snowHash(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Binnen in huis valt geen sneeuw (plek van het huis in de wereld); het dak ligt daarboven.
          bool inside = abs(vSnowAt.x) < 2.95 && vSnowAt.z > -5.6 && vSnowAt.z < 5.1 && vSnowAt.y < 2.7;
          float up = inverseTransformDirection(nonPerturbedNormal, viewMatrix).y;
          float n = snowNoise(vSnowAt.xz * 1.7) * .6 + snowNoise(vSnowAt.xz * 7. + 3.) * .4;
          float s = inside ? 0. : uSnow * smoothstep(.3, .62, up + (n - .5) * .3) * mix(.8, 1., smoothstep(.2, .45, n));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .86) * (.93 + n * .1), s);
          roughnessFactor = mix(roughnessFactor, .92, s); metalnessFactor *= 1. - s;
          normal = normalize(mix(normal, nonPerturbedNormal, s * .85));
        }`);
    };
    mat.needsUpdate = true;
  }
  const layer = () => { for (const g of [outside, neighbours, roofFull, extRoof, ...roofLow]) g?.traverse((o) => { if (!o.isMesh) return; let p = o; while (p && p.name !== 'dieren') p = p.parent; if (!p) for (const m of [o.material].flat()) if (m.name !== 'water') cover(m); }); };

  // Sneeuwpop naast het pad.
  const man = new THREE.Group(); man.name = 'sneeuwpop'; man.position.set(3.75, -0.14, 3.35); man.rotation.y = -0.15; man.visible = false; outside.add(man);
  const flat = (color, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness }), white = flat('#eef2f6'), coal = flat('#1b1c1f'), carrot = flat('#e2762a'), wool = flat('#2f6b4f'), twig = flat('#5a4433');
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; man.add(m); return m; };
  for (const [r, y] of [[0.4, 0.34], [0.29, 0.88], [0.2, 1.27]]) add(new THREE.SphereGeometry(r, 28, 20), white, 0, y, 0).scale.y = 0.93;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.023, 10, 8), coal, s * 0.07, 1.32, 0.182);
  for (const y of [0.78, 0.9, 1.01]) add(new THREE.SphereGeometry(0.026, 10, 8), coal, 0, y, 0.265 - Math.abs(y - 0.88) * 0.2);
  add(new THREE.ConeGeometry(0.03, 0.2, 10), carrot, 0, 1.265, 0.27).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.18, 0.045, 10, 28), wool, 0, 1.1, 0).rotation.x = Math.PI / 2; add(new THREE.BoxGeometry(0.09, 0.3, 0.03), wool, 0.12, 0.95, 0.27).rotation.set(0.1, 0.3, 0.1);
  add(new THREE.CylinderGeometry(0.23, 0.23, 0.025, 28), coal, 0, 1.43, 0); add(new THREE.CylinderGeometry(0.145, 0.155, 0.22, 28), coal, 0, 1.54, 0);
  for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.012, 0.017, 0.55, 6), twig, s * 0.48, 1.05, 0); a.rotation.z = -s * 1.05; }

  let on = false;
  return {
    man, get on() { return on; },
    // Pas bij de eerste sneeuw worden de materialen aangepast; zonder sneeuw verandert er niets aan huis en tuin. Geeft true als er iets wijzigde.
    set(value) { man.visible = value; if (value === on) return false; on = value; if (on) layer(); amount.value = on ? 1 : 0; document.body.classList.toggle('snow', on); man.visible = on; return true; },
    refresh() { if (on) layer(); }, // de auto's komen later binnen
  };
}
