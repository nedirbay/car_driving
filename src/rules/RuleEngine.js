// Ýol hereketiniň düzgünlerini ulagyň hereketine görä yzygiderli barlaýar:
//  - belgileriň täsir zolaklary (tizlik, STOP, ýol ber, ozup geçmek, pyýada geçelgesi,
//    durmak/duralga gadagan);
//  - swetoforyň gyzyl çyrasy;
//  - çatrykdan geçişde: öwrülmek gadagançylygy, bir taraplaýyn ýola girmek, öwrüm çyrasy;
//  - garşy hereket zolagy, aýlawda ters ugur, gije faralar, ýoldan çykmak, çaknyşma.
import { CONFIG } from '../config.js';
import { dsegAt, onRoad, nodes, maneuverOf, angleDiff, roundaboutExitNo } from '../world/network.js';
import { zones } from '../world/regulation.js';
import { approachLight } from '../world/trafficLights.js';

const R = CONFIG.rules;

const zonesByDs = new Map();
for (const z of zones) {
  if (!zonesByDs.has(z.ds)) zonesByDs.set(z.ds, []);
  zonesByDs.get(z.ds).push(z);
}
const roundNode = nodes.find((n) => n.round);

/**
 * Zolak kadalary. Her biri:
 *   enter(st, ctx), update(st, ctx), exit(st, ctx, passed)
 */
export const ZONE_RULES = {
  speed_max: {
    update(st, { z, v, dt, report }) {
      st.over = v > z.value + R.speedTolerance ? (st.over || 0) + dt : 0;
      if (st.over > R.overSpeedDelay) {
        report('continuous', { type: 'speed_max', params: { limit: z.value, speed: Math.round(v) } });
      }
    },
  },

  speed_min: {
    update(st, { z, v, t, dt, report }) {
      if (t - st.enterTime < R.minSpeedGrace) return;
      st.under = v < z.value ? (st.under || 0) + dt : 0;
      if (st.under > R.underSpeedDelay) {
        report('continuous', { type: 'speed_min', params: { limit: z.value, speed: Math.round(v) } });
      }
    },
  },

  stop: {
    enter(st, { v }) { st.minV = v; },
    update(st, { v }) { st.minV = Math.min(st.minV, v); },
    exit(st, { report }, passed) {
      if (passed && st.minV > R.stopThreshold) {
        report('event', { type: 'stop', params: { speed: Math.round(st.minV) } });
      }
    },
  },

  yield: {
    enter(st, { v }) { st.minV = v; },
    update(st, { v }) { st.minV = Math.min(st.minV, v); },
    exit(st, { z, report }, passed) {
      if (passed && st.minV > z.value) {
        report('event', { type: 'yield', params: { limit: z.value, speed: Math.round(st.minV) } });
      }
    },
  },

  no_overtaking: {
    update(st, { lat, report }) {
      if (lat < -0.1) report('continuous', { type: 'no_overtaking', params: {} });
    },
  },

  crosswalk: {
    enter(st) { st.flagged = false; },
    update(st, { z, s, v, peds, report }) {
      if (st.flagged || !peds) return;
      const onStrip = Math.abs(s - (z.s0 + z.cwS)) < 3.2;
      if (onStrip && v > 1 && peds.crossingAt(z.crosswalkId)) {
        st.flagged = true;
        report('event', { type: 'crosswalk', params: {} });
      }
    },
  },

  no_stopping: {
    update(st, { v, dt, queued, report }) {
      st.still = v < 1 && !queued ? (st.still || 0) + dt : 0;
      if (st.still > R.noStoppingDelay && !st.flagged) {
        st.flagged = true;
        report('event', { type: 'no_stopping', params: { sec: Math.round(st.still) } });
      }
      if (v > 5) st.flagged = false;
    },
  },

  no_parking: {
    update(st, { v, dt, queued, report }) {
      st.still = v < 1 && !queued ? (st.still || 0) + dt : 0;
      if (st.still > R.noParkingDelay && !st.flagged) {
        st.flagged = true;
        report('event', { type: 'no_parking', params: { sec: Math.round(st.still) } });
      }
      if (v > 5) st.flagged = false;
    },
  },
};

export class RuleEngine {
  constructor({ tracker }) {
    this.tracker = tracker;
    this.reset();
  }

