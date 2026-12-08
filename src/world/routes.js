// Ugurlar: (1) synag ugrunyň tötänleýin döredilmegi we ugurdan çykylanda täzeden düzülmegi;
// (2) ulaglaryň hereket zolaklarynyň we çatryklardaky egrileriň geometriýasy.
import { CONFIG } from '../config.js';
import {
  dsegs, pointOn, maneuverOf, allowedExits, outerLane, headingOf, roundaboutExitNo,
} from './network.js';
import { zones, crosswalks, roadworks, bumps } from './regulation.js';

// ---------------------------------------------------------------------------------
// Geometriýa: zolak bölekleri we birleşdiriji egriler
// ---------------------------------------------------------------------------------

/** Göni zolak bölegi */
export function lanePiece(ds, lane) {
  return { kind: 'lane', ds, lane, lat: ds.lanes[lane], len: ds.length };
}

function bezier(p0, p1, p2, p3, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    pts.push({ x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, z: a * p0.z + b * p1.z + c * p2.z + d * p3.z });
  }
  return pts;
}

const add = (p, d, k) => ({ x: p.x + d.x * k, z: p.z + d.z * k });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function polyPiece(pts, extra) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i], pts[i - 1]));
  return { kind: 'poly', pts, cum, len: cum[cum.length - 1], ...extra };
}

function roundaboutPts(n, dsIn, p0, dsOut, p3) {
  const C = { x: n.x, z: n.z };
  const Rr = n.ringR;
  const ang = (p) => Math.atan2(p.z - C.z, p.x - C.x);
  const T = (phi) => ({ x: Math.sin(phi), z: -Math.cos(phi) }); // φ kemelýän ugur (ada çepde)
  const P = (phi) => ({ x: C.x + Rr * Math.cos(phi), z: C.z + Rr * Math.sin(phi) });
  const phiE = ang(dsIn.fromNode) - 0.55;
  let phiX = ang(dsOut.toNode) + 0.55;
  while (phiX >= phiE - 0.2) phiX -= Math.PI * 2;
  const E = P(phiE), X = P(phiX);
  const k1 = dist(p0, E) * 0.45, k2 = dist(X, p3) * 0.45;
  const pts = bezier(p0, add(p0, dsIn.dir, k1), add(E, T(phiE), -k1), E, 10);
  const steps = Math.ceil((phiE - phiX) / 0.08);
  for (let i = 1; i < steps; i++) pts.push(P(phiE - ((phiE - phiX) * i) / steps));
  pts.push(...bezier(X, add(X, T(phiX), k2), add(p3, dsOut.dir, -k2), p3, 10));
  return pts;
}

/** Çatrykda girýän zolakdan çykýan zolaga birleşdiriji egri */
export function connection(dsIn, latIn, dsOut, latOut) {
  const n = dsIn.toNode;
  const p0 = pointOn(dsIn, dsIn.length, latIn);
  const p3 = pointOn(dsOut, 0, latOut);
  const m = maneuverOf(dsIn, dsOut);
  let pts;
  if (n.round) {
    pts = roundaboutPts(n, dsIn, p0, dsOut, p3);
  } else if (m === 'straight') {
    pts = bezier(p0, add(p0, dsIn.dir, 4), add(p3, dsOut.dir, -4), p3, 4);
  } else {
    const t = (p3.x - p0.x) * dsIn.dir.x + (p3.z - p0.z) * dsIn.dir.z;
    const corner = add(p0, dsIn.dir, t);
    const k1 = Math.max(1, t * 0.55), k2 = Math.max(1, dist(p3, corner) * 0.55);
    pts = bezier(p0, add(p0, dsIn.dir, k1), add(p3, dsOut.dir, -k2), p3, 14);
  }
  return polyPiece(pts, { node: n, dsIn, dsOut, maneuver: m });
}

