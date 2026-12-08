// Şäher ulaglary (AI): hereket zolaklary we çatryk egrileri boýunça sürýärler, tizlik çäklerini,
// swetoforlary, STOP / "Ýol ber" belgilerini, aýlawda ýol bermegi, pyýadalary we öňdäki ulagy
// (IDM modeli) hasaba alýarlar. Oýunçydan uzaklaşan ulaglar onuň töweregine täzeden goýulýar.
import { dsegs, allowedExits, maneuverOf, angleDiff, pointOn } from '../world/network.js';
import { lanePiece, connection, samplePiece, openLanes, laneFor } from '../world/routes.js';
import { speedLimitAt, crosswalks, busStops } from '../world/regulation.js';
import { approachLight } from '../world/trafficLights.js';
import { CONFIG } from '../config.js';
import { Car } from './Car.js';
import { CAR_MODELS, SHARED } from './carModels.js';

const AI_COLORS = [0xf2f3f5, 0xf2f3f5, 0xf2f3f5, 0xf2f3f5, 0xe6dfcf, 0xb9bec4, 0xb9bec4, 0x3b3f45, 0x111215, 0x1d4a9a, 0x0f6a48, 0x9e1219];
const TURN_V = { left: 4.6, right: 4.2, straight: 11, uturn: 3 };
const ROUND_V = 6.5;
const IDM = { a: 1.8, b: 3.2, s0: 2.2, T: 1.15 };

const connCache = new Map();
function conn(dsIn, latIn, dsOut, latOut) {
  const k = `${dsIn.id}|${latIn}|${dsOut.id}|${latOut}`;
  if (!connCache.has(k)) connCache.set(k, connection(dsIn, latIn, dsOut, latOut));
  return connCache.get(k);
}

const cwByDs = new Map();
for (const cw of crosswalks) {
  for (const d of [cw.ds, cw.ds.reverse]) {
    if (d.noEntry) continue;
    if (!cwByDs.has(d)) cwByDs.set(d, []);
    cwByDs.get(d).push({ cw, s: d === cw.ds ? cw.s : d.length - cw.s });
  }
}
const busByDs = new Map(busStops.map((b) => [b.ds, b.s]));

class AI {
  constructor(car, kind) {
    this.car = car;
    this.kind = kind; // 'car' | 'taxi' | 'bus'
    this.plan = [];
    this.v = 0;
    this.factor = 0.82 + Math.random() * 0.2;
  }
}

export class Traffic {
  constructor(scene) {
    this.scene = scene;
    this.ai = [];
    this.count = 0;
    this.setDensity('medium');
    this.t = 0;
    this.night = false;
  }

  get cars() {
    return this.ai.filter((a) => a.active).map((a) => a.car);
  }

  setDensity(level) {
    const n = CONFIG.traffic.density[level] ?? CONFIG.traffic.density.medium;
    const buses = CONFIG.traffic.buses;
    while (this.ai.length < n + buses) {
      const bus = this.ai.filter((a) => a.kind === 'bus').length < buses;
      const taxi = !bus && Math.random() < 0.16;
      const model = bus ? 'bus' : taxi ? 'sedan' : CAR_MODELS[Math.floor(Math.random() * CAR_MODELS.length)].id;
      const color = taxi ? 0xf2f3f5 : AI_COLORS[Math.floor(Math.random() * AI_COLORS.length)];
      const car = new Car({ model, color, taxi });
      this.scene.add(car.group);
      this.ai.push(new AI(car, bus ? 'bus' : taxi ? 'taxi' : 'car'));
    }
    this.ai.forEach((a, i) => {
      a.enabled = a.kind === 'bus' || i - buses < n;
      if (!a.enabled) { a.active = false; a.car.group.visible = false; }
    });
  }

  setNight(on) {
    this.night = on;
    SHARED.aiHead.emissiveIntensity = on ? 2.2 : 0.6;
    for (const a of this.ai) a.car.headlights = on;
  }

