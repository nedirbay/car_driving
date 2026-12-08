// Ýol düzgünleriniň ýerleşişi: belgileriň täsir zolaklary, belgileriň ýerleri,
// çatryklaryň dolandyrylyşy (swetofor, ileri tutulmak, aýlaw), pyýada geçelgeleri,
// ýol işleri we ş.m. Hemmesi logika (renderden aýry).
import { CONFIG } from '../config.js';
import {
  D, nodes, nodeMap, dsegs, segments, segMap, segKey, pointOn, maneuverOf, allowedExits,
} from './network.js';

export const zones = [];        // kada zolaklary (RuleEngine barlaýar)
export const signs = [];        // dünýädäki belgiler
export const crosswalks = [];
export const roadworks = [];
export const bumps = [];
export const busStops = [];
export const lightNodes = [];   // swetoforly çatryklar

const R = CONFIG.rules;
let zid = 0;

const at = (ds, s) => (s < 0 ? ds.length + s : s);

function zone(ds, type, value, s0, s1, extra = {}) {
  s0 = at(ds, s0);
  s1 = at(ds, s1);
  const z = {
    id: `z${zid++}`, type, value, ds, s0, s1, length: s1 - s0,
    origin: pointOn(ds, s0), dir: ds.dir, right: ds.right, heading: ds.heading,
    ...extra,
  };
  zones.push(z);
  return z;
}

function sign(ds, s, id, opts = {}) {
  const sg = { id, ds, s: at(ds, s), side: 'right', ...opts };
  signs.push(sg);
  return sg;
}

/** Iki ugur üçin hem (bir taraplaýyn ýolda diňe rugsat edilen ugur) */
function both(a, b, fn) {
  for (const ds of [D(a, b), D(b, a)]) if (ds && !ds.noEntry) fn(ds);
}

// ---- Swetoforly çatryklar ------------------------------------------------------
const LIGHTS = [['1,2', 0], ['3,2', 9], ['2,1', 17], ['2,3', 5], ['0,2', 13], ['4,2', 22], ['2,4', 3]];
for (const [key, offset] of LIGHTS) {
  const n = nodeMap.get(key);
  n.control = 'light';
  n.lightOffset = offset;
  lightNodes.push(n);
  for (const ds of n.ins) {
    if (ds.noEntry) continue;
    ds.approach.control = 'light';
    ds.approach.stopS = ds.length - 2.2;
  }
}

// ---- Aýlaw ---------------------------------------------------------------------
for (const n of nodes.filter((x) => x.round)) {
  n.control = 'round';
  for (const ds of n.ins) {
    ds.approach.control = 'round';
    ds.approach.stopS = ds.length - 1.5;
    zone(ds, 'yield', 20, -25, ds.length, { sign: '2.4' });
    sign(ds, -6, '4.3');
    sign(ds, -6, '2.4');
    if (ds.length > 120) sign(ds, -95, '1.7');
  }
}

// ---- Swetofory bolmadyk çatryklar: ileri tutulmak belgileri --------------------
const PRIORITY = {
  '1,1': { major: 'x', minor: 'yield' },
  '3,1': { major: 'z', minor: 'stop' },
  '1,3': { major: 'x', minor: 'yield' },
  '3,3': { major: 'x', minor: 'yield' },
  '0,1': { major: 'z', minor: 'stop' },
  '0,3': { major: 'z', minor: 'yield' },
  '4,1': { major: 'z', minor: 'yield' },
  '4,3': { major: 'z', minor: 'stop' },
  '1,4': { major: 'x', minor: 'yield' },
  '3,4': { major: 'x', minor: 'stop' },
  '2,0': { major: 'x', minor: 'stop' },
};

/** Baş ýoldaky ulag üçin gapdal ýoluň haýsy tarapdan birleşýändigi */
function sideRoads(ds) {
  const n = ds.toNode;
  let left = false, right = false;
  for (const o of n.outs) {
    if (o === ds.reverse) continue;
    const m = maneuverOf(ds, o);
    if (m === 'left') left = true;
    if (m === 'right') right = true;
  }
  // girýän (bir taraplaýyn) ýollar hem kesişme döredýär
  for (const i of n.ins) {
    if (i === ds || i.seg === ds.seg) continue;
    const m = maneuverOf(ds, i.reverse);
    if (m === 'left') left = true;
    if (m === 'right') right = true;
  }
  return { left, right };
}

