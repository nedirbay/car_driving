// Ýol ulgamynyň logiki gurluşy (renderden aýry): çatryklar, ýollar, ugrukdyrylan
// bölekler, hereket zolaklary we geometriýa kömekçileri.
//
// Koordinatlar: Y — ýokary. Ugur burçy θ: öňe wektor = (sin θ, cos θ) (x, z).
// Sag tarap wektory = (−cos θ, sin θ). Hereket sag tarapda.
// Demirgazyk = +Z, gündogar = −X (minikartada sag tarap).

export const XS = [-400, -200, 0, 200, 400];   // sütünleriň x koordinatlary
export const ZS = [-560, -200, 0, 200, 400];   // hatarlaryň z koordinatlary (0 — çöl ýoly)
export const CITY_ROWS = [1, 4];               // şäher hatarlary (j)
export const FILLET = 6;                       // çatryk burçlarynyň tegeleklik radiusy

/** Ýol görnüşleri: zolak sany (ugur boýunça), zolagyň ini, orta bölüji (median) */
export const ROAD_TYPES = {
  avenue: { fwd: 2, bwd: 2, laneW: 3.5, median: 3, curb: true },
  street: { fwd: 1, bwd: 1, laneW: 4.5, median: 0, curb: true },
  oneway: { fwd: 2, bwd: 0, laneW: 4.0, median: 0, curb: true },
  highway: { fwd: 2, bwd: 2, laneW: 3.75, median: 4, rural: true, shoulder: 1.2 },
  rural: { fwd: 1, bwd: 1, laneW: 4.0, median: 0, rural: true, shoulder: 1.2 },
};

/** Köçeleriň atlary (hatarlar we sütünler boýunça) */
export const ROW_NAMES = ['Köpetdag ýoly', 'Andalyp köçesi', 'Magtymguly şaýoly', 'Oguzhan köçesi', 'Görogly köçesi'];
export const COL_NAMES = ['Seýdi köçesi', 'Keminä köçesi', 'Bitaraplyk şaýoly', 'Zelili köçesi', 'Mollanepes köçesi'];
const HIGHWAY_NAME = 'Aşgabat — Mary awtoýoly';

export const headingOf = (dir) => Math.atan2(dir.x, dir.z);
export const rightOf = (dir) => ({ x: -dir.z, z: dir.x });
export const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const nodeKey = (i, j) => `${i},${j}`;

// ---- Çatryklar ---------------------------------------------------------------
export const nodes = [];
export const nodeMap = new Map();
const ROUND = nodeKey(2, 2);

function addNode(i, j) {
  const n = {
    key: nodeKey(i, j), i, j, x: XS[i], z: ZS[j],
    rural: j === 0,
    round: nodeKey(i, j) === ROUND,
    ins: [], outs: [], dirs: new Set(),
  };
  if (n.round) Object.assign(n, { R: 22, Rin: 10.5, ringR: 16 });
  nodes.push(n);
  nodeMap.set(n.key, n);
}
for (let j = 1; j <= 4; j++) for (let i = 0; i <= 4; i++) addNode(i, j);
addNode(0, 0);
addNode(2, 0);
addNode(4, 0);

// ---- Ýollar (ugursyz bölekler) -------------------------------------------------
const SEG_DEFS = [];
for (let j = 1; j <= 4; j++) {
  for (let i = 0; i < 4; i++) SEG_DEFS.push([[i, j], [i + 1, j], j === 2 ? 'avenue' : 'street', ROW_NAMES[j]]);
}
for (let i = 0; i <= 4; i++) {
  for (let j = 1; j < 4; j++) SEG_DEFS.push([[i, j], [i, j + 1], i === 2 ? 'avenue' : 'street', COL_NAMES[i]]);
}
SEG_DEFS.push(
  [[0, 0], [0, 1], 'rural', COL_NAMES[0]],
  [[2, 1], [2, 0], 'highway', HIGHWAY_NAME],
  [[4, 0], [4, 1], 'rural', COL_NAMES[4]],
  [[0, 0], [2, 0], 'rural', ROW_NAMES[0]],
  [[2, 0], [4, 0], 'rural', ROW_NAMES[0]],
);
// Bir taraplaýyn köçeler: [nireden, nirä] — diňe şu ugur boýunça hereket edilýär
const ONE_WAY = [
  [[1, 3], [1, 4]],
  [[4, 3], [3, 3]],
];

