// Ýol ulgamynyň logiki gurluşy (renderden aýry): çatryklar, ýol bölekleri,
// belgileriň täsir zolaklary, pyýada geçelgeleri we synag ugry.
//
// Koordinatlar: Y — ýokary. Ugur burçy θ: öňe wektor = (sin θ, cos θ) (x, z).
// Sag tarap wektory = (−cos θ, sin θ). Hereket sag tarapda.
import { CONFIG } from '../config.js';

export const S = CONFIG.road.spacing;
export const W = CONFIG.road.width;
export const HALF = W / 2;
export const LANE = W / 4;      // zolagyň merkeziniň ýoluň ortasyndan aralygy
export const SEG_LEN = S - W;   // iki çatrygyň arasyndaky ýoluň uzynlygy

export const nodeKey = (i, j) => `${i},${j}`;
export const nodePos = (i, j) => ({ x: (i - 1) * S, z: (j - 1) * S });

export const headingOf = (dir) => Math.atan2(dir.x, dir.z);
export const rightOf = (dir) => ({ x: -dir.z, z: dir.x });
export const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Ugrukdyrylan ýol bölegi: `from` çatrygyndan `to` çatrygyna. s = 0 çatrygyň gyrasy. */
export function directed(from, to) {
  const a = nodePos(...from);
  const b = nodePos(...to);
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const dir = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
  return {
    from, to, dir,
    right: rightOf(dir),
    heading: headingOf(dir),
    start: { x: a.x + dir.x * HALF, z: a.z + dir.z * HALF },
    length: len - W,
  };
}

/** Bölegiň boýunça s aralykda, ortadan `lat` (sag +) aralykdaky nokat. */
export function pointOn(ds, s, lat = 0) {
  return {
    x: ds.start.x + ds.dir.x * s + ds.right.x * lat,
    z: ds.start.z + ds.dir.z * s + ds.right.z * lat,
  };
}

// ---- Çatryklar -------------------------------------------------------------
export const nodes = [];
for (let i = 0; i < 3; i++) {
  for (let j = 0; j < 3; j++) {
    const p = nodePos(i, j);
    nodes.push({
      i, j, key: nodeKey(i, j), x: p.x, z: p.z,
      rect: { minX: p.x - HALF, maxX: p.x + HALF, minZ: p.z - HALF, maxZ: p.z + HALF },
    });
  }
}

// ---- Ýol bölekleri (ugursyz) ---------------------------------------------
export const segments = [];
function addSegment(a, b) {
  const ds = directed(a, b);
  const p0 = ds.start;
  const p1 = pointOn(ds, ds.length);
  const horiz = Math.abs(ds.dir.x) > 0.5;
  const rect = horiz
    ? { minX: Math.min(p0.x, p1.x), maxX: Math.max(p0.x, p1.x), minZ: p0.z - HALF, maxZ: p0.z + HALF }
    : { minX: p0.x - HALF, maxX: p0.x + HALF, minZ: Math.min(p0.z, p1.z), maxZ: Math.max(p0.z, p1.z) };
  segments.push({ key: segKey(a, b), a, b, ds, rect });
}
export function segKey(a, b) {
  const ka = nodeKey(...a);
  const kb = nodeKey(...b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}
for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) addSegment([i, j], [i + 1, j]);
for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) addSegment([i, j], [i, j + 1]);

const inRect = (r, x, z, m) => x >= r.minX - m && x <= r.maxX + m && z >= r.minZ - m && z <= r.maxZ + m;

/** Nokat ýoluň üstündemi (m — goşmaça gyra) */
export function onRoad(x, z, m = 0) {
  for (const s of segments) if (inRect(s.rect, x, z, m)) return true;
  for (const n of nodes) if (inRect(n.rect, x, z, m)) return true;
  return false;
}