  reset(player) {
    for (const a of this.ai) {
      a.active = false;
      a.car.group.visible = false;
    }
    this.focus = player;
    for (const a of this.ai) if (a.enabled) this.spawn(a, player, true);
  }

  // ---------------- Ýerleşdirmek ----------------
  spawn(a, player, initial = false) {
    const others = this.ai.filter((o) => o.active && o !== a);
    for (let tries = 0; tries < 40; tries++) {
      const ds = dsegs[Math.floor(Math.random() * dsegs.length)];
      if (ds.noEntry || ds.length < 40) continue;
      if (ds.rural && Math.random() < 0.6) continue;
      const open = openLanes(ds);
      if (!open.length) continue;
      const busS = busByDs.get(ds);
      const lane = a.kind === 'bus' ? open[open.length - 1] : open[Math.floor(Math.random() * open.length)];
      const s = 8 + Math.random() * (ds.length - 30);
      const p = pointOn(ds, s, ds.lanes[lane]);
      if (player) {
        const d = Math.hypot(p.x - player.x, p.z - player.z);
        if (d < (initial ? 35 : 120) || d > 380) continue;
        if (!initial) {
          const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
          if (((p.x - player.x) * fx + (p.z - player.z) * fz) / d > 0.2 && d < 260) continue;
        }
        // oýunçynyň zolagynda, gaty ýakyn öňünde goýmaly däl
      }
      if (others.some((o) => Math.hypot(o.car.x - p.x, o.car.z - p.z) < 16)) continue;
      a.plan = [];
      this.enterLane(a, ds, lane, s);
      a.v = Math.min(speedLimitAt(ds, s) / 3.6 * a.factor, 9);
      a.active = true;
      a.car.group.visible = true;
      a.busDone = busS != null && busS < s;
      this.place(a);
      return true;
    }
    a.active = false;
    a.car.group.visible = false;
    return false;
  }

  chooseExit(a, ds) {
    const exits = allowedExits(ds);
    const w = exits.map((o) => {
      const m = maneuverOf(ds, o);
      let k = m === 'straight' ? 2.2 : m === 'right' ? 1.2 : 1;
      if (o.rural) k *= a.kind === 'bus' ? 0 : 0.25;
      if (o.length < 30) k *= 0.3;
      return k + 1e-4;
    });
    const total = w.reduce((x, y) => x + y, 0);
    let r = Math.random() * total;
    for (let i = 0; i < exits.length; i++) {
      r -= w[i];
      if (r <= 0) return exits[i];
    }
    return exits[0];
  }

  enterLane(a, ds, lane, s) {
    a.ds = ds;
    a.lane = lane;
    a.piece = lanePiece(ds, lane);
    a.s = s;
    a.onConn = false;
    a.waited = 0;
    a.stopDone = false;
    a.busWait = 0;
    a.busDone = false;
    if (!a.plan.length) a.plan.push(this.chooseExit(a, ds));
    a.maneuver = maneuverOf(ds, a.plan[0]);
  }

  advance(a) {
    if (!a.onConn) {
      const over = a.s - a.piece.len;
      const exit = a.plan.shift();
      if (!a.plan.length) a.plan.push(this.chooseExit(a, exit));
      const m2 = maneuverOf(exit, a.plan[0]);
      let laneOut = laneFor(exit, m2, a.kind === 'bus' ? exit.lanes.length - 1 : null);
      if (a.kind === 'bus' && busByDs.has(exit)) laneOut = openLanes(exit).slice(-1)[0];
      a.next = { ds: exit, lane: laneOut };
      a.piece = conn(a.ds, a.piece.lat, exit, exit.lanes[laneOut]);
      a.onConn = true;
      a.s = over;
    } else {
      const over = a.s - a.piece.len;
      this.enterLane(a, a.next.ds, a.next.lane, over);
    }
  }

  place(a) {
    const o = samplePiece(a.piece, a.s, {});
    const c = a.car;
    c.x = o.x;
    c.z = o.z;
    c.heading = o.heading;
    c.speed = a.v;
  }

