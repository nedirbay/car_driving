// Pyýadalar türkmen milli eşiklerinde: telpekli we donly ýaşuly erkekler, ak köýnekli we
// tahýaly ýigitler, uzyn kürte köýnekli we ýaglykly aýallar, ýaşyl köýnekli we tahýaly
// mekdep gyzlary. Pyýada ýodalarynda gezýärler we pyýada geçelgelerinden geçýärler.
import * as THREE from 'three';
import { blocks, pointOn } from './network.js';
import { crosswalks } from './regulation.js';
import { blockOutline, CURB_H } from './build/roads.js';
import { mergeColored, cylGeo, boxGeo } from './build/geo.js';
import { CONFIG } from '../config.js';

const SKIN = [0xd9a77f, 0xc89068, 0xe0b48e, 0xb98058];

// ---------------- Eşik görnüşleri ----------------
const sph = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z);
const cyl = (r0, r1, h, x, y, z, seg = 12) => cylGeo(r0, r1, h, seg, x, y, z);
const arm = (side, len, col, y0 = 1.36) => {
  const g = new THREE.CylinderGeometry(0.05, 0.06, len, 8);
  g.translate(0, -len / 2, 0);
  g.rotateZ(side * 0.12);
  g.translate(side * 0.27, y0, 0);
  return [g, col];
};
const hand = (side, skin, y) => [sph(0.045, side * 0.33, y, 0.0), skin];

function telpekMan(hat, robe, skin) {
  return mergeColored([
    [boxGeo(0.12, 0.14, 0.27, 0.1, 0, 0.03), 0x141414], [boxGeo(0.12, 0.14, 0.27, -0.1, 0, 0.03), 0x141414],
    [cyl(0.34, 0.24, 1.2, 0, 0.14, 0, 14), robe],
    [cyl(0.25, 0.255, 0.07, 0, 0.98, 0, 14), 0xf0ead8],
    [boxGeo(0.04, 0.95, 0.02, 0.0, 0.3, 0.27), 0xd3a23a],
    arm(1, 0.55, robe), arm(-1, 0.55, robe), hand(1, skin, 0.84), hand(-1, skin, 0.84),
    [cyl(0.06, 0.07, 0.1, 0, 1.34, 0), skin],
    [sph(0.11, 0, 1.52, 0.01, 1, 1.12, 1), skin],
    [sph(0.08, 0, 1.43, 0.07, 1, 0.9, 0.6), 0xd8d8d2],
    [cyl(0.2, 0.17, 0.26, 0, 1.58, 0, 14), hat],
    [sph(0.205, 0, 1.84, 0, 1, 0.55, 1), hat],
  ]);
}

function modernMan(shirt, skin, tahya) {
  return mergeColored([
    [cyl(0.15, 0.2, 0.62, 0, 0.88, 0), shirt],
    [cyl(0.155, 0.155, 0.05, 0, 0.9, 0), 0x1c1c1c],
    arm(1, 0.58, shirt), arm(-1, 0.58, shirt), hand(1, skin, 0.82), hand(-1, skin, 0.82),
    [cyl(0.055, 0.065, 0.1, 0, 1.46, 0), skin],
    [sph(0.11, 0, 1.62, 0.01, 1, 1.12, 1), skin],
    [sph(0.112, 0, 1.67, -0.01, 1, 0.75, 1), 0x1a1310],
    [cyl(0.105, 0.11, 0.07, 0, 1.7, 0, 12), tahya],
    [cyl(0.107, 0.107, 0.02, 0, 1.735, 0, 12), 0xf2f2f2],
  ]);
}

function legs(color, shoe) {
  // bir aýak: ýokary çatgy (0, 0.9, 0) — ýerli koordinatda aşak uzalýar
  return mergeColored([
    [new THREE.CylinderGeometry(0.075, 0.065, 0.86, 8).translate(0, -0.43, 0), color],
    [boxGeo(0.1, 0.07, 0.24, 0, -0.9, 0.04), shoe],
  ]);
}

