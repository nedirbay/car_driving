// Bozulmalary "epizodlara" bölýär we cooldown ulanýar:
//  - dowamly bozulma (meselem, tizlik artykmaçlygy) bir epizod hökmünde bir gezek jerimelenýär;
//    dowam etse, duýduryş diňe `alertCooldown` aralyk bilen ýatladylýar;
//  - şol bir düzgün üçin täze jerime `penaltyCooldown` geçmänkä berilmeýär.
import { CONFIG } from '../config.js';

export class ViolationTracker {
  constructor(emit) {
    this.emit = emit; // (violation, { penalized, reminder }) => void
    this.reset();
  }

  reset() {
    this.states = new Map();
  }

  state(key) {
    if (!this.states.has(key)) {
      this.states.set(key, { active: false, lastSeen: -Infinity, lastAlert: -Infinity, lastPenalty: -Infinity });
    }
    return this.states.get(key);
  }

  /** Dowamly bozulma: her kadrda bozulma dowam edýän bolsa çagyrylýar. */
  continuous(key, v, t) {
    const { alertCooldown, penaltyCooldown } = CONFIG.rules;
    const s = this.state(key);
    s.lastSeen = t;
    if (!s.active) {
      s.active = true;
      const penalized = t - s.lastPenalty >= penaltyCooldown;
      const alert = penalized || t - s.lastAlert >= alertCooldown;
      if (penalized) s.lastPenalty = t;
      if (alert) {
        s.lastAlert = t;
        this.emit(v, { penalized, reminder: !penalized });
      }
    } else if (t - s.lastAlert >= alertCooldown) {
      s.lastAlert = t;
      this.emit(v, { penalized: false, reminder: true });
    }
  }

  /** Bir gezeklik waka (meselem, STOP-da durmazlyk). */
  event(key, v, t) {
    const { alertCooldown, penaltyCooldown } = CONFIG.rules;
    const s = this.state(key);
    const penalized = t - s.lastPenalty >= penaltyCooldown;
    if (penalized) s.lastPenalty = t;
    if (penalized || t - s.lastAlert >= alertCooldown) {
      s.lastAlert = t;
      this.emit(v, { penalized, reminder: !penalized });
    }
  }

  /** Kadr ahyrynda: 1 sekuntdan köp gaýtalanmadyk dowamly bozulmalar tamamlanýar. */
  endFrame(t) {
    for (const s of this.states.values()) {
      if (s.active && t - s.lastSeen > 1.0) s.active = false;
    }
  }
}
