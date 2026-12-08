// Kamera ulgamy: yzdan, kabinadan, ýokardan (barlag zolaklaryny görmek üçin) we gapdaldan.
import * as THREE from 'three';

export const CAMERA_MODES = ['chase', 'cockpit', 'top', 'side'];

const UP = new THREE.Vector3(0, 1, 0);

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 0;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.snap = true;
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

  update(dt, car) {
    const f = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
    const r = new THREE.Vector3(-Math.cos(car.heading), 0, Math.sin(car.heading));
    const p = new THREE.Vector3(car.x, 0, car.z);
    const desired = new THREE.Vector3();
    const look = new THREE.Vector3();
    let k = 5;
    let fov = 60;

    switch (this.modeName) {
      case 'cockpit':
        desired.copy(p).addScaledVector(UP, 1.35).addScaledVector(r, -0.36).addScaledVector(f, 0.05);
        look.copy(desired).addScaledVector(f, 20).addScaledVector(UP, -0.7);
        k = Infinity;
        fov = 72;
        break;
      case 'top':
        desired.copy(p).addScaledVector(f, -14).addScaledVector(UP, 62);
        look.copy(p).addScaledVector(f, 14);
        k = 3;
        fov = 55;
        break;
      case 'side':
        // Ýoluň ortasy tarapdan (çep) — pyýada ýodasyndaky agaçlar ýapmaz ýaly
        desired.copy(p).addScaledVector(r, -9).addScaledVector(UP, 3).addScaledVector(f, 3);
        look.copy(p).addScaledVector(UP, 0.8);
        k = 4;
        break;
      default: // chase
        desired.copy(p).addScaledVector(f, -8.5).addScaledVector(UP, 3.6);
        look.copy(p).addScaledVector(f, 6).addScaledVector(UP, 1.1);
        k = 4.5;
    }

    if (this.snap || k === Infinity) {
      this.pos.copy(desired);
      this.look.copy(look);
      this.snap = false;
    } else {
      const a = 1 - Math.exp(-k * dt);
      this.pos.lerp(desired, a);
      this.look.lerp(look, Math.min(1, a * 1.6));
    }
    this.applyFov(fov);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
  }

  /** Menýu wagtynda şäheriň üstünden aýlanýan kamera */
  updateMenu(t) {
    const a = t * 0.05;
    this.camera.position.set(Math.sin(a) * 260, 110, Math.cos(a) * 260);
    this.camera.lookAt(0, 0, 0);
    this.applyFov(55);
    this.snap = true;
  }

  applyFov(fov) {
    if (this.camera.fov !== fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