  reset() {
    this.zs = new Map();
    this.activeZones = [];
    this.current = null;
    this.lastDs = null;
    this.lastS = 0;
    this.signals = new Set();
    this.wrong = 0;
    this.roundPhi = null;
    this.roundRev = 0;
    this.roundSignal = false;
    this.light = null;
    this.tracker.reset();
  }

  state(z) {
    if (!this.zs.has(z.id)) this.zs.set(z.id, { inside: false });
    return this.zs.get(z.id);
  }

  /**
   * ctx: { peds, agents (beýleki ulaglar), night }
   */
  update(t, dt, car, ctx = {}) {
    const v = car.kmh;
    // Täze bölege diňe doly girlende geçilýär (öwrülişiň ortasynda kese ýol hasaplanmaz ýaly)
    const raw = dsegAt(car.x, car.z, car.heading);
    let loc = null;
    if (raw) {
      const al = Math.cos(angleDiff(car.heading, raw.ds.heading));
      if (raw.ds === this.lastDs) loc = raw;
      else if (al > 0.8 && raw.s > 3 && raw.s < raw.ds.length - 1 && Math.abs(raw.lat) < raw.ds.half + 0.5) loc = raw;
    }
    this.current = loc;
    const signal = car.hazard ? null : car.indicator !== 'off' ? car.indicator : null;
    const front = car.length / 2;

    // öňde duran ulag barmy (nobatda durmak — düzgün bozulma däl)
    let queued = false;
    if (ctx.agents) {
      const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
      for (const o of ctx.agents) {
        const dx = o.x - car.x, dz = o.z - car.z;
        const along = dx * fx + dz * fz;
        if (along > 0 && along < 14 && Math.abs(dx * fz - dz * fx) < 2) { queued = true; break; }
      }
    }

    // ---- Zolaklar ----
    const active = [];
    const insideNow = new Set();
    if (loc && !loc.ds.noEntry) {
      const { ds, s, lat } = loc;
      const minLat = ds.median ? 0 : -(ds.half + 1);
      for (const z of zonesByDs.get(ds) ?? []) {
        if (s >= z.s0 && s <= z.s1 && lat >= minLat && lat <= ds.half + 1.2) insideNow.add(z);
      }
    }
    for (const [id, st] of this.zs) {
      if (!st.inside) continue;
      const z = st.zone;
      if (insideNow.has(z)) continue;
      st.inside = false;
      const passed = st.lastS >= z.s1 - 3;
      const rule = ZONE_RULES[z.type];
      rule?.exit?.(st, this.ctxFor(z, st, loc, v, t, dt, ctx, queued), passed);
      void id;
    }
    for (const z of insideNow) {
      const st = this.state(z);
      const c = this.ctxFor(z, st, loc, v, t, dt, ctx, queued);
      const rule = ZONE_RULES[z.type];
      if (!st.inside) {
        for (const k of Object.keys(st)) delete st[k];
        st.inside = true;
        st.zone = z;
        st.enterTime = t;
        rule?.enter?.(st, c);
      }
      st.lastS = loc.s;
      rule?.update?.(st, c);
      active.push(z);
    }
    this.activeZones = active;

    // ---- Swetofor ----
    this.light = null;
    if (loc && loc.ds.approach.control === 'light') {
      const ds = loc.ds;
      const L = approachLight(ds, t);
      const stopS = ds.approach.stopS;
      if (stopS - loc.s < 140) this.light = { ...L, dist: Math.max(0, stopS - loc.s - front) };
      if (this.lastDs === ds) {
        const f0 = this.lastS + front, f1 = loc.s + front;
        if (f0 < stopS && f1 >= stopS && (L.state === 'red' || L.state === 'redyellow')) {
          this.tracker.event(`red_light:${ds.id}`, { type: 'red_light', params: {} }, t);
        }
      }
    }

    // ---- Çatrykdan geçiş ----
    if (loc) {
      if (this.lastDs && loc.ds !== this.lastDs) this.transit(this.lastDs, loc.ds, t);
      if (loc.ds !== this.lastDs) this.signals = new Set();
      if (signal && loc.ds.length - loc.s < 60) this.signals.add(signal);
      this.lastDs = loc.ds;
      this.lastS = loc.s;
    } else if (signal && this.lastDs) {
      // çatrygyň içinde
      this.signals.add(signal);
    }

    // ---- Ters ugur / garşy zolak ----
    if (loc) {
      const { ds, lat } = loc;
      if (ds.noEntry) {
        this.tracker.continuous('no_entry', { type: 'no_entry', params: { street: ds.name } }, t);
        this.wrong = 0;
      } else if (ds.median && lat < -ds.median / 2 + 0.2) {
        this.wrong += dt;
        if (this.wrong > 0.8) this.tracker.continuous('wrong_lane', { type: 'wrong_lane', params: {} }, t);
      } else if (!ds.median && !ds.reverse.noEntry && lat < -0.5 && !active.some((z) => z.type === 'no_overtaking') && v > 3) {
        this.wrong += dt;
        if (this.wrong > R.wrongLaneDelay) this.tracker.continuous('wrong_lane', { type: 'wrong_lane', params: {} }, t);
      } else {
        this.wrong = 0;
      }
    }

    // ---- Aýlaw: ýokardan seredilende sagat diliniň tersine (ada sürüjiniň çepinde) ----
    if (roundNode) {
      const dx = car.x - roundNode.x, dz = car.z - roundNode.z;
      const r = Math.hypot(dx, dz);
      if (r < roundNode.R + 0.5 && r > roundNode.Rin - 0.5) {
        const phi = Math.atan2(dz, dx);
        if (this.roundPhi != null && dt > 0) {
          const w = angleDiff(phi, this.roundPhi) / dt;
          this.roundRev = w > 0.03 && Math.abs(car.speed) > 1 && car.speed > 0 ? this.roundRev + dt : 0;
          if (this.roundRev > 0.6) this.tracker.continuous('roundabout', { type: 'roundabout', params: {} }, t);
        }
        this.roundPhi = phi;
      } else {
        this.roundPhi = null;
        this.roundRev = 0;
      }
    }

    // ---- Gije faralar ----
    if (ctx.night && !car.headlights && t > R.headlightGrace && v > 3) {
      this.tracker.continuous('headlights', { type: 'headlights', params: {} }, t);
    }

    // ---- Ýoldan çykmak ----
    if (!onRoad(car.x, car.z, R.offroadMargin)) {
      this.tracker.continuous('offroad', { type: 'offroad', params: {} }, t);
    }

    this.tracker.endFrame(t);
  }