// ---- Belgiler we olaryň täsir zolaklary -----------------------------------
// [nireden, nirä, görnüşi, bahasy, başy s0, ahyry s1]
const L = SEG_LEN;
const ZONE_DEFS = [
  [[0, 0], [0, 1], 'speed_max', 50, 10, 140],
  [[0, 1], [0, 2], 'speed_max', 40, 10, 100],
  [[0, 1], [0, 2], 'stop', 0, 118, L],
  [[0, 2], [1, 2], 'no_overtaking', 0, 10, 140],
  [[0, 2], [1, 2], 'speed_max', 50, 16, 140],
  [[1, 2], [1, 1], 'speed_max', 60, 10, 140],
  [[1, 2], [1, 1], 'yield', 20, 118, L],
  [[1, 1], [2, 1], 'speed_min', 50, 20, 120],
  [[2, 1], [2, 0], 'speed_max', 30, 10, 100],
  [[2, 0], [1, 0], 'no_overtaking', 0, 10, 140],
  [[2, 0], [1, 0], 'speed_max', 60, 16, 140],
  [[1, 0], [0, 0], 'speed_max', 50, 10, 100],
  [[1, 0], [0, 0], 'stop', 0, 118, L],
  // Synag ugrundan daşardaky käbir ýollar
  [[1, 0], [1, 1], 'yield', 20, 118, L],
  [[2, 2], [2, 1], 'stop', 0, 118, L],
  [[0, 1], [1, 1], 'no_overtaking', 0, 20, 130],
];

// Pyýada geçelgeleri: [a, b, s] — s `a`-dan `b`-e tarap ölçelýär
const CROSSWALK_DEFS = [
  [[1, 2], [1, 1], 75],
  [[2, 1], [2, 0], 60],
  [[0, 1], [1, 1], 60],
];

export const crosswalks = CROSSWALK_DEFS.map(([a, b, s], idx) => {
  const ds = directed(a, b);
  return { id: `cw${idx}`, ds, s, center: pointOn(ds, s), dir: ds.dir, right: ds.right, segKey: segKey(a, b) };
});

export const zones = [];
let zoneId = 0;
function addZone(from, to, type, value, s0, s1, extra = {}) {
  const ds = directed(from, to);
  zones.push({
    id: `z${zoneId++}`, type, value, ds, s0, s1,
    length: s1 - s0,
    origin: pointOn(ds, s0),
    dir: ds.dir, right: ds.right, heading: ds.heading,
    segKey: segKey(from, to),
    ...extra,
  });
}
for (const [from, to, type, value, s0, s1] of ZONE_DEFS) addZone(from, to, type, value, s0, s1);
for (const cw of crosswalks) {
  // Geçelge iki ugurdan hem barlanýar
  addZone(cw.ds.from, cw.ds.to, 'crosswalk', 0, cw.s - 25, cw.s + 3, { crosswalkId: cw.id, cwS: 25 });
  addZone(cw.ds.to, cw.ds.from, 'crosswalk', 0, L - cw.s - 25, L - cw.s + 3, { crosswalkId: cw.id, cwS: 25 });
}
// Tizlik belgisi bolmadyk ugurlara umumy şäher çägi (60 km/sag)
for (const seg of segments) {
  for (const [from, to] of [[seg.a, seg.b], [seg.b, seg.a]]) {
    const has = zones.some(
      (z) => z.ds.from + '' === from + '' && z.ds.to + '' === to + '' && (z.type === 'speed_max' || z.type === 'speed_min'),
    );
    if (!has) addZone(from, to, 'speed_max', 60, 10, 110);
  }
}

// ---- Synag ugry ---------------------------------------------------------------
export const ROUTE_NODES = [[0, 0], [0, 1], [0, 2], [1, 2], [1, 1], [2, 1], [2, 0], [1, 0], [0, 0], [0, 1]];

export function buildRoute() {
  const checkpoints = [];
  for (let k = 1; k < ROUTE_NODES.length - 1; k++) {
    const n = nodePos(...ROUTE_NODES[k]);
    const hin = directed(ROUTE_NODES[k - 1], ROUTE_NODES[k]).heading;
    const hout = directed(ROUTE_NODES[k], ROUTE_NODES[k + 1]).heading;
    const turn = angleDiff(hout, hin);
    const maneuver = Math.abs(turn) < 0.3 ? 'straight' : turn > 0 ? 'left' : 'right';
    checkpoints.push({ x: n.x, z: n.z, half: HALF + 1, maneuver, kind: 'node' });
  }
  const first = directed(ROUTE_NODES[0], ROUTE_NODES[1]);
  const fin = pointOn(first, 95, LANE);
  checkpoints.push({ x: fin.x, z: fin.z, half: HALF + 2, maneuver: 'finish', kind: 'finish' });
  const sp = pointOn(first, 20, LANE);
  const polyline = [sp, ...checkpoints.map((c) => ({ x: c.x, z: c.z }))];
  return { checkpoints, start: { x: sp.x, z: sp.z, heading: first.heading }, polyline };
}