/** Bölekdäki s aralykdaky nokat we ugur */
export function samplePiece(pc, s, out = {}) {
  if (pc.kind === 'lane') {
    const p = pointOn(pc.ds, s, pc.lat);
    out.x = p.x; out.z = p.z; out.heading = pc.ds.heading;
    return out;
  }
  const { pts, cum } = pc;
  s = Math.max(0, Math.min(pc.len, s));
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= s) lo = mid; else hi = mid;
  }
  const a = pts[lo], b = pts[hi];
  const t = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
  out.x = a.x + (b.x - a.x) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.heading = headingOf({ x: b.x - a.x, z: b.z - a.z });
  return out;
}

/** Bölekde ýapyk zolaklar (ýol işleri) hasaba alnyp, ulanyp boljak zolaklar */
export function openLanes(ds) {
  const all = ds.lanes.map((_, i) => i);
  if (!ds.closed) return all;
  return all.filter((i) => !ds.closed.some((c) => c.lane === i));
}

/** Indiki manýowra görä zolak saýlamak: çepe — içki, saga — daşky */
export function laneFor(ds, maneuver, prefer = null) {
  const open = openLanes(ds);
  if (open.length === 1) return open[0];
  if (maneuver === 'left') return open[0];
  if (maneuver === 'right') return open[open.length - 1];
  if (prefer != null && open.includes(prefer)) return prefer;
  return open[Math.floor(Math.random() * open.length)];
}

// ---------------------------------------------------------------------------------
// Synag ugry
// ---------------------------------------------------------------------------------

const NODE_CROSS = 20; // çatrykdan geçişiň takmyny uzynlygy

/** Bölegiň üstündäki aýratynlyklar — ugry dürli-dürli etmek üçin */
function featuresOf(ds, dsNext) {
  const f = new Set();
  for (const z of zones) {
    if (z.ds !== ds || z.implicit) continue;
    f.add(z.type === 'speed_max' ? `speed_${z.value}` : z.type);
  }
  if (ds.rural) f.add('rural');
  if (roadworks.some((r) => r.ds === ds)) f.add('roadworks');
  if (bumps.some((b) => b.ds.seg === ds.seg)) f.add('bump');
  if (crosswalks.some((c) => c.seg === ds.seg)) f.add('crosswalk');
  if (dsNext) {
    f.add(`ctl_${ds.approach.control}`);
    if (ds.toNode.round) f.add('roundabout');
  }
  return f;
}

function pickWeighted(items, weights, rand) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/** Berlen bölekden başlap tötänleýin dowam: legs[0] = from */
function walk(from, startS, rand, targetLen, maxLen, minLegs, visited = new Map()) {
  const legs = [from];
  let len = from.length - startS;
  visited.set(from.seg, (visited.get(from.seg) || 0) + 1);
  for (let guard = 0; guard < 40; guard++) {
    if (len >= targetLen && legs.length > minLegs) break;
    const last = legs[legs.length - 1];
    const opts = allowedExits(last);
    if (!opts.length) break;
    const w = opts.map((o) => {
      const seen = visited.get(o.seg) || 0;
      let wt = seen ? 0.15 / seen : 4;
      const m = maneuverOf(last, o);
      if (m !== 'straight') wt *= 1.4;
      if (o.rural && legs.some((l) => l.rural)) wt *= 0.4;
      return wt;
    });
    const next = pickWeighted(opts, w, rand);
    legs.push(next);
    visited.set(next.seg, (visited.get(next.seg) || 0) + 1);
    len += NODE_CROSS + next.length;
    if (len > maxLen + 300) break;
  }
  return legs;
}

function finishOn(ds) {
  return Math.max(20, Math.min(110, ds.length - 35));
}

function routeLength(legs, startS, finishS) {
  let len = legs[0].length - startS;
  for (let i = 1; i < legs.length; i++) len += NODE_CROSS + legs[i].length;
  return len - (legs[legs.length - 1].length - finishS);
}

