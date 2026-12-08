// Ulag: ýönekeý "welosiped" modelli fizika, 3D model, öwrüm/tormoz/yza çyralary we faralar.
import { angleDiff } from '../world/network.js';
import { buildCarModel, randomPlate } from './carModels.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Car {
  /**
   * model: 'sedan' | 'suv' | 'crossover' | 'hatch' | 'coupe' | 'bus'
   * player: oýunçynyň ulagy (fizika, yza çyrasy, kabina görnüşi)
   */
  constructor({ model = 'sedan', color = 0xf2f3f5, player = false, plate = randomPlate(), taxi = false } = {}) {
    this.player = player;
    this.x = 0;
    this.z = 0;
    this.heading = 0;
    this.speed = 0;      // m/s, yza hereketde otrisatel
    this.steer = 0;      // radian, + = çepe
    this.throttle = false;
    this.braking = false;
    this.indicator = 'off'; // 'off' | 'left' | 'right'
    this.hazard = false;
    this.headlights = false;
    this.lampOn = false;
    this.wheelRot = 0;
    this.stopHold = 0;
    this.bounce = 0;
    this.baseY = 0;      // ýeriň beýikligi (meselem, garaždaky podium)
    this.plate = plate;
    this.setModel(model, color, taxi);
  }

  /** Modeli çalyşmak (ulag saýlananda) */
  setModel(model, color, taxi = false) {
    const parent = this.group?.parent;
    if (this.group && parent) parent.remove(this.group);
    const b = buildCarModel(model, { color, plate: this.plate, player: this.player, taxi });
    this.modelId = model;
    this.color = color;
    this.group = b.group;
    this.wheels = b.wheels;
    this.frontPivots = b.frontPivots;
    this.mats = b.mats;
    this.cabinParts = b.cabinParts;
    this.cockpit = b.cockpit;
    this.steeringWheel = b.steeringWheel;
    this.size = b.size;
    this.spec = b.model;
    this.length = b.size.length;
    this.width = b.size.width;
    const p = b.model.physics;
    this.wheelBase = b.size.wheelBase;
    this.maxSteer = p.steer;
    this.engineAccel = p.accel;
    this.brakeDecel = p.brake;
    this.maxSpeed = p.maxSpeed;
    this.reverseAccel = 2.6;
    this.maxReverse = 5.5;
    // çaknyşma tegelekleri
    const r = this.width / 2;
    const span = Math.max(0, this.length / 2 - r);
    const n = Math.max(2, Math.ceil((2 * span) / (r * 1.2)) + 1);
    this.circleOffsets = Array.from({ length: n }, (_, i) => -span + (2 * span * i) / (n - 1));
    this.circleR = r;
    if (parent) parent.add(this.group);
    this.syncVisual(0, 0);
  }

  get kmh() {
    return Math.abs(this.speed) * 3.6;
  }

  get gear() {
    if (this.speed < -0.05) return 'R';
    if (this.speed > 0.05) return 'D';
    return 'N';
  }

  get forward() {
    return { x: Math.sin(this.heading), z: Math.cos(this.heading) };
  }

  get right() {
    return { x: -Math.cos(this.heading), z: Math.sin(this.heading) };
  }

  /** Çaknyşma üçin ulagyň uzynlygy boýunça tegelekler */
  circles() {
    const f = this.forward;
    return this.circleOffsets.map((o) => ({ x: this.x + f.x * o, z: this.z + f.z * o, r: this.circleR }));
  }

  reset({ x, z, heading }) {
    Object.assign(this, { x, z, heading, speed: 0, steer: 0, indicator: 'off', hazard: false, stopHold: 0, bounce: 0 });
    this.syncVisual(0, 0);
  }

  /** Kabinadan görnüşde aýna kabinasy we üçek gizlenýär, içerki panel görünýär. */
  setCockpitView(on) {
    for (const m of this.cabinParts) m.visible = !on;
    if (this.cockpit) this.cockpit.visible = on;
  }

  setIndicator(mode) {
    this.indicator = this.indicator === mode ? 'off' : mode;
    this.signalHeading = this.heading;
    this.signalTurned = false;
  }

  /** Ýasama gedirden geçende silkinme */
  hitBump(strength) {
    this.bounce = Math.max(this.bounce, strength);
  }

  update(dt, c) {
    // --- Rul ---
    const steerInput = (c.left ? 1 : 0) - (c.right ? 1 : 0);
    const v = Math.abs(this.speed);
    const maxHere = this.maxSteer / (1 + v * 0.055);
    const rate = steerInput === 0 ? 3.2 : 2.2;
    this.steer += clamp(steerInput * maxHere - this.steer, -rate * dt, rate * dt);

    // --- Tizlenme / tormoz / yza ---
    let a = 0;
    this.braking = false;
    this.throttle = c.throttle;
    if (c.throttle) {
      if (this.speed < -0.3) { a += this.brakeDecel; this.braking = true; }
      else a += this.engineAccel * Math.max(0, 1 - this.speed / this.maxSpeed);
    }
    if (c.brake) {
      if (this.speed > 0.05) { a -= this.brakeDecel; this.braking = true; }
      else if (!c.throttle) {
        // Doly durandan soň gysga wagtdan yza sürmek başlaýar
        this.stopHold += dt;
        if (this.stopHold > 0.35) a -= this.reverseAccel;
        else this.braking = true;
      }
    } else {
      this.stopHold = 0;
    }
    if (c.handbrake) { a -= Math.sign(this.speed) * 11; this.braking = true; }
    a -= Math.sign(this.speed) * (0.18 + 0.0012 * this.speed * this.speed);

    const prev = this.speed;
    this.speed += a * dt;
    if ((prev > 0 && this.speed < 0) || (prev < 0 && this.speed > 0)) this.speed = 0;
    if (!c.throttle && !c.brake && Math.abs(this.speed) < 0.05) this.speed = 0;
    this.speed = clamp(this.speed, -this.maxReverse, this.maxSpeed);

    // --- Hereket ---
    this.heading += (this.speed / this.wheelBase) * Math.tan(this.steer) * dt;
    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z += Math.cos(this.heading) * this.speed * dt;

    // Öwrümden soň öwrüm çyrasy awtomatik öçýär
    if (this.indicator !== 'off') {
      if (Math.abs(angleDiff(this.heading, this.signalHeading)) > 1.0) this.signalTurned = true;
      if (this.signalTurned && Math.abs(this.steer) < 0.06) this.indicator = 'off';
    }
  }

  /** Model ýagdaýyny fizika bilen deňleşdirýär; öwrüm çyralaryny ýakyp-öçürýär. */
  syncVisual(dt, t) {
    this.bounce = Math.max(0, this.bounce - dt * 2.5);
    const bob = this.bounce > 0 ? Math.sin(this.bounce * 26) * this.bounce * 0.12 : 0;
    this.group.position.set(this.x, this.baseY + bob, this.z);
    this.group.rotation.y = this.heading;
    this.group.rotation.x = -bob * 0.4;
    this.wheelRot += (this.speed * dt) / (this.spec.wheelR ?? 0.35);
    for (const w of this.wheels) w.rotation.x = this.wheelRot;
    for (const p of this.frontPivots) p.rotation.y = this.steer;
    if (this.steeringWheel) this.steeringWheel.rotation.z = -this.steer * 5;

    const prevLamp = this.lampOn;
    const blinkActive = this.indicator !== 'off' || this.hazard;
    this.lampOn = blinkActive && Math.floor(t * 3) % 2 === 0;
    const leftOn = this.lampOn && (this.hazard || this.indicator === 'left');
    const rightOn = this.lampOn && (this.hazard || this.indicator === 'right');
    this.mats.indL.emissiveIntensity = leftOn ? 3.2 : 0.04;
    this.mats.indR.emissiveIntensity = rightOn ? 3.2 : 0.04;
    const tailBase = this.headlights ? 1.1 : 0.45;
    this.mats.tail.emissiveIntensity = this.braking ? 3 : tailBase;
    if (this.player) {
      this.mats.head.emissiveIntensity = this.headlights ? 2.4 : 0.6;
      if (this.mats.reverse) this.mats.reverse.emissiveIntensity = this.speed < -0.05 ? 2 : 0;
    }
    return prevLamp !== this.lampOn;
  }
}