function woman(dress, scarf, skin) {
  return mergeColored([
    [boxGeo(0.1, 0.06, 0.2, 0.08, 0, 0.06), 0x1a1a1a], [boxGeo(0.1, 0.06, 0.2, -0.08, 0, 0.06), 0x1a1a1a],
    [cyl(0.3, 0.17, 1.34, 0, 0.04, 0, 16), dress],
    [cyl(0.305, 0.3, 0.08, 0, 0.06, 0, 16), 0xd9a521],
    [boxGeo(0.14, 0.24, 0.03, 0, 1.1, 0.165), 0xd9a521],
    [boxGeo(0.18, 0.03, 0.03, 0, 1.34, 0.15), 0xd9a521],
    arm(1, 0.56, dress, 1.33), arm(-1, 0.56, dress, 1.33), hand(1, skin, 0.8), hand(-1, skin, 0.8),
    [cyl(0.05, 0.06, 0.1, 0, 1.36, 0), skin],
    [sph(0.105, 0, 1.53, 0.01, 1, 1.1, 1), skin],
    [sph(0.125, 0, 1.56, -0.02, 1, 1.05, 1.05), scarf],
    [boxGeo(0.2, 0.32, 0.04, 0, 1.18, -0.12), scarf],
  ]);
}

function schoolGirl(skin) {
  return mergeColored([
    [boxGeo(0.08, 0.05, 0.17, 0.07, 0, 0.05), 0x1a1a1a], [boxGeo(0.08, 0.05, 0.17, -0.07, 0, 0.05), 0x1a1a1a],
    [cyl(0.23, 0.13, 1.02, 0, 0.04, 0, 14), 0x15834a],
    [boxGeo(0.12, 0.18, 0.03, 0, 0.84, 0.13), 0xe7c04a],
    arm(1, 0.42, 0x15834a, 1.03), arm(-1, 0.42, 0x15834a, 1.03), hand(1, skin, 0.6), hand(-1, skin, 0.6),
    [cyl(0.045, 0.05, 0.08, 0, 1.05, 0), skin],
    [sph(0.095, 0, 1.2, 0.01, 1, 1.1, 1), skin],
    [sph(0.098, 0, 1.24, -0.01, 1, 0.8, 1), 0x1a1310],
    [cyl(0.088, 0.092, 0.06, 0, 1.27, 0), 0x1c3b25],
    [cyl(0.09, 0.09, 0.015, 0, 1.3, 0), 0xf4f4f4],
    [new THREE.CylinderGeometry(0.025, 0.02, 0.6, 6).translate(0.06, 0.9, -0.08), 0x1a1310],
    [new THREE.CylinderGeometry(0.025, 0.02, 0.6, 6).translate(-0.06, 0.9, -0.08), 0x1a1310],
  ]);
}

const KINDS = [
  { id: 'elder_w', geo: () => telpekMan(0xf1ede2, 0x7d1d2a, SKIN[1]), w: 0.12, speed: 1.05 },
  { id: 'elder_b', geo: () => telpekMan(0x1b1a19, 0x6a1a26, SKIN[3]), w: 0.1, speed: 1.05 },
  { id: 'man', geo: () => modernMan(0xf6f6f4, SKIN[0], 0x173a24), legs: () => legs(0x16181c, 0x0f0f0f), w: 0.18, speed: 1.35 },
  { id: 'man2', geo: () => modernMan(0xdfe8f2, SKIN[2], 0x101010), legs: () => legs(0x23262c, 0x111111), w: 0.08, speed: 1.35 },
  { id: 'woman_r', geo: () => woman(0xa3162c, 0xf1e6d0, SKIN[0]), w: 0.13, speed: 1.15 },
  { id: 'woman_g', geo: () => woman(0x16744a, 0xe9c46a, SKIN[2]), w: 0.11, speed: 1.15 },
  { id: 'woman_b', geo: () => woman(0x21428f, 0xffffff, SKIN[1]), w: 0.09, speed: 1.15 },
  { id: 'woman_p', geo: () => woman(0x642381, 0xd94f6b, SKIN[0]), w: 0.08, speed: 1.15 },
  { id: 'girl', geo: () => schoolGirl(SKIN[2]), w: 0.11, speed: 1.2, scale: 1 },
];

// ---------------- Hereket ----------------
function loopOf(b) {
  const pts = blockOutline(b, 2.6);
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], c = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(c[0] - a[0], c[1] - a[1]));
  }
  return { pts, cum, len: cum[cum.length - 1], cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2 };
}

function sampleLoop(L, s, out) {
  s = ((s % L.len) + L.len) % L.len;
  let lo = 0, hi = L.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (L.cum[mid] <= s) lo = mid; else hi = mid;
  }
  const a = L.pts[lo], b = L.pts[(lo + 1) % L.pts.length];
  const t = (s - L.cum[lo]) / (L.cum[lo + 1] - L.cum[lo] || 1);
  out.x = a[0] + (b[0] - a[0]) * t;
  out.z = a[1] + (b[1] - a[1]) * t;
  out.dx = b[0] - a[0];
  out.dz = b[1] - a[1];
  return out;
}

