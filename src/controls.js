// Camerabediening. Touch: 1 vinger schuiven, 2 vingers knijpen (zoom), draaien (kaart draait mee), samen omhoog/omlaag (kantelen).
// Muis: links slepen = schuiven, rechts slepen of slepen met ingedrukt wiel = draaien en kantelen, wiel = zoom.
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;

export class HouseControls {
  // overlay: lampen en kamerlabels boven het beeld; ook daar mag een gebaar beginnen.
  constructor(camera, el, overlay, onChange) {
    this.camera = camera; this.el = el; this.onChange = onChange;
    this.goal = { theta: 0.6, phi: 0.9, r: 18, x: 0, y: 1, z: 0 };
    this.now = { ...this.goal };
    this.limits = { rMin: 5, rMax: 52, phiMin: 0.12, phiMax: 1.5, xMin: -9 }; // xMin: buiten verder naar links, tot de laadpaal bij de speeltuin
    this.pointers = new Map();
    this.moved = 0;
    for (const node of [el, overlay]) {
      node.addEventListener('pointerdown', (e) => this.down(e));
      node.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.wheelHeld) this.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false }); // met ingedrukt wiel niet per ongeluk zoomen
      node.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // geen automatisch scrollen van de browser
      node.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    addEventListener('pointermove', (e) => this.move(e));
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => this.up(e));
    // Slepen over een lamp is geen tik op die lamp.
    overlay.addEventListener('click', (e) => { if (this.moved > 10 && e.detail) e.stopPropagation(); }, true);
    // Safari op iOS heeft eigen knijpgebaren voor de hele pagina: uitzetten.
    for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => e.preventDefault());
  }

  fly(view, instant) {
    // Draai via de kortste weg.
    if (view.theta !== undefined) {
      const turn = Math.PI * 2;
      view = { ...view, theta: view.theta + Math.round((this.goal.theta - view.theta) / turn) * turn };
    }
    Object.assign(this.goal, view);
    if (instant) Object.assign(this.now, this.goal);
    this.onChange();
  }

  zoom(f) { this.goal.r = clamp(this.goal.r * f, this.limits.rMin, this.limits.rMax); this.onChange(); }
  tilt(a) { this.goal.phi = clamp(this.goal.phi + a, this.limits.phiMin, this.limits.phiMax); this.onChange(); }
  // Positief = het beeld draait met de klok mee.
  rotate(a) { this.goal.theta += a; this.onChange(); }
  pan(dx, dy) {
    const g = this.goal, s = 2 * g.r * Math.tan(this.camera.fov * Math.PI / 360) / this.el.clientHeight;
    const sin = Math.sin(g.theta), cos = Math.cos(g.theta), fy = dy * s / Math.max(0.35, Math.cos(g.phi));
    g.x = clamp(g.x - dx * s * cos - fy * sin, this.limits.xMin, 9);
    g.z = clamp(g.z + dx * s * sin - fy * cos, -22, 12); // tot voorbij de sloot
    this.onChange();
  }

  down(e) {
    this.wheelHeld = e.pointerType === 'mouse' && (e.buttons & 4) > 0;
    if (e.target === this.el) this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) this.moved = 0;
    if (this.pointers.size === 2) this.startGesture();
  }

  measure() {
    const [a, b] = [...this.pointers.values()];
    return { dist: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x), mid: (a.y + b.y) / 2 };
  }

  // Beginpunt vastleggen zodra de tweede vinger het scherm raakt.
  startGesture() {
    this.start = { ...this.measure(), theta: this.goal.theta, phi: this.goal.phi, r: this.goal.r };
    this.start.last = this.start.angle; this.start.turned = 0;
    this.moved = 99;
  }

  move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    this.moved += Math.abs(dx) + Math.abs(dy);
    if (this.pointers.size === 1) {
      if (e.pointerType === 'mouse' && e.buttons & 6) { this.rotate(-dx * 0.006); this.tilt(-dy * 0.005); }
      else this.pan(dx, dy);
      return;
    }
    if (this.pointers.size !== 2) return;
    const m = this.measure(), s = this.start;
    let step = m.angle - s.last;
    if (step > Math.PI) step -= Math.PI * 2; else if (step < -Math.PI) step += Math.PI * 2;
    s.last = m.angle; s.turned += step;
    // Kleine dode zone per gebaar, zodat kantelen niet ook draait of zoomt.
    const dead = (v, z) => Math.sign(v) * Math.max(0, Math.abs(v) - z);
    const g = this.goal, l = this.limits;
    g.theta = s.theta + dead(s.turned, 0.07);
    g.r = clamp(s.r * Math.exp(-dead(Math.log(m.dist / s.dist), 0.05)), l.rMin, l.rMax);
    g.phi = clamp(s.phi - dead(m.mid - s.mid, 10) * 0.005, l.phiMin, l.phiMax);
    this.onChange();
  }

  up(e) {
    this.wheelHeld = false;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 2) this.startGesture();
  }

  // Geeft true zolang de camera nog beweegt.
  update(dt) {
    const k = 1 - Math.exp(-dt * 9);
    let busy = false;
    for (const key of Object.keys(this.goal)) {
      const diff = this.goal[key] - this.now[key];
      if (Math.abs(diff) > 0.0005) { this.now[key] += diff * k; busy = true; } else this.now[key] = this.goal[key];
    }
    const { theta, phi, r, x, y, z } = this.now;
    this.camera.position.set(x + r * Math.sin(phi) * Math.sin(theta), y + r * Math.cos(phi), z + r * Math.sin(phi) * Math.cos(theta));
    this.camera.lookAt(x, y, z);
    this.camera.updateMatrixWorld();
    return busy;
  }
}