for (const [key, p] of Object.entries(PRIORITY)) {
  const n = nodeMap.get(key);
  n.control = 'priority';
  n.major = p.major;
  for (const ds of n.ins) {
    if (ds.noEntry) continue;
    const axis = ds.seg.horizontal ? 'x' : 'z';
    if (axis === p.major) {
      ds.approach.control = 'major';
      sign(ds, -12, '2.1');
      if (ds.length > 140) {
        const { left, right } = sideRoads(ds);
        sign(ds, -75, left && right ? '2.3.1' : right ? '2.3.2' : '2.3.3');
      }
    } else {
      ds.approach.control = p.minor;
      ds.approach.stopS = ds.length - 2;
      if (p.minor === 'stop') {
        zone(ds, 'stop', 0, -25, ds.length, { sign: '2.5' });
        sign(ds, -6, '2.5');
      } else {
        zone(ds, 'yield', 20, -25, ds.length, { sign: '2.4' });
        sign(ds, -6, '2.4');
      }
    }
  }
}
// Burç çatryklary (iki ýol birleşýär) — dolandyrylmaýar
for (const n of nodes) {
  if (!n.control) n.control = 'none';
}

// ---- Öwrülmek gadagançylyklary we hökmany ugurlar -------------------------------
const TURN_RULES = [
  [[0, 2], [1, 2], { banned: ['left'], sign: '3.18.2' }],
  [[1, 2], [1, 3], { banned: ['right'], sign: '3.18.1' }],
  [[4, 2], [3, 2], { banned: ['uturn'], sign: '3.19' }],
  [[3, 1], [3, 2], { allowed: ['straight', 'right'], sign: '4.1.4' }],
  [[2, 4], [2, 3], { allowed: ['straight', 'left'], sign: '4.1.5' }],
];
for (const [a, b, r] of TURN_RULES) {
  const ds = D(a, b);
  if (r.banned) r.banned.forEach((m) => ds.approach.banned.add(m));
  if (r.allowed) ds.approach.allowed = new Set(r.allowed);
  ds.approach.turnSign = r.sign;
  sign(ds, -14, r.sign);
}
// U-öwrüm çatryklarda hiç ýerde rugsat edilmeýär (aýlawdan başga) — ýöne belgi diňe ýokarda

// ---- Bir taraplaýyn köçeler --------------------------------------------------------
for (const seg of segments.filter((s) => s.type === 'oneway')) {
  const ok = seg.f.noEntry ? seg.r : seg.f;
  const bad = ok.reverse;
  sign(ok, 8, '5.5');
  sign(bad, 3, '3.1');
  sign(bad, 3, '3.1', { side: 'left' });
  // Kesişýän ýollardan bir taraplaýyn ýola çykyş
  for (const ds of ok.fromNode.ins) {
    if (ds.seg === seg || ds.noEntry) continue;
    const m = maneuverOf(ds, ok);
    if (m === 'right') sign(ds, -16, '5.7.1');
    else if (m === 'left') sign(ds, -16, '5.7.2');
  }
}

// ---- Tizlik zolaklary we beýleki kadalar -------------------------------------------
function speedZone(ds, v, s0, s1, endSign = true) {
  zone(ds, 'speed_max', v, s0, s1, { sign: '3.24' });
  sign(ds, s0, '3.24', { value: v });
  if (endSign && at(ds, s1) < ds.length - 25) sign(ds, s1, '3.25', { value: v });
}

both([0, 2], [1, 2], (ds) => speedZone(ds, 70, 15, -20));
both([3, 2], [4, 2], (ds) => speedZone(ds, 70, 15, -20));
both([0, 1], [0, 2], (ds) => speedZone(ds, 50, 12, -30));
both([4, 2], [4, 3], (ds) => speedZone(ds, 40, 12, -60));
both([1, 3], [2, 3], (ds) => speedZone(ds, 50, 15, -40));

// Mekdep zolagy: çagalar, tizlik 30, ýasama gedir
both([3, 3], [3, 4], (ds) => {
  sign(ds, 10, '1.21', { plate: { id: '7.2.1', text: '150 m' } });
  speedZone(ds, 30, 12, -12, false);
});
{
  const seg = segMap.get(segKey([3, 3], [3, 4]));
  const s = seg.f.length * 0.42;
  bumps.push({ ds: seg.f, s });
  sign(seg.f, s - 45, '1.16.2');
  sign(seg.f, s + 1, '5.40');
  sign(seg.r, seg.r.length - s - 45, '1.16.2');
  sign(seg.r, seg.r.length - s + 1, '5.40');
}

// Ýaşaýyş zolagy (20 km/sag)
both([3, 4], [4, 4], (ds) => {
  zone(ds, 'speed_max', 20, 6, -6, { sign: '5.35', label: 'sign.living' });
  sign(ds, 6, '5.35');
  sign(ds, -6, '5.36', { side: 'left' });
});

// Ozup geçmek gadagan
for (const [a, b] of [[[0, 3], [0, 4]], [[3, 1], [4, 1]], [[1, 1], [1, 2]]]) {
  both(a, b, (ds) => {
    zone(ds, 'no_overtaking', 0, 20, -25, { sign: '3.20' });
    sign(ds, 20, '3.20');
    sign(ds, -25, '3.21');
  });
}