function pickKind(rand = Math.random) {
  const total = KINDS.reduce((a, k) => a + k.w, 0);
  let r = rand() * total;
  for (let i = 0; i < KINDS.length; i++) {
    r -= KINDS[i].w;
    if (r <= 0) return i;
  }
  return 0;
}

export class Pedestrians {
  constructor(scene) {
    this.loops = blocks.map(loopOf);
    const nW = CONFIG.pedestrians.walkers, nC = CONFIG.pedestrians.perCrosswalk;
    this.peds = [];
    for (let i = 0; i < nW; i++) this.peds.push({ mode: 'walk', kind: pickKind() });
    crosswalks.forEach((cw) => {
      for (let k = 0; k < nC; k++) this.peds.push({ mode: 'cross', kind: pickKind(), cw, side: k % 2 ? 1 : -1 });
    });
    // InstancedMesh her görnüş üçin
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    this.meshes = KINDS.map((k, idx) => {
      const n = this.peds.filter((p) => p.kind === idx).length;
      if (!n) return null;
      const body = new THREE.InstancedMesh(k.geo(), mat, n);
      body.castShadow = true;
      body.frustumCulled = false;
      scene.add(body);
      let legsL = null, legsR = null;
      if (k.legs) {
        const lg = k.legs();
        legsL = new THREE.InstancedMesh(lg, mat, n);
        legsR = new THREE.InstancedMesh(lg, mat, n);
        legsL.castShadow = legsR.castShadow = true;
        legsL.frustumCulled = legsR.frustumCulled = false;
        scene.add(legsL, legsR);
      }
      return { body, legsL, legsR, n };
    });
    const counters = KINDS.map(() => 0);
    for (const p of this.peds) {
      p.slot = counters[p.kind]++;
      p.speed = KINDS[p.kind].speed * (0.85 + Math.random() * 0.3);
    }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._e = new THREE.Euler();
    this.focus = { x: 0, z: 0 };
    this.reset();
  }

  reset() {
    const tmp = {};
    for (const p of this.peds) {
      p.phase = Math.random() * 10;
      p.hit = 0;
      if (p.mode === 'walk') {
        p.loop = this.loops[Math.floor(Math.random() * this.loops.length)];
        p.s = Math.random() * p.loop.len;
        p.dir = Math.random() < 0.5 ? 1 : -1;
        sampleLoop(p.loop, p.s, tmp);
        Object.assign(p, { x: tmp.x, z: tmp.z, heading: Math.atan2(tmp.dx * p.dir, tmp.dz * p.dir) });
      } else {
        p.state = 'wait';
        p.timer = 1 + Math.random() * 10;
        p.t = 0;
        this.placeCurb(p);
      }
    }
  }

  curbPoint(p, side) {
    const cw = p.cw;
    const off = (p.slot % 3) * 0.7 - 0.7;
    return pointOn(cw.ds, cw.s + off, side * (cw.half + 1.6));
  }

  placeCurb(p) {
    const c = this.curbPoint(p, p.side);
    p.x = c.x;
    p.z = c.z;
    const tgt = this.curbPoint(p, -p.side);
    p.heading = Math.atan2(tgt.x - c.x, tgt.z - c.z);
  }

  /** Pyýada geçelgesinde ýoluň üstünde pyýada barmy */
  crossingAt(cwId) {
    for (const p of this.peds) if (p.mode === 'cross' && p.cw.id === cwId && p.state === 'cross' && p.onRoad) return true;
    return false;
  }