  // ---------------- Her kadr ----------------
  /** player — oýunçynyň ulagy (päsgelçilik hökmünde); focus — ulaglar şu nokadyň töwereginde saklanýar */
  update(dt, t, player, peds, focus = player) {
    this.t = t;
    const agents = this.ai.filter((a) => a.active).map((a) => a.car);
    if (player) agents.push(player);
    for (const a of this.ai) {
      if (!a.enabled) continue;
      if (!a.active) {
        if (focus && Math.random() < dt * 0.5) this.spawn(a, focus);
        continue;
      }
      const c = a.car;
      if (focus && Math.hypot(c.x - focus.x, c.z - focus.z) > 460) {
        this.spawn(a, focus);
        continue;
      }
      this.drive(a, dt, t, agents, peds);
      c.syncVisual(dt, t);
    }
  }

  drive(a, dt, t, agents, peds) {
    const c = a.car;
    const half = c.length / 2;
    let v0;
    let stopDist = Infinity; // durmaly nokada çenli aralyk (öň bamperden)
    if (!a.onConn) {
      const ds = a.ds;
      const lim = Math.min(speedLimitAt(ds, a.s), speedLimitAt(ds, Math.min(ds.length, a.s + 35)));
      v0 = (lim / 3.6) * a.factor * (a.kind === 'bus' ? 0.8 : 1);
      const toEnd = ds.length - a.s - half;
      // öwrümden öň haýallamak
      const vt = ds.toNode.round ? ROUND_V : TURN_V[a.maneuver] ?? 8;
      v0 = Math.min(v0, Math.sqrt(vt * vt + 2 * 1.6 * Math.max(0, toEnd)));
      const ap = ds.approach;
      const stopS = ap.stopS ?? ds.length - 1.5;
      const toStop = stopS - a.s - half;
      if (toStop > -1.5) {
        if (ap.control === 'light') {
          const L = approachLight(ds, t);
          const canStop = toStop > (a.v * a.v) / (2 * 4.5);
          if (L.state === 'red' || L.state === 'redyellow' || (L.state === 'yellow' && canStop)) stopDist = Math.min(stopDist, toStop);
        } else if (ap.control === 'stop' || ap.control === 'yield' || ap.control === 'round') {
          if (ap.control === 'stop' && !a.stopDone) {
            stopDist = Math.min(stopDist, toStop);
            if (toStop < 2.5 && a.v < 0.3) { a.waited += dt; if (a.waited > 1.0) a.stopDone = true; }
          } else if (toStop < 14 && this.conflict(a, ds, agents)) {
            a.waited += dt;
            if (a.waited < 9) stopDist = Math.min(stopDist, toStop);
          }
        }
      }
      // pyýada geçelgesi
      for (const e of cwByDs.get(ds) ?? []) {
        const d = e.s - 3.5 - a.s - half;
        if (d > -2 && d < 45 && peds?.crossingAt(e.cw.id)) stopDist = Math.min(stopDist, Math.max(0, d));
      }
      // awtobus duralgasy
      if (a.kind === 'bus' && busByDs.has(ds) && !a.busDone) {
        const d = busByDs.get(ds) - a.s - half;
        if (d < 40 && d > -1) {
          stopDist = Math.min(stopDist, Math.max(0, d));
          if (d < 1.2 && a.v < 0.2) {
            a.busWait += dt;
            if (a.busWait > 6) a.busDone = true;
          }
        }
      }
    } else {
      v0 = a.piece.node?.round ? ROUND_V : TURN_V[a.piece.maneuver] ?? 8;
    }

    // öňdäki ulag ýa-da pyýada
    const lead = this.leader(a, agents, peds);
    let acc = IDM.a * (1 - Math.pow(Math.max(0, a.v) / Math.max(0.5, v0), 4));
    const gapTerm = (gap, dv) => {
      const sStar = IDM.s0 + Math.max(0, a.v * IDM.T + (a.v * dv) / (2 * Math.sqrt(IDM.a * IDM.b)));
      return IDM.a * Math.pow(sStar / Math.max(0.1, gap), 2);
    };
    if (lead) acc -= gapTerm(lead.gap, a.v - lead.v);
    if (stopDist < Infinity) acc -= gapTerm(Math.max(0.1, stopDist + IDM.s0 - 0.6), a.v);
    acc = Math.max(-9, Math.min(IDM.a, acc));
    a.v = Math.max(0, a.v + acc * dt);
    if (a.v < 0.05 && acc < 0) a.v = 0;
    a.s += a.v * dt;
    let guard = 0;
    while (a.s > a.piece.len && guard++ < 3) this.advance(a);
    this.place(a);

    // çyralar
    c.braking = acc < -1.2 || a.v < 0.1;
    const m = a.onConn ? a.piece.maneuver : a.maneuver;
    const near = a.onConn || a.ds.length - a.s < 45;
    const round = a.onConn ? a.piece.node?.round : a.ds.toNode.round;
    c.indicator = near && !round && (m === 'left' || m === 'right') ? m : 'off';
  }

