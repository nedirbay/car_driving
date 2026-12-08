// Kamera ulgamy: yzdan, kabinadan, ýokardan we gapdaldan; garažda ulagyň töwereginde
// aýlanýan görnüş we menýu wagtynda şäheriň üstünden uçuş. Aralyklar ulagyň ölçegine görä.
import * as THREE from 'three';

export const CAMERA_MODES = ['chase', 'cockpit', 'top', 'side'];

const UP = new THREE.Vector3(0, 1, 0);
const _f = new THREE.Vector3(), _l = new THREE.Vector3(), _p = new THREE.Vector3();
const _d = new THREE.Vector3(), _look = new THREE.Vector3();

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 0;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.snap = true;
    this.offset = 0;
  }

  get modeName() {
    return CAMERA_MODES[this.mode];
  }

  setMode(name) {
    const i = CAMERA_MODES.indexOf(name);
    this.mode = i < 0 ? 0 : i;
    this.snap = true;
  }

  next() {
    this.mode = (this.mode + 1) % CAMERA_MODES.length;
    this.snap = true;
    return this.modeName;
  }

  /** Ekranyň çep bölegi menýu bilen ýapylanda sahnany saga süýşürmek (0 — süýşürmezlik) */
  setShift(k) {
    if (this.offset === k) return;
    this.offset = k;
    this.applyOffset();
  }

  applyOffset() {
    const c = this.camera;
    const w = window.innerWidth, h = window.innerHeight;
    if (this.offset) c.setViewOffset(w, h, -w * this.offset, 0, w, h);
    else c.clearViewOffset();
  }

  update(dt, car) {
    const size = car.size;
    _f.set(Math.sin(car.heading), 0, Math.cos(car.heading));
    _l.set(Math.cos(car.heading), 0, -Math.sin(car.heading)); // ulagyň çep tarapy
    _p.set(car.x, car.baseY ?? 0, car.z);
    let k = 5, fov = 60, near = 0.4;

    switch (this.modeName) {
      case 'cockpit': {
        // sürüjiniň gözi: rul çep tarapda
        _d.copy(_p).addScaledVector(UP, size.eyeY).addScaledVector(_l, 0.37).addScaledVector(_f, size.eyeZ);
        _look.copy(_d).addScaledVector(_f, 20).addScaledVector(UP, -1.2);
        k = Infinity;
        fov = 70;
        near = 0.08;
        break;
      }
      case 'top':
        _d.copy(_p).addScaledVector(_f, -16).addScaledVector(UP, 64);
        _look.copy(_p).addScaledVector(_f, 14);
        k = 3;
        fov = 55;
        break;
      case 'side':
        _d.copy(_p).addScaledVector(_l, 4 + size.length * 1.2).addScaledVector(UP, 1.6 + size.height).addScaledVector(_f, size.length * 0.5);
        _look.copy(_p).addScaledVector(UP, size.height * 0.55);
        k = 4;
        break;
      default: { // chase
        const back = 3.4 + size.length, up = 1.1 + size.height * 1.35;
        _d.copy(_p).addScaledVector(_f, -back).addScaledVector(UP, up);
        _look.copy(_p).addScaledVector(_f, 5 + size.length * 0.3).addScaledVector(UP, size.height * 0.75);
        k = 4.5;
      }
    }

    if (this.snap || k === Infinity) {
      this.pos.copy(_d);
      this.look.copy(_look);
      this.snap = false;
    } else {
      const a = 1 - Math.exp(-k * dt);
      this.pos.lerp(_d, a);
      this.look.lerp(_look, Math.min(1, a * 1.6));
    }
    this.apply(fov, near);
  }

  /** Garaž: ulagyň töwereginde haýal aýlanýan görnüş */
  updateShowroom(t, car) {
    const size = car.size;
    const a = 2.2 + t * 0.16;
    const r = 4.2 + size.length * 1.12;
    _p.set(car.x, car.baseY ?? 0, car.z);
    this.pos.set(car.x + Math.sin(a) * r, _p.y + 1.7 + size.height * 0.5, car.z + Math.cos(a) * r);
    this.look.copy(_p).addScaledVector(UP, size.height * 0.42);
    this.snap = true;
    this.apply(40, 0.2);
  }

  /** Menýu wagtynda şäheriň üstünden aýlanýan kamera */
  updateMenu(t) {
    const a = t * 0.04;
    this.pos.set(Math.sin(a) * 300, 120 + Math.sin(t * 0.07) * 20, Math.cos(a) * 300 + 60);
    this.look.set(0, 10, 60);
    this.snap = true;
    this.apply(52, 1);
  }

  apply(fov, near) {
    const c = this.camera;
    if (c.fov !== fov || c.near !== near) {
      c.fov = fov;
      c.near = near;
      c.updateProjectionMatrix();
    }
    c.position.copy(this.pos);
    c.lookAt(this.look);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.applyOffset();
    this.camera.updateProjectionMatrix();
  }
}