  /** Ulaglar bilen çaknyşma üçin: ýakyndaky pyýadalar */
  obstacles(x = this.focus.x, z = this.focus.z, r = 40) {
    const out = [];
    for (const p of this.peds) {
      if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) out.push({ x: p.x, z: p.z, r: 0.35, ped: p });
    }
    return out;
  }

  /** Ýakyndaky ulag geçelgä golaýlaşýarmy (pyýada garaşmaly) */
  carComing(cw, cars) {
    for (const c of cars) {
      const v = Math.abs(c.speed);
      const dx = cw.center.x - c.x, dz = cw.center.z - c.z;
      const d = Math.hypot(dx, dz);
      if (d > 45) continue;
      const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
      const ahead = (dx * fx + dz * fz) / (d || 1);
      if (d < 7) return true;
      if (ahead > 0.5 && v > 1.5 && d / v < 3.2) return true;
    }
    return false;
  }

  update(dt, cars, t, focus) {
    if (focus) this.focus = focus;
    const tmp = {};
    for (const p of this.peds) {
      let moving = true;
      if (p.mode === 'walk') {
        // oýunçydan gaty daşdaky pyýadalar ýakyndaky kwartala geçirilýär
        if (focus && Math.hypot(p.x - focus.x, p.z - focus.z) > 420) {
          const near = this.loops.filter((L) => Math.hypot(L.cx - focus.x, L.cz - focus.z) < 330);
          if (near.length) {
            p.loop = near[Math.floor(Math.random() * near.length)];
            p.s = Math.random() * p.loop.len;
          }
        }
        if (p.hit > 0) { p.hit -= dt; moving = false; } else p.s += p.dir * p.speed * dt;
        sampleLoop(p.loop, p.s, tmp);
        p.x = tmp.x;
        p.z = tmp.z;
        p.y = CURB_H;
        const h = Math.atan2(tmp.dx * p.dir, tmp.dz * p.dir);
        p.heading += Math.atan2(Math.sin(h - p.heading), Math.cos(h - p.heading)) * Math.min(1, dt * 6);
      } else {
        const cw = p.cw;
        if (p.state === 'wait') {
          moving = false;
          p.timer -= dt;
          if (p.timer <= 0 && !this.carComing(cw, cars)) {
            p.state = 'cross';
            p.t = 0;
          }
        } else if (p.state === 'cross') {
          const a = this.curbPoint(p, p.side), b = this.curbPoint(p, -p.side);
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          if (p.hit > 0) { p.hit -= dt; moving = false; } else p.t += (p.speed * dt) / len;
          const k = Math.min(1, p.t);
          p.x = a.x + (b.x - a.x) * k;
          p.z = a.z + (b.z - a.z) * k;
          p.heading = Math.atan2(b.x - a.x, b.z - a.z);
          const lat = Math.abs((k - 0.5) * 2 * (cw.half + 1.6));
          p.onRoad = lat < cw.half + 0.4;
          if (k >= 1) {
            p.side = -p.side;
            p.state = 'wait';
            p.onRoad = false;
            p.timer = 4 + Math.random() * 14;
          }
        }
        const lat = p.state === 'cross' ? Math.abs((Math.min(1, p.t) - 0.5) * 2 * (cw.half + 1.6)) : cw.half + 1.6;
        p.y = lat > cw.half + 0.2 ? CURB_H : 0;
        if (cw.median && lat < cw.median / 2) p.y = 0;
      }
      if (moving) p.phase += dt * p.speed * 5.2;
      this.write(p, moving);
    }
    for (const m of this.meshes) {
      if (!m) continue;
      m.body.instanceMatrix.needsUpdate = true;
      if (m.legsL) { m.legsL.instanceMatrix.needsUpdate = true; m.legsR.instanceMatrix.needsUpdate = true; }
    }
    void t;
  }

  write(p, moving) {
    const m = this.meshes[p.kind];
    const bob = moving ? Math.abs(Math.sin(p.phase)) * 0.035 : 0;
    const sway = moving ? Math.sin(p.phase) * 0.04 : 0;
    this._e.set(0, p.heading, sway);
    this._q.setFromEuler(this._e);
    this._p.set(p.x, p.y + bob, p.z);
    this._m.compose(this._p, this._q, this._s);
    m.body.setMatrixAt(p.slot, this._m);
    if (m.legsL) {
      const sw = moving ? Math.sin(p.phase) * 0.45 : 0;
      for (const [mesh, side, s] of [[m.legsL, 1, sw], [m.legsR, -1, -sw]]) {
        this._e.set(s, p.heading, 0, 'YXZ');
        this._q.setFromEuler(this._e);
        const c = Math.cos(p.heading), sn = Math.sin(p.heading);
        this._p.set(p.x + side * 0.1 * c, p.y + 0.92 + bob, p.z - side * 0.1 * sn);
        this._m.compose(this._p, this._q, this._s);
        mesh.setMatrixAt(p.slot, this._m);
      }
      this._e.order = 'XYZ';
    }
  }

  /** Ulag pyýada degende: pyýada biraz duryp galýar */
  bump(ped) {
    ped.hit = 2.5;
  }
}