/** Ugur obýektini legs-den gurýar: barlag nokatlary, manýowrlar, minikarta ýoly */
export function buildRoute(legs, startS, extra = {}) {
  const finishS = finishOn(legs[legs.length - 1]);
  const steps = [];
  for (let k = 1; k < legs.length; k++) {
    const a = legs[k - 1], b = legs[k];
    const st = { leg: k, node: a.toNode, maneuver: maneuverOf(a, b), from: a, to: b };
    if (a.toNode.round) st.exitNo = roundaboutExitNo(a, b);
    steps.push(st);
  }
  // minikarta üçin ýol (daşky zolak boýunça)
  const path = [];
  legs.forEach((ds, k) => {
    const lat = outerLane(ds);
    const s0 = k === 0 ? startS : 0;
    const s1 = k === legs.length - 1 ? finishS : ds.length;
    path.push({ ...pointOn(ds, s0, lat), leg: k });
    if (k < legs.length - 1) {
      const c = connection(ds, lat, legs[k + 1], outerLane(legs[k + 1]));
      for (let i = 0; i < c.pts.length; i += 3) path.push({ ...c.pts[i], leg: k });
    } else {
      path.push({ ...pointOn(ds, s1, lat), leg: k });
    }
  });
  const start = pointOn(legs[0], startS, outerLane(legs[0]));
  const fin = pointOn(legs[legs.length - 1], finishS, outerLane(legs[legs.length - 1]));
  const length = routeLength(legs, startS, finishS);
  return {
    legs, startS, finishS, steps, path, length,
    start: { x: start.x, z: start.z, heading: legs[0].heading },
    finish: fin,
    ...extra,
  };
}

/** Täze synag ugry: birnäçe tötänleýin ugurdan iň dürli-dürlüsi saýlanýar */
export function generateRoute(rand = Math.random) {
  const { routeMin, routeMax, minManeuvers } = CONFIG.exam;
  const starts = dsegs.filter((d) => !d.noEntry && !d.rural && d.length > 120 && !d.toNode.round);
  let best = null;
  for (let c = 0; c < 70; c++) {
    const from = starts[Math.floor(rand() * starts.length)];
    const target = routeMin + rand() * (routeMax - routeMin) * 0.7;
    const legs = walk(from, 20, rand, target, routeMax, minManeuvers);
    const len = routeLength(legs, 20, finishOn(legs[legs.length - 1]));
    if (len < routeMin * 0.9 || len > routeMax * 1.15 || legs.length < minManeuvers + 1) continue;
    const feats = new Set();
    let lefts = 0, rights = 0, revisits = 0;
    const segs = new Set();
    legs.forEach((ds, k) => {
      featuresOf(ds, legs[k + 1]).forEach((x) => feats.add(x));
      if (segs.has(ds.seg)) revisits++;
      segs.add(ds.seg);
      if (k > 0) {
        const m = maneuverOf(legs[k - 1], ds);
        if (m === 'left') lefts++;
        if (m === 'right') rights++;
      }
    });
    const score = feats.size * 2 + Math.min(lefts, 3) * 1.5 + Math.min(rights, 3) * 1.5 - revisits * 3 + rand() * 4;
    if (!best || score > best.score) best = { legs, score };
  }
  if (!best) {
    const legs = walk(starts[0], 20, rand, routeMin, routeMax, minManeuvers);
    best = { legs };
  }
  return buildRoute(best.legs, 20);
}

/**
 * Ugurdan çykylanda: häzirki bölekden başlap galan aralyga deň täze dowam.
 * Öňki geçilen bölekler hasaba alnyp, olara az gaýdyp gelinýär.
 */
export function rerouteFrom(ds, s, remainingLen, remainingSteps, rand = Math.random) {
  const visited = new Map();
  const legs = walk(ds, Math.max(0, s), rand, Math.max(250, remainingLen), remainingLen + 400, Math.max(1, remainingSteps), visited);
  return buildRoute(legs, Math.max(0, s));
}

export { featuresOf };