// Durmak gadagan (sary çyzyk bilen) we duralga gadagan
for (const [a, b] of [[[1, 2], [2, 2]], [[2, 2], [3, 2]], [[2, 1], [2, 2]], [[2, 2], [2, 3]]]) {
  both(a, b, (ds) => {
    const z = zone(ds, 'no_stopping', 0, 14, -30, { sign: '3.27' });
    sign(ds, 14, '3.27', { plate: { id: '7.2.1', text: `${Math.round(z.length)} m` } });
  });
}
for (const [a, b] of [[[1, 1], [2, 1]], [[2, 3], [3, 3]]]) {
  both(a, b, (ds) => {
    const z = zone(ds, 'no_parking', 0, 14, -20, { sign: '3.28' });
    sign(ds, 14, '3.28', { plate: { id: '7.2.1', text: `${Math.round(z.length)} m` } });
  });
}

// ---- Ýol işleri: sag zolak ýapyk -----------------------------------------------------
{
  const ds = D([2, 3], [2, 4]);
  const rw = { ds, lane: ds.lanes.length - 1, s0: 70, s1: 128 };
  roadworks.push(rw);
  ds.closed = [rw];
  sign(ds, 10, '1.23', { plate: { id: '7.1.1', text: '60 m' } });
  sign(ds, 28, '1.18.2');
  speedZone(ds, 40, 36, 150, false);
  sign(ds, 150, '3.31');
}

// ---- Şäher çägi we çöl ýollary ---------------------------------------------------------
const CITY = 'AŞGABAT';
for (const [city, rural] of [[[0, 1], [0, 0]], [[2, 1], [2, 0]], [[4, 1], [4, 0]]]) {
  const out = D(city, rural), inn = D(rural, city);
  sign(out, 55, '5.23', { text: CITY });
  sign(inn, -70, '5.22', { text: CITY });
  out.cityUntil = 55;           // şu s-e çenli ilatly ýer
  inn.cityFrom = inn.length - 70;
}
// Awtoýol: iň pes tizlik, swetofor duýduryşy, ugur görkezijiler
{
  const south = D([2, 1], [2, 0]), north = D([2, 0], [2, 1]);
  for (const ds of [south, north]) {
    zone(ds, 'speed_min', 50, 110, -120, { sign: '4.7' });
    sign(ds, 110, '4.7', { value: 50 });
    sign(ds, -120, '4.8', { value: 50 });
  }
  sign(north, -165, '1.8', { plate: { id: '7.1.1', text: '150 m' } });
  sign(north, -210, '5.20.1', {
    board: [['up', 'Merkez'], ['left', 'Bazar'], ['right', 'Arkadag']], wide: true,
  });
  sign(south, 85, '5.29.1', { text: 'M37' });
  sign(south, 170, '5.28', { text: '12' });
  sign(north, 120, '5.28', { text: '13' });
  sign(south, -150, '5.20.1', {
    board: [['left', 'Türkmenbaşy 560'], ['right', 'Mary 360']], wide: true,
  });
  sign(south, 140, '6.12');
  sign(north, 60, '6.3', { plate: { id: '7.1.1', text: '300 m' } });
}
// Çöl ýollary: düýeler, gum, gapdal şemal, howply öwrümler
for (const [a, b] of [[[0, 0], [2, 0]], [[2, 0], [4, 0]]]) {
  both(a, b, (ds) => {
    sign(ds, 40, '1.24.2', { plate: { id: '7.2.1', text: '2 km' } });
    sign(ds, 150, '1.26.2');
  });
}
both([0, 0], [0, 1], (ds) => sign(ds, 120, '1.27'));
for (const corner of ['0,0', '4,0']) {
  const n = nodeMap.get(corner);
  for (const ds of n.ins) {
    const exit = n.outs.find((o) => o !== ds.reverse);
    const m = maneuverOf(ds, exit);
    sign(ds, -110, m === 'right' ? '1.11.1' : '1.11.2');
    zone(ds, 'speed_max', 50, -95, ds.length, { sign: '3.24' });
    sign(ds, -95, '3.24', { value: 50 });
    // Öwrümiň daşky tarapynda, gelýän ulaglara seredýän ok belgisi
    const far = ds.length + 2 * (ds.seg.horizontal ? n.hx : n.hz) + 2.5;
    sign(ds, far, m === 'right' ? '1.31.1' : '1.31.2', { side: 'center' });
  }
}

