// WebAudio arkaly sintezlenen sesler: duýduryş signaly, öwrüm çyrasynyň çykyldysy, motor sesi.
const MASTER_VOLUME = 0.8;
const GEARS = [0, 18, 38, 60, 88, 120, 200];

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Brauzerler sesi diňe ulanyjy hereketinden soň açmaga rugsat berýär. */
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
      this.master.connect(this.ctx.destination);
      this.initEngine();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, this.ctx.currentTime, 0.02);
  }

  tone(freq, dur, { type = 'square', vol = 0.2, when = 0, slideTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Düzgün bozulanda berilýän duýduryş signaly */
  violation(severe = false) {
    this.tone(880, 0.13, { vol: 0.16 });
    this.tone(587, 0.2, { vol: 0.16, when: 0.15 });
    if (severe) this.tone(440, 0.3, { vol: 0.16, when: 0.38 });
  }

  /** Gaýtalanýan (ýatlatma) duýduryş — has ýumşak */
  reminder() {
    this.tone(740, 0.12, { type: 'triangle', vol: 0.14 });
  }

  tick(on) {
    this.tone(on ? 2000 : 1500, 0.025, { type: 'triangle', vol: 0.1 });
  }

  chime() {
    [660, 880, 1320].forEach((f, i) => this.tone(f, 0.2, { type: 'sine', vol: 0.2, when: i * 0.09 }));
  }

  result(passed) {
    const notes = passed ? [523, 659, 784, 1046] : [392, 330, 262];
    notes.forEach((f, i) => this.tone(f, 0.28, { type: 'sine', vol: 0.22, when: i * 0.16 }));
  }

  initEngine() {
    const ctx = this.ctx;
    this.engOsc = ctx.createOscillator();
    this.engOsc.type = 'sawtooth';
    this.engSub = ctx.createOscillator();
    this.engSub.type = 'square';
    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 420;
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.4;
    this.engOsc.connect(this.engFilter);
    this.engSub.connect(subGain).connect(this.engFilter);
    this.engFilter.connect(this.engGain).connect(this.master);
    this.engOsc.start();
    this.engSub.start();
  }

  /** Motor sesi tizlige we gaz basylyşyna görä üýtgeýär (ýönekeý tizlik gutusy bilen). */
  engine(active, kmh, throttle) {
    if (!this.ctx || !this.engOsc) return;
    let g = 0;
    while (g < GEARS.length - 2 && kmh > GEARS[g + 1]) g++;
    const frac = Math.min(1, (kmh - GEARS[g]) / (GEARS[g + 1] - GEARS[g]));
    const rpm = 0.25 + frac * 0.75;
    const f = 38 + rpm * 62 + (throttle ? 6 : 0);
    const now = this.ctx.currentTime;
    this.engOsc.frequency.setTargetAtTime(f, now, 0.05);
    this.engSub.frequency.setTargetAtTime(f / 2, now, 0.05);
    this.engFilter.frequency.setTargetAtTime(300 + rpm * 500 + (throttle ? 250 : 0), now, 0.08);
    this.engGain.gain.setTargetAtTime(active ? 0.05 + (throttle ? 0.03 : 0) : 0, now, 0.1);
  }
}