  /** Ýol bermeli ýagdaý: çatrykda ýa-da baş ýoldan golaýlaşýan ulag bar */
  conflict(a, ds, agents) {
    const n = ds.toNode;
    for (const o of agents) {
      if (o === a.car) continue;
      const dx = o.x - n.x, dz = o.z - n.z;
      if (n.round) {
        const r = Math.hypot(dx, dz);
        if (r > n.R + 2) continue;
        // girelgä ýakyn halkada (çep tarapdan gelýän)
        const entry = pointOn(ds, ds.length, 0);
        if (Math.hypot(o.x - entry.x, o.z - entry.z) < 19 && Math.abs(o.speed) > 0.5) return true;
        continue;
      }
      const inside = Math.abs(dx) < n.hx + 1.5 && Math.abs(dz) < n.hz + 1.5;
      if (inside && Math.abs(o.speed) > 0.3) return true;
      const d = Math.hypot(dx, dz);
      if (d < 40 && d > 3 && Math.abs(o.speed) > 2) {
        // çatryga tarap barýar we başga ugurdan
        const fx = Math.sin(o.heading), fz = Math.cos(o.heading);
        const toward = (-dx * fx - dz * fz) / d;
        const cross = Math.abs(angleDiff(o.heading, ds.heading));
        if (toward > 0.7 && cross > 0.5 && d / Math.abs(o.speed) < 4.5) return true;
      }
    }
    return false;
  }

  /** Öňdäki iň ýakyn päsgelçilik: {gap, v} */
  leader(a, agents, peds) {
    const c = a.car;
    const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
    const look = 55;
    let best = null;
    for (const o of agents) {
      if (o === c) continue;
      const dx = o.x - c.x, dz = o.z - c.z;
      if (Math.abs(dx) > look || Math.abs(dz) > look) continue;
      const along = dx * fx + dz * fz;
      if (along <= 0) continue;
      const lat = Math.abs(dx * fz - dz * fx);
      const dh = Math.abs(angleDiff(o.heading, c.heading));
      const tol = a.onConn ? 1.5 : 1.75;
      const same = dh < 1.2 && lat < tol + (o.width ?? 1.8) * 0.15;
      const blocking = along < 10 + c.length / 2 && lat < 1.6;
      if (!same && !blocking) continue;
      const gap = along - c.length / 2 - (o.length ?? 4.5) / 2;
      const ov = same ? Math.abs(o.speed) * Math.cos(dh) : 0;
      if (!best || gap < best.gap) best = { gap: Math.max(0.05, gap), v: ov };
    }
    if (peds) {
      for (const p of peds.obstacles(c.x, c.z, 26)) {
        if (p.ped.mode !== 'cross' || !p.ped.onRoad) continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        const along = dx * fx + dz * fz;
        const lat = Math.abs(dx * fz - dz * fx);
        if (along > 0 && lat < 2.2) {
          const gap = along - c.length / 2 - 1.5;
          if (!best || gap < best.gap) best = { gap: Math.max(0.05, gap), v: 0 };
        }
      }
    }
    return best;
  }
}