// ---- Pyýada geçelgeleri -------------------------------------------------------------------
// [a, b, s] — s `a`-dan `b`-e tarap ölçelýär
const CROSSWALK_DEFS = [
  [[0, 2], [1, 2], 100],
  [[3, 2], [4, 2], 92],
  [[2, 1], [2, 2], 70],
  [[3, 3], [3, 4], 120],
  [[0, 1], [1, 1], 96],
  [[1, 2], [1, 1], 90],
  [[2, 3], [3, 3], 100],
  [[1, 3], [1, 4], 96],
  [[3, 1], [3, 2], 100],
  [[0, 3], [0, 4], 90],
  [[1, 4], [2, 4], 110],
];
CROSSWALK_DEFS.forEach(([a, b, s], idx) => {
  const seg = segMap.get(segKey(a, b));
  const ds = D(a, b);
  const cw = {
    id: `cw${idx}`, seg, ds, s, center: pointOn(ds, s), dir: ds.dir, right: ds.right,
    half: ds.surfHalf, median: ds.median,
  };
  crosswalks.push(cw);
  for (const d of [ds, ds.reverse]) {
    if (d.noEntry) continue;
    const sd = d === ds ? s : d.length - s;
    zone(d, 'crosswalk', 0, sd - 25, sd + 3, { crosswalkId: cw.id, cwS: 25, sign: '5.16.1' });
    sign(d, sd - 2.5, '5.16.1');
    sign(d, sd + 2.5, '5.16.2', { side: 'left' });
  }
});

// ---- Awtobus duralgalary we hyzmat belgileri -------------------------------------------------
for (const [a, b, s] of [[[1, 2], [0, 2], 60], [[3, 2], [4, 2], 40], [[2, 3], [2, 2], 120], [[2, 4], [3, 4], 60]]) {
  const ds = D(a, b);
  busStops.push({ ds, s });
  sign(ds, s - 8, '5.12');
}
sign(D([1, 1], [0, 1]), 60, '5.14');
sign(D([0, 2], [0, 1]), 40, '6.7');
sign(D([4, 1], [4, 2]), 70, '5.15');
sign(D([3, 4], [2, 4]), 40, '6.2');
sign(D([2, 4], [1, 4]), 60, '6.1');
sign(D([3, 3], [3, 2]), 70, '6.9');
sign(D([0, 4], [0, 3]), 60, '6.14');
sign(D([4, 3], [4, 4]), 80, '6.16');

// ---- Umumy tizlik çäkleri (belgisiz): ilatly ýerde 60, daşarda 90 --------------------------
function subtract(ranges, cut) {
  const out = [];
  for (const [a, b] of ranges) {
    if (cut[1] <= a || cut[0] >= b) { out.push([a, b]); continue; }
    if (cut[0] > a) out.push([a, cut[0]]);
    if (cut[1] < b) out.push([cut[1], b]);
  }
  return out;
}

for (const ds of dsegs) {
  if (ds.noEntry) continue;
  const explicit = zones.filter((z) => z.ds === ds && z.type === 'speed_max');
  // ilatly ýer / ilatly ýerden daşary bölekler
  let parts;
  if (!ds.rural) parts = [[0, ds.length, R.citySpeed, 'sign.city', '5.22']];
  else if (ds.cityUntil != null) parts = [[0, ds.cityUntil, R.citySpeed, 'sign.city', '5.22'], [ds.cityUntil, ds.length, R.ruralSpeed, 'sign.rural', '5.23']];
  else if (ds.cityFrom != null) parts = [[0, ds.cityFrom, R.ruralSpeed, 'sign.rural', '5.23'], [ds.cityFrom, ds.length, R.citySpeed, 'sign.city', '5.22']];
  else parts = [[0, ds.length, R.ruralSpeed, 'sign.rural', '5.23']];
  for (const [p0, p1, v, label, sg] of parts) {
    let ranges = [[p0, p1]];
    for (const z of explicit) ranges = subtract(ranges, [z.s0, z.s1]);
    for (const [a, b] of ranges) {
      if (b - a > 1) zone(ds, 'speed_max', v, a, b, { implicit: true, label, sign: sg, text: 'AŞGABAT' });
    }
  }
}

/** Ugrukdyrylan bölegiň s nokadyndaky tizlik çägi (km/sag) — AI ulaglar üçin */
const speedIndex = new Map();
for (const z of zones) {
  if (z.type !== 'speed_max') continue;
  if (!speedIndex.has(z.ds)) speedIndex.set(z.ds, []);
  speedIndex.get(z.ds).push(z);
}
export function speedLimitAt(ds, s) {
  let v = Infinity;
  for (const z of speedIndex.get(ds) ?? []) if (s >= z.s0 && s <= z.s1) v = Math.min(v, z.value);
  return v === Infinity ? R.citySpeed : v;
}

// ---- Barlag: her girýän bölekden azyndan bir kanuny çykyş bolmaly -------------------------
for (const ds of dsegs) {
  if (ds.noEntry) continue;
  if (!allowedExits(ds).length) throw new Error(`Çykyşsyz bölek: ${ds.id}`);
}
