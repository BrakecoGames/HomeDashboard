// Zombie van een gedownload model (OSCAR CREATIVO op Sketchfab, CC-BY-4.0), verkleind met tools/zombie.mjs. Wordt pas geladen als hij nodig is.
// Komt links uit de stoep omhoog, sjokt langs het huis, blijft staan, kijkt je aan, en loopt door tot hij weer wegzakt.
import * as THREE from 'three';
import zombieUrl from './models/zombie.glb?url';

const { smoothstep: smooth } = THREE.MathUtils;
const LOOP = 121 / 30, STRIDE = 2.276, SCALE = 0.66, FROM = 8.4, PATH = 5.6, FLOOR = -0.12; // één keer links en rechts stappen: duur, en afstand in maten van het model
const HALT = 3 * LOOP + 2.65, END = 9 * LOOP, RAMP = 1.4; // staat stil op een moment dat beide voeten op de grond staan
const T1 = 5, T2 = T1 + HALT + RAMP, T3 = T2 + 9, T4 = T3 + END - HALT + RAMP, ROUND = T4 + 14;
const go = (u, all) => (u <= 0 ? 0 : u >= all + RAMP ? all : u < RAMP ? u * u / 2 / RAMP : u > all ? all - (all + RAMP - u) ** 2 / 2 / RAMP : u - RAMP / 2); // rustig op gang komen en stoppen
const TURN = [['Spine', 0.16], ['Spine1', 0.2], ['Spine2', 0.22], ['Neck', 0.38], ['Head', 0.42]];

export function makeZombie(redraw) {
  const g = new THREE.Group(); g.name = 'zombie'; g.visible = false; g.rotation.y = -Math.PI / 2;
  let time = 16, made = null, busy = null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), soft = c.createRadialGradient(32, 32, 2, 32, 32, 32); soft.addColorStop(0, 'rgba(0,0,0,.6)'); soft.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = soft; c.fillRect(0, 0, 64, 64);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; g.add(shade);

  async function read() {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { scene, animations } = await new GLTFLoader().loadAsync(zombieUrl);
    scene.scale.setScalar(SCALE); scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; const m = o.material; m.normalScale.setScalar(1.2); m.emissiveMap = m.map; m.emissive.set('#cfe0d0'); m.emissiveIntensity = 0.16; } }); g.add(scene);
    const mixer = new THREE.AnimationMixer(scene); mixer.clipAction(animations[0]).play();
    const bones = [...TURN.map(([n, k]) => ({ b: scene.getObjectByName(n), k }))].map((o) => ({ ...o, pure: o.b.quaternion.clone() }));
    made = { scene, mixer, bones, hips: scene.getObjectByName('Hips'), head: scene.getObjectByName('Head') }; step(0); redraw?.();
  }
  const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), r = new THREE.Quaternion(), p = new THREE.Quaternion(), v = new THREE.Vector3();
  function step(dt) {
    time = (time + dt) % ROUND; const s = time, walked = go(s - T1, HALT) + go(s - T3, END - HALT), round = Math.min(8, Math.floor(walked / LOOP));
    const deep = s < T1 ? 1 - smooth(s, 0.5, T1 - 0.3) : smooth(s, T4, T4 + 4); g.visible = !!made && deep < 0.999; g.position.set(FROM - round * STRIDE * SCALE, FLOOR, PATH); if (!made) return;
    made.scene.position.y = -deep * 2.05; for (const o of made.bones) o.b.quaternion.copy(o.pure);
    made.mixer.setTime(Math.min(walked - round * LOOP, LOOP - 1e-4)); for (const o of made.bones) o.pure.copy(o.b.quaternion);
    // Romp, nek en hoofd draaien samen naar de straat; verder wiegt hij altijd een beetje, zodat hij nooit bevroren lijkt.
    const look = smooth(s, T2 - 0.4, T2 + 2.4) * (1 - smooth(s, T3 - 1.6, T3 + 0.8)), still = Math.max(look, deep); g.updateWorldMatrix(true, true);
    for (const { b, k } of made.bones) {
      b.parent.updateWorldMatrix(false, false); b.parent.getWorldQuaternion(p); q.setFromAxisAngle(UP, k * look * 0.95).multiply(r.setFromAxisAngle(SIDE, Math.sin(s * 1.25 + k * 4) * k * 0.13 * still)); if (b.name === 'Head') q.multiply(r.setFromAxisAngle(v.set(0, 0, 1), -0.24 * look));
      b.quaternion.premultiply(r.copy(p).invert().multiply(q).multiply(p)); b.updateWorldMatrix(false, false);
    }
    made.hips.getWorldPosition(v); g.worldToLocal(v); shade.position.set(v.x, 0.015, v.z); shade.material.opacity = 1 - deep;
  }
  return {
    g, step, load: () => (busy ??= read().catch((e) => console.warn('zombie laden lukt niet', e))), at: (s) => { time = s; step(0); }, times: { T1, T2, T3, T4, ROUND },
    pose() { if (!made) return { loaded: false, shown: false }; g.updateWorldMatrix(true, true); const h = made.hips.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3(0, 0, 1).applyQuaternion(made.head.getWorldQuaternion(new THREE.Quaternion())), o = g.parent.worldToLocal(h.clone()); return { loaded: true, time, shown: g.visible, x: o.x, y: o.y, z: o.z, face: [d.x, d.z] }; },
  };
}
