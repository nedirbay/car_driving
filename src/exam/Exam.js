// Synag sessiýasy: bal, jerimeler, ugur boýunça ösüş (ugurdan çykylanda täze ugur
// düzülýär), wagt çägi we netije.
import { CONFIG } from '../config.js';
import { rerouteFrom } from '../world/routes.js';

export class Exam {
  /** mode: 'exam' | 'free' */
  constructor(mode, route, opts = {}) {
    this.mode = mode;
    this.route = route;
    this.opts = opts;
    this.score = CONFIG.exam.initialScore;
    this.log = [];
    this.elapsed = 0;
    this.distance = 0;
    this.state = 'running';
    this.result = null;
    this.leg = 0;
    this.stepsDone = 0;
    this.reroutes = 0;
    this.doneBefore = 0; // öňki ugurlarda geçilen aralyk
    this.along = 0;      // häzirki ugurda geçilen aralyk
    this.totalPlanned = route?.length ?? 0;
    this.timeLimit = route ? Math.round(route.length / CONFIG.exam.avgSpeed + CONFIG.exam.extraTime) : 0;
  }

  get isExam() {
    return this.mode === 'exam';
  }

  get timeLeft() {
    return Math.max(0, this.timeLimit - this.elapsed);
  }

  /** Indiki manýowr (häzirki bölegiň ahyrynda) */
  get nextStep() {
    return this.isExam ? this.route.steps[this.leg] ?? null : null;
  }

  get remaining() {
    return Math.max(0, this.route.length - this.along);
  }

  get progress() {
    const total = this.doneBefore + this.route.length;
    return total ? Math.min(1, (this.doneBefore + this.along) / total) : 0;
  }

  /** Häzirki bölegiň ahyryna çenli aralyk */
  distToStep(loc) {
    const ds = this.route.legs[this.leg];
    if (!loc || loc.ds !== ds) return null;
    return Math.max(0, ds.length - loc.s);
  }

  alongOf(leg, s) {
    const r = this.route;
    let d = leg === 0 ? s - r.startS : r.legs[0].length - r.startS;
    for (let i = 1; i < leg; i++) d += 20 + r.legs[i].length;
    if (leg > 0) d += 20 + s;
    return Math.max(0, d);
  }

  /** Her kadrda. Gaýtarýar: 'step' | 'reroute' | 'finished' | null */
  tick(dt, car, loc) {
    if (this.state !== 'running') return null;
    this.elapsed += dt;
    this.distance += Math.abs(car.speed) * dt;
    if (!this.isExam) return null;

    let ev = null;
    const legs = this.route.legs;
    if (loc && !loc.ds.noEntry) {
      if (loc.ds === legs[this.leg]) {
        this.along = Math.max(this.along, this.alongOf(this.leg, loc.s));
        this.offTimer = 0;
      } else if (loc.ds === legs[this.leg + 1]) {
        this.leg++;
        this.stepsDone++;
        this.along = this.alongOf(this.leg, loc.s);
        this.offTimer = 0;
        ev = 'step';
      } else {
        // ugurdan çykyldy — biraz garaşyp, galan aralyga deň täze ugur
        this.offTimer = (this.offTimer || 0) + dt;
        if (this.offTimer > 1.2 && loc.s > 5) {
          const remain = Math.max(300, this.route.length - this.along);
          const steps = Math.max(1, this.route.steps.length - this.leg);
          this.doneBefore += this.along;
          this.route = rerouteFrom(loc.ds, loc.s, remain, steps);
          this.leg = 0;
          this.along = 0;
          this.offTimer = 0;
          this.reroutes++;
          ev = 'reroute';
        }
      }
      const L2 = this.route.legs;
      if (this.leg === L2.length - 1 && loc.ds === L2[this.leg] && loc.s >= this.route.finishS - 2) {
        this.finish('completed');
        return 'finished';
      }
    }
    if (this.elapsed >= this.timeLimit) {
      this.finish('timeout');
      return 'finished';
    }
    return ev;
  }

  /** Jerime ballaryny aýyrýar we ýazga goşýar. Aýrylan bal mukdaryny gaýtarýar. */
  penalize(v) {
    const points = this.isExam ? CONFIG.penalties[v.type] ?? 0 : 0;
    this.log.push({ time: this.elapsed, type: v.type, params: v.params, penalty: points });
    if (!this.isExam || this.state !== 'running') return points;
    this.score = Math.max(0, this.score - points);
    if (this.score <= 0) this.finish('score_zero');
    return points;
  }

  finish(reason) {
    if (this.state !== 'running') return this.result;
    this.state = 'finished';
    const completed = reason === 'completed';
    this.result = {
      id: `${Date.now()}`,
      date: new Date().toISOString(),
      mode: this.mode,
      reason,
      score: this.score,
      passScore: CONFIG.exam.passScore,
      passed: completed && this.score >= CONFIG.exam.passScore,
      duration: this.elapsed,
      distance: this.distance,
      checkpoints: { done: this.stepsDone, total: this.stepsDone + Math.max(0, (this.route?.steps.length ?? 0) - this.leg) },
      progress: completed ? 1 : this.progress,
      reroutes: this.reroutes,
      car: this.opts.car ?? null,
      time: this.opts.time ?? 'day',
      violations: this.log.slice(),
    };
    return this.result;
  }
}