export const segments = [];
export const segMap = new Map();
export const segKey = (a, b) => {
  const ka = nodeKey(...a), kb = nodeKey(...b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};

function halfOf(t) {
  const two = t.fwd > 0 && t.bwd > 0;
  return two ? t.median / 2 + Math.max(t.fwd, t.bwd) * t.laneW : ((t.fwd + t.bwd) * t.laneW) / 2;
}

for (const [a, b, typeName, name] of SEG_DEFS) {
  let A = a, B = b, type = typeName;
  const ow = ONE_WAY.find(([f, t]) => segKey(f, t) === segKey(a, b));
  if (ow) { [A, B] = ow; type = 'oneway'; }
  const t = ROAD_TYPES[type];
  const half = halfOf(t);
  const seg = {
    key: segKey(A, B), a: nodeKey(...A), b: nodeKey(...B), type, name,
    ...t, half, surfHalf: half + (t.shoulder || 0),
  };
  const na = nodeMap.get(seg.a), nb = nodeMap.get(seg.b);
  seg.horizontal = Math.abs(nb.x - na.x) > Math.abs(nb.z - na.z);
  segments.push(seg);
  segMap.set(seg.key, seg);
}

// Çatryklaryň ölçegi: kese ýollaryň ininden
for (const n of nodes) {
  const inc = segments.filter((s) => s.a === n.key || s.b === n.key);
  const vert = inc.filter((s) => !s.horizontal).map((s) => s.surfHalf);
  const hor = inc.filter((s) => s.horizontal).map((s) => s.surfHalf);
  n.hx = vert.length ? Math.max(...vert) : Math.max(...hor);
  n.hz = hor.length ? Math.max(...hor) : Math.max(...vert);
  n.city = !n.rural && !inc.every((s) => s.rural);
  for (const s of inc) {
    const other = nodeMap.get(s.a === n.key ? s.b : s.a);
    n.dirs.add(s.horizontal ? (other.x > n.x ? '+x' : '-x') : (other.z > n.z ? '+z' : '-z'));
  }
}

// ---- Ugrukdyrylan bölekler ----------------------------------------------------
export const dsegs = [];
export const dsegMap = new Map();

function boundary(n, horizontal) {
  if (n.round) return n.R;
  return horizontal ? n.hx : n.hz;
}

function makeDir(seg, fromKey, toKey, nLanes, nOpp) {
  const A = nodeMap.get(fromKey), B = nodeMap.get(toKey);
  const dx = B.x - A.x, dz = B.z - A.z;
  const len = Math.hypot(dx, dz);
  const dir = { x: dx / len, z: dz / len };
  const bA = boundary(A, seg.horizontal), bB = boundary(B, seg.horizontal);
  let lanes = [];
  if (nLanes > 0) {
    for (let k = 0; k < nLanes; k++) {
      lanes.push(nOpp > 0 ? seg.median / 2 + seg.laneW * (k + 0.5) : -seg.half + seg.laneW * (k + 0.5));
    }
  }
  const d = {
    id: `${fromKey}>${toKey}`, seg, from: fromKey, to: toKey, fromNode: A, toNode: B,
    dir, right: rightOf(dir), heading: headingOf(dir),
    start: { x: A.x + dir.x * bA, z: A.z + dir.z * bA },
    length: len - bA - bB,
    lanes, noEntry: lanes.length === 0,
    half: seg.half, surfHalf: seg.surfHalf, median: seg.median, laneW: seg.laneW,
    rural: !!seg.rural, name: seg.name, type: seg.type,
    approach: { control: 'none', banned: new Set(), allowed: null },
  };
  return d;
}

for (const seg of segments) {
  const t = ROAD_TYPES[seg.type];
  seg.f = makeDir(seg, seg.a, seg.b, t.fwd, t.bwd);
  seg.r = makeDir(seg, seg.b, seg.a, t.bwd, t.fwd);
  seg.f.reverse = seg.r;
  seg.r.reverse = seg.f;
  for (const d of [seg.f, seg.r]) {
    dsegs.push(d);
    dsegMap.set(d.id, d);
    d.fromNode.outs.push(d);
    d.toNode.ins.push(d);
  }
}

/** [i,j] → [i,j] ugrukdyrylan bölegi */
export function D(a, b) {
  return dsegMap.get(`${nodeKey(...a)}>${nodeKey(...b)}`);
}

/** Bölegiň boýunça s aralykda, ortadan `lat` (sag +) aralykdaky nokat. */
export function pointOn(ds, s, lat = 0) {
  return {
    x: ds.start.x + ds.dir.x * s + ds.right.x * lat,
    z: ds.start.z + ds.dir.z * s + ds.right.z * lat,
  };
}

/** Nokadyň bölege görä s/lat koordinatlary */
export function project(ds, x, z) {
  const rx = x - ds.start.x, rz = z - ds.start.z;
  return { s: rx * ds.dir.x + rz * ds.dir.z, lat: rx * ds.right.x + rz * ds.right.z };
}

export function outerLane(ds) {
  return ds.lanes[ds.lanes.length - 1];
}

/** Çatrykdaky manýowr: girýän we çykýan bölekleriň ugurlaryna görä */
export function maneuverOf(dsIn, dsOut) {
  const a = angleDiff(dsOut.heading, dsIn.heading);
  if (Math.abs(a) < 0.5) return 'straight';
  if (Math.abs(a) > 2.6) return 'uturn';
  return a > 0 ? 'left' : 'right';
}

/** Girýän bölekden kanuny çykyşlar (öwrülmek gadagançylyklary, bir taraplaýyn ýollar hasaba alynýar) */
export function allowedExits(dsIn) {
  const ap = dsIn.approach;
  return dsIn.toNode.outs.filter((o) => {
    if (o.noEntry || o === dsIn.reverse) return false;
    const m = maneuverOf(dsIn, o);
    if (ap.banned.has(m)) return false;
    if (ap.allowed && !ap.allowed.has(m)) return false;
    return true;
  });
}

/** Aýlawda çykalganyň belgisi (1 — birinji çykalga) */
export function roundaboutExitNo(dsIn, dsOut) {
  const n = dsIn.toNode;
  const ang = (d) => Math.atan2(d.z, d.x);
  const aIn = ang({ x: dsIn.fromNode.x - n.x, z: dsIn.fromNode.z - n.z });
  const rel = (o) => {
    const a = ang({ x: o.toNode.x - n.x, z: o.toNode.z - n.z });
    let d = aIn - a; // hereket ugruna: φ kemelýär (ýokardan seredilende sagat diliniň tersine)
    while (d <= 0.01) d += Math.PI * 2;
    return d;
  };
  const exits = n.outs.filter((o) => !o.noEntry).sort((p, q) => rel(p) - rel(q));
  return exits.indexOf(dsOut) + 1;
}

// ---- Ýerleşiş ----------------------------------------------------------------
function inNode(n, x, z, m = 0) {
  if (n.round) {
    const r = Math.hypot(x - n.x, z - n.z);
    return r <= n.R + m;
  }
  return Math.abs(x - n.x) <= n.hx + m && Math.abs(z - n.z) <= n.hz + m;
}

/** Nokat haýsy çatrykda ýa-da ýol böleginde ýerleşýär */
export function locate(x, z) {
  for (const n of nodes) if (inNode(n, x, z)) return { kind: 'node', node: n };
  for (const seg of segments) {
    const { s, lat } = project(seg.f, x, z);
    if (s >= -0.5 && s <= seg.f.length + 0.5 && Math.abs(lat) <= seg.surfHalf + 0.6) {
      return { kind: 'seg', seg, s, lat };
    }
  }
  return null;
}

/** Ulagyň häzirki ugrukdyrylan bölegi (ugruna görä) */
export function dsegAt(x, z, heading) {
  const loc = locate(x, z);
  if (!loc || loc.kind !== 'seg') return null;
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const f = loc.seg.f;
  const align = fx * f.dir.x + fz * f.dir.z;
  if (Math.abs(align) < 0.3) return null;
  const ds = align > 0 ? f : loc.seg.r;
  const p = project(ds, x, z);
  return { ds, s: p.s, lat: p.lat };
}

/** Nokat ýoluň üstündemi (m — goşmaça gyra). Orta bölüjiler we aýlawyň adasy ýol däl. */
export function onRoad(x, z, m = 0) {
  for (const n of nodes) {
    if (n.round) {
      const r = Math.hypot(x - n.x, z - n.z);
      if (r <= n.R + m && r >= n.Rin - m) return true;
      continue;
    }
    if (inNode(n, x, z, m)) return true;
    if (n.city && inFillet(n, x, z, m)) return true;
  }
  for (const seg of segments) {
    const { s, lat } = project(seg.f, x, z);
    if (s < -1 || s > seg.f.length + 1) continue;
    const a = Math.abs(lat);
    if (a <= seg.surfHalf + m && (seg.median === 0 || a >= seg.median / 2 - m)) return true;
  }
  return false;
}

function inFillet(n, x, z, m) {
  const sx = Math.sign(x - n.x) || 1, sz = Math.sign(z - n.z) || 1;
  if (!n.dirs.has(sx > 0 ? '+x' : '-x') || !n.dirs.has(sz > 0 ? '+z' : '-z')) return false;
  const dx = Math.abs(x - n.x) - n.hx, dz = Math.abs(z - n.z) - n.hz;
  const F = FILLET;
  if (dx < 0 || dz < 0 || dx > F || dz > F) return false;
  return Math.hypot(F - dx, F - dz) > F - m;
}

// ---- Kwartallar (binalar üçin ýer) ---------------------------------------------
/** Şäher kwartallary: dört ýoluň arasyndaky gönüburçluklar */
export const blocks = [];
for (let i = 0; i < 4; i++) {
  for (let j = 1; j < 4; j++) {
    const segW = segMap.get(segKey([i, j], [i, j + 1]));
    const segE = segMap.get(segKey([i + 1, j], [i + 1, j + 1]));
    const segS = segMap.get(segKey([i, j], [i + 1, j]));
    const segN = segMap.get(segKey([i, j + 1], [i + 1, j + 1]));
    blocks.push({
      id: `b${i}${j}`, i, j,
      minX: XS[i] + segW.surfHalf, maxX: XS[i + 1] - segE.surfHalf,
      minZ: ZS[j] + segS.surfHalf, maxZ: ZS[j + 1] - segN.surfHalf,
      corners: [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => nodeMap.get(nodeKey(a, b))),
    });
  }
}

/** Şäheriň asfalt meýdany (ähli şäher ýollaryny öz içine alýar) */
export const CITY_RECT = {
  minX: XS[0] - nodeMap.get(nodeKey(0, 2)).hx,
  maxX: XS[4] + nodeMap.get(nodeKey(4, 2)).hx,
  minZ: ZS[1] - nodeMap.get(nodeKey(1, 1)).hz,
  maxZ: ZS[4] + nodeMap.get(nodeKey(1, 4)).hz,
};