  ctxFor(z, st, loc, v, t, dt, ctx, queued) {
    const report = (kind, viol) => this.tracker[kind](`${viol.type}:${z.id}`, { ...viol, zoneId: z.id }, t);
    return { z, s: loc?.s ?? st.lastS ?? 0, lat: loc?.lat ?? 0, v, t, dt, peds: ctx.peds, queued, report };
  }

  /** Bir bölekden beýlekisine geçilende (çatrykdan geçiş) */
  transit(a, b, t) {
    if (a.toNode !== b.fromNode) return;
    const node = a.toNode;
    const m = maneuverOf(a, b);
    const key = `${a.id}>${b.id}`;
    if (b.noEntry) {
      this.tracker.event(`no_entry_turn:${key}`, { type: 'no_entry', params: { street: b.name } }, t);
      return;
    }
    const ap = a.approach;
    if (!node.round && (m === 'uturn' || ap.banned.has(m) || (ap.allowed && !ap.allowed.has(m)))) {
      this.tracker.event(`turn_ban:${key}`, { type: 'turn_ban', params: { dir: m, sign: ap.turnSign ?? '' } }, t);
    }
    if (node.round) {
      const exitNo = roundaboutExitNo(a, b);
      if (exitNo > 1 && !this.signals.has('right')) {
        this.tracker.event(`turn_signal:${key}`, { type: 'turn_signal', params: { dir: 'right' } }, t);
      }
      return;
    }
    if ((m === 'left' || m === 'right') && !this.signals.has(m)) {
      this.tracker.event(`turn_signal:${key}`, { type: 'turn_signal', params: { dir: m } }, t);
    }
  }

  reportCollision(t, what = 'object') {
    this.tracker.event('collision', { type: 'collision', params: { what } }, t);
  }
}
