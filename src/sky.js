// Lucht, zonnestand en neerslag.
import * as THREE from 'three';
import { rnd } from './textures.js';

// Benadering voor midden-Nederland. FRONT = kompasrichting van de voorgevel (180 = zuid); nog aan te passen.
const LAT = 52.1 * Math.PI / 180, LON = 5.2, FRONT = 180;

export function sunAt(hour, date = new Date()) {
  const day = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5;
  const dec = -23.44 * Math.PI / 180 * Math.cos((2 * Math.PI / 365) * (day + 10));
  const utc = hour + date.getTimezoneOffset() / 60;
  const ha = (utc + LON / 15 - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(ha));
  const az = Math.PI + Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(LAT) - Math.tan(dec) * Math.cos(LAT));
  const a = az - FRONT * Math.PI / 180;
  return { elevation: el, dir: new THREE.Vector3(-Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)) };
}

export function makeSky() {
  const u = { day: { value: 1 }, dusk: { value: 0 }, cloud: { value: 0.5 }, sun: { value: new THREE.Vector3(0, 1, 0) }, mist: { value: 0 }, haze: { value: new THREE.Color() } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(85, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform float day, dusk, cloud, mist; uniform vec3 sun, haze;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){
        vec3 d = normalize(v); float y = max(d.y, 0.);
        vec3 c = mix(mix(vec3(.035,.05,.085), vec3(.006,.011,.028), pow(y,.5)), mix(vec3(.62,.74,.84), vec3(.16,.34,.62), pow(y,.55)), day);
        float s = max(dot(d, normalize(sun)), 0.);
        c += dusk * (vec3(.75,.3,.1) * pow(1.-y, 5.) * (.35+.65*s) + vec3(.5,.22,.08) * pow(s, 8.));
        vec2 p = d.xz / (y + .22);
        c += (1.-day) * (1.-cloud*.8) * step(.9965, h(floor(d.xz/(d.y+.6)*170.))) * smoothstep(.05,.4,y) * .7;
        float k = smoothstep(.72-cloud*.5, .98-cloud*.35, fbm(p*1.4)+.12) * smoothstep(0.,.12,y+.02);
        vec3 cc = mix(vec3(.03,.036,.05), vec3(.8,.83,.86) * (1.-cloud*.35), day) + dusk * vec3(.45,.2,.12) * (1.-cloud*.6);
        c = mix(c, cc, k * .9);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, mist * (1. - .45 * smoothstep(.05, .7, y)));
      }`,
  }));
  mesh.renderOrder = -1;
  return { mesh, u };
}

export function makeRain() {
  const group = new THREE.Group(), time = { value: 0 }, N = 2600;
  const make = (snow) => {
    const pos = [], end = [];
    for (let i = 0; i < N; i++) {
      const x = (rnd() - 0.5) * 34, y = rnd() * 16, z = (rnd() - 0.5) * 34;
      pos.push(x, y, z); end.push(0);
      if (!snow) { pos.push(x, y, z); end.push(1); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time },
      vertexShader: snow
        ? 'uniform float time; void main(){ vec3 p=position; p.y=mod(p.y-time*1.3,16.); p.x+=sin(time+position.z*3.)*.3; vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(190./-m.z,3.,14.); }'
        : 'uniform float time; attribute float end; void main(){ vec3 p=position; p.y=mod(p.y-time*13.,16.)+end*.38; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: snow
        ? 'void main(){ float a=smoothstep(.5,.1,length(gl_PointCoord-.5)); gl_FragColor=vec4(.92,.95,1.,a*.85); }'
        : 'void main(){ gl_FragColor=vec4(.7,.8,.9,.28); }',
    });
    const o = snow ? new THREE.Points(geo, mat) : new THREE.LineSegments(geo, mat);
    o.frustumCulled = false; o.visible = false; group.add(o); return o;
  };
  return { group, time, rain: make(false), snow: make(true) };
}
