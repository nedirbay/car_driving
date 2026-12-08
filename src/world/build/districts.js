// Şäheriň etraplary: her kwartalyň mazmuny (hökümet binalary, Bitaraplyk seýilgähi, metjit,
// iş merkezi, bazar, hususy jaýlar, hassahana, stadion, ýaşaýyş jaýlary, mekdep, ýaşaýyş zolagy),
// köçe çyralary we agaçlar, şäheriň daş töweregi we çöl.
import { blocks, segments, CITY_RECT, pointOn, nodes, onRoad } from '../network.js';
import { crosswalks, busStops } from '../regulation.js';
import { toWorld } from './architecture.js';
import { CURB_H } from './roads.js';
import { groundHeight } from './props.js';
import { rng } from '../textures.js';
import * as THREE from 'three';
import { cylGeo, boxGeo, colorize, capGeo } from './geo.js';

const Y = CURB_H;
const F = (x, z, ry = 0, y = Y) => ({ x, y, z, ry });

export function buildDistricts(A, signPosts) {
  const rand = rng(2026);
  const out = { trees: [], lamps: [], camels: [], power: [], horse: null, billboards: [] };
  const { trees, lamps } = out;
  const tree = (x, z, type, s = 0.8 + rand() * 0.45, y = Y) => trees.push({ x, y, z, type, s, rot: rand() * 6.28 });
  const flowerTints = [0xe53950, 0xffc928, 0xff7aa8, 0xffffff, 0xb04ad8, 0xff8a1c];

  // Çaknyşmaýan ýerler: pyýada geçelgeleriniň uçlary, awtobus duralgalary, belgiler
  const avoid = [];
  for (const cw of crosswalks) {
    for (const s of [-1, 1]) avoid.push({ ...pointOn(cw.ds, cw.s, s * (cw.half + 2)), r: 5 });
  }
  for (const b of busStops) avoid.push({ ...pointOn(b.ds, b.s, b.ds.surfHalf + 3), r: 6 });
  const near = (x, z, list, extra = 0) => list.some((p) => Math.hypot(p.x - x, p.z - z) < (p.r ?? 2.6) + extra);

  // ---- Köçeleriň boýundaky çyralar we agaçlar ----
  for (const b of blocks) {
    const trim = (n) => (n.round ? 32 : 13);
    const c = b.corners;
    const edges = [
      { a: [b.minX + trim(c[0]), b.minZ], b: [b.maxX - trim(c[1]), b.minZ], n: [0, 1] },
      { a: [b.maxX, b.minZ + trim(c[1])], b: [b.maxX, b.maxZ - trim(c[2])], n: [-1, 0] },
      { a: [b.maxX - trim(c[2]), b.maxZ], b: [b.minX + trim(c[3]), b.maxZ], n: [0, -1] },
      { a: [b.minX, b.maxZ - trim(c[3])], b: [b.minX, b.minZ + trim(c[0])], n: [1, 0] },
    ];
    for (const e of edges) {
      const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      const ry = e.n[0] === 0 ? 0 : Math.PI / 2;
      const nL = Math.max(1, Math.round(len / 32));
      for (let k = 0; k <= nL; k++) {
        const t = k / nL;
        const x = e.a[0] + (e.b[0] - e.a[0]) * t + e.n[0] * 0.9, z = e.a[1] + (e.b[1] - e.a[1]) * t + e.n[1] * 0.9;
        if (near(x, z, avoid) || near(x, z, signPosts, 0.5)) continue;
        lamps.push({ x, y: Y, z, ry, pools: [[x - e.n[0] * 4, z - e.n[1] * 4]] });
      }
      const nT = Math.round(len / 10);
      for (let k = 0; k <= nT; k++) {
        const t = k / nT;
        const x = e.a[0] + (e.b[0] - e.a[0]) * t + e.n[0] * 4.7, z = e.a[1] + (e.b[1] - e.a[1]) * t + e.n[1] * 4.7;
        if (near(x, z, avoid) || near(x, z, lamps, 1)) continue;
        tree(x, z, k % 2 ? 'cynar' : 'arca', 0.75 + rand() * 0.3);
      }
    }
  }
  // Şaýollaryň orta bölüjisinde çyralar, gyrymsy agaçlar we güller
  for (const seg of segments.filter((s) => s.median && !s.rural)) {
    const f = seg.f;
    for (const [a, b] of seg.medianParts ?? []) {
      for (let s = a + 6; s < b - 4; s += 34) {
        const p = pointOn(f, s, 0);
        lamps.push({ x: p.x, y: Y + 0.02, z: p.z, ry: f.heading, pools: [[...Object.values(pointOn(f, s, 5))], [...Object.values(pointOn(f, s, -5))]] });
      }
      for (let s = a + 2; s < b - 1; s += 4.5) {
        const p = pointOn(f, s, 0);
        if (near(p.x, p.z, lamps, -1)) continue;
        if (Math.floor(s / 4.5) % 3 === 0) trees.push({ x: p.x, y: Y + 0.02, z: p.z, type: 'shrub', s: 0.9, rot: rand() * 6 });
        else trees.push({ x: p.x, y: Y + 0.02, z: p.z, type: 'flower', s: 1.1, rot: rand() * 6, tint: flowerTints[Math.floor(rand() * flowerTints.length)] });
      }
    }
  }

  // ---- Kwartallar ----
  const B = Object.fromEntries(blocks.map((b) => [b.id, b]));
  const scatter = (b, n, types, inset = 12, opts = {}) => {
    for (let k = 0, tries = 0; k < n && tries < n * 8; tries++) {
      const x = b.minX + inset + rand() * (b.maxX - b.minX - 2 * inset);
      const z = b.minZ + inset + rand() * (b.maxZ - b.minZ - 2 * inset);
      if (!A.free(x, z, opts.r ?? 3) || (opts.skip && opts.skip(x, z))) continue;
      if (Math.hypot(x, z) < 45) continue; // aýlawyň golaýy
      tree(x, z, types[Math.floor(rand() * types.length)]);
      k++;
    }
  };
  const lawnBlock = (b, inset = 7) => A.lawn(F((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2), b.maxX - b.minX - 2 * inset, b.maxZ - b.minZ - 2 * inset);

  // b22 — Hökümet binalary
  {
    const b = B.b22;
    lawnBlock(b);
    A.ministry(F(102, 52, Math.PI), { w: 96, d: 26, h: 22, label: 'MINISTRLIK' });
    A.ministry(F(44, 140, -Math.PI / 2), { w: 60, d: 24, h: 18, dome: false, label: 'DÖWLET MUZEÝI' });
    A.ministry(F(150, 152, 0), { w: 52, d: 30, h: 18, label: 'MEDENIÝET KÖŞGI' });
    A.plaza(F(102, 100), 92, 46, 0.02);
    A.foot(F(102, 100), 92, 46, 0, 0, false);
    A.fountains.push({ x: 102, y: Y, z: 100, r: 8 });
    for (let k = 0; k < 6; k++) A.flag(F(62 + k * 16, 124), 0, 0, 10, 2.7, 1.8);
    scatter(b, 60, ['arca', 'pine', 'cynar']);
  }
  // b12 — Bitaraplyk seýilgähi we ýadygärlik
  {
    const b = B.b12;
    const cx = -102, cz = 102;
    lawnBlock(b);
    A.plaza(F(cx, cz), 64, 64, 0.02);
    A.plaza(F(cx, cz), 7, b.maxZ - b.minZ - 14, 0.018);
    A.plaza(F(cx, cz), b.maxX - b.minX - 14, 7, 0.018);
    A.monument(F(cx, cz));
    for (const [dx, dz] of [[-48, -48], [48, -48], [48, 48], [-48, 48]]) {
      A.fountains.push({ x: cx + dx, y: Y, z: cz + dz, r: 6 });
      A.plaza(F(cx + dx, cz + dz), 18, 18, 0.019);
      A.foot(F(cx + dx, cz + dz), 15, 15, 0, 0, false);
      const p = toWorld(F(cx + dx, cz + dz), 0, 0);
      A.col.circle(p.x, p.z, 6.3, 'building');
    }
    // uly baýdak
    A.add('marble', cylGeoCompat(0.35, 0.6, 42), F(-42, 46));
    A.add('gold', sphereCompat(0.7, 42.6), F(-42, 46));
    A.flags.push({ x: -42, y: Y + 42 - 9.6, z: 46, w: 14, h: 9.3, ry: Math.PI / 2 + 0.6 });
    A.col.circle(-42, 46, 0.7, 'pole');
    A.foot(F(-42, 46), 4, 4, 0, 0, false);
    for (const [x, z, ry] of [[cx - 20, cz + 40, 0], [cx + 20, cz + 40, 0], [cx - 20, cz - 40, Math.PI], [cx + 20, cz - 40, Math.PI],
      [cx + 40, cz - 20, Math.PI / 2], [cx + 40, cz + 20, Math.PI / 2], [cx - 40, cz - 20, -Math.PI / 2], [cx - 40, cz + 20, -Math.PI / 2]]) {
      A.bench(F(x, z, ry, Y + 0.02));
    }
    const onPath = (x, z) => Math.abs(x - cx) < 7 || Math.abs(z - cz) < 7 || (Math.abs(x - cx) < 36 && Math.abs(z - cz) < 36);
    scatter(b, 170, ['cynar', 'arca', 'pine', 'cynar'], 10, { skip: onPath });
    for (let k = 0; k < 40; k++) {
      const a = rand() * Math.PI * 2, r = 34 + rand() * 3;
      trees.push({ x: cx + Math.cos(a) * r, y: Y, z: cz + Math.sin(a) * r, type: 'flower', s: 1.2, rot: 0, tint: flowerTints[k % flowerTints.length] });
    }
  }
  // b21 — Metjit
  {
    const b = B.b21;
    lawnBlock(b);
    A.plaza(F(108, -104), 112, 112, 0.02);
    A.foot(F(108, -104), 112, 112, 0, 0, false);
    A.mosque(F(108, -112, 0), { s: 44 });
    A.fountains.push({ x: 86, y: Y, z: -64, r: 4.5 }, { x: 130, y: Y, z: -64, r: 4.5 });
    A.parkingLot(F(60, -180), 60, 14, { rows: 1 });
    A.foot(F(60, -180), 60, 14, 0, 0, false);
    for (let k = 0; k < 12; k++) {
      tree(56 + k * 9.5, -46, 'arca', 0.9);
      tree(56 + k * 9.5, -164, 'arca', 0.9);
    }
    scatter(b, 40, ['arca', 'pine']);
  }
  // b11 — Iş merkezi
  {
    const b = B.b11;
    A.plaza(F(-102, -102), b.maxX - b.minX - 12, b.maxZ - b.minZ - 12, 0.015);
    A.officeTower(F(-58, -58), { w: 24, d: 24, h: 74, kind: 'glass', crown: 0 });
    A.officeTower(F(-150, -52), { w: 24, d: 22, h: 58, kind: 'office', crown: 1 });
    A.officeTower(F(-52, -150), { w: 22, d: 26, h: 64, kind: 'glass', crown: 1 });
    A.resiTower(F(-150, -150), { w: 40, d: 18, floors: 14, crown: 0 });
    A.shopCenter(F(-102, -102), { w: 40, d: 40, h: 14 });
    A.parkingLot(F(-100, -40), 44, 14);
    A.foot(F(-100, -40), 44, 14, 0, 0, false);
    A.parkingLot(F(-40, -104, Math.PI / 2), 40, 14);
    A.foot(F(-40, -104, Math.PI / 2), 40, 14, 0, 0, false);
    A.fountains.push({ x: -100, y: Y, z: -70, r: 4 });
    A.foot(F(-100, -70), 10, 10, 0, 0, false);
    scatter(b, 26, ['cynar', 'arca']);
  }
  // b01 — Merkezi bazar
  {
    const b = B.b01;
    lawnBlock(b);
    A.bazaar(F(-300, -62, 0));
    A.plaza(F(-300, -28), 100, 22, 0.02);
    A.foot(F(-300, -28), 100, 22, 0, 0, false);
    A.plaza(F(-300, -130), 120, 70, 0.02);
    A.stalls(F(-300, -122), 4, 11, rand);
    A.stalls(F(-365, -122, Math.PI / 2), 3, 5, rand);
    A.carpets(F(-300, -152), 10, rand);
    A.carpets(F(-238, -120, Math.PI / 2), 7, rand);
    A.foot(F(-300, -152), 32, 2, 0, 0, false);
    A.foot(F(-238, -120, Math.PI / 2), 22, 2, 0, 0, false);
    const taxi = A.parkingLot(F(-358, -28), 40, 14, { rows: 1 });
    for (const t of taxi) t.taxi = true;
    A.parkingLot(F(-300, -178), 70, 14);
    A.foot(F(-300, -178), 70, 14, 0, 0, false);
    scatter(b, 18, ['cynar']);
  }
  // b31 — Hususy jaýlar
  {
    const b = B.b31;
    lawnBlock(b, 6.5);
    for (const z of [-152, -80]) A.plaza(F(300, z), 170, 8, 0.02);
    const rows = [[-170, 0], [-134, Math.PI], [-98, 0], [-62, Math.PI], [-30, 0]];
    const roofs = ['roofGreen', 'roofRed', 'roofBlue', 'roofGreen'];
    for (const [z, ry] of rows) {
      for (let k = 0; k < 6; k++) {
        const x = 227 + k * 26.5;
        const f = F(x, z, ry);
        const floors = rand() < 0.35 ? 2 : 1;
        A.lotWall(f, 25, 27, true);
        const hp = toWorld(f, (rand() - 0.5) * 4, -4);
        A.house(F(hp.x, hp.z, ry), { w: 11 + rand() * 3, d: 9 + rand() * 2, floors, roof: roofs[Math.floor(rand() * roofs.length)], lotW: 0 });
        const tp = toWorld(f, (rand() < 0.5 ? -1 : 1) * 8, 8);
        tree(tp.x, tp.z, 'cynar', 0.55 + rand() * 0.2);
        if (rand() < 0.5) { const t2 = toWorld(f, -8, -10); tree(t2.x, t2.z, 'arca', 0.7); }
      }
    }
  }
  // b02 — Hassahana we ýaşaýyş jaýlary
  {
    const b = B.b02;
    lawnBlock(b);
    A.hospital(F(-300, 54, Math.PI));
    A.plaza(F(-300, 26), 40, 14, 0.02);
    A.resiTower(F(-250, 152), { w: 30, d: 18, floors: 12, crown: 1 });
    A.resiTower(F(-350, 152), { w: 30, d: 18, floors: 13, crown: 2 });
    A.parkingLot(F(-300, 110), 60, 14);
    A.foot(F(-300, 110), 60, 14, 0, 0, false);
    scatter(b, 60, ['cynar', 'arca', 'pine']);
  }
  // b32 — Stadion
  {
    const b = B.b32;
    lawnBlock(b);
    A.stadium(F(300, 112, Math.PI), { rx: 70, rz: 50 });
    A.plaza(F(300, 34), 130, 36, 0.02);
    A.foot(F(300, 34), 130, 36, 0, 0, false);
    for (let k = 0; k < 9; k++) A.flag(F(244 + k * 14, 46), 0, 0, 9, 2.4, 1.6);
    A.parkingLot(F(236, 182), 46, 12, { rows: 1 });
    A.parkingLot(F(364, 182), 46, 12, { rows: 1 });
    A.foot(F(236, 182), 46, 12, 0, 0, false);
    A.foot(F(364, 182), 46, 12, 0, 0, false);
    scatter(b, 30, ['arca', 'pine']);
  }
  // b03 — Ýaşaýyş jaýlary
  {
    const b = B.b03;
    lawnBlock(b);
    let k = 0;
    for (const z of [246, 356]) for (const x of [-355, -300, -245]) {
      A.resiTower(F(x, z, z > 300 ? Math.PI : 0), { w: 30, d: 18, floors: 10 + Math.floor(rand() * 7), crown: k++ });
    }
    A.parkingLot(F(-335, 301), 46, 14);
    A.foot(F(-335, 301), 46, 14, 0, 0, false);
    playground(A, F(-258, 301), rand);
    scatter(b, 50, ['cynar', 'arca']);
  }
  // b13 — Ýaşaýyş jaýlary we kiçi seýilgäh
  {
    const b = B.b13;
    lawnBlock(b);
    A.resiTower(F(-150, 250), { w: 34, d: 18, floors: 14, crown: 3 });
    A.resiTower(F(-56, 250), { w: 34, d: 18, floors: 12, crown: 0 });
    A.resiTower(F(-150, 352, Math.PI), { w: 34, d: 18, floors: 13, crown: 2 });
    A.resiTower(F(-56, 352, Math.PI), { w: 34, d: 18, floors: 16, crown: 1 });
    A.plaza(F(-102, 301), 40, 40, 0.02);
    A.fountains.push({ x: -102, y: Y, z: 301, r: 5 });
    A.foot(F(-102, 301), 12, 12, 0, 0, false);
    A.col.circle(-102, 301, 5.3, 'building');
    scatter(b, 60, ['cynar', 'arca', 'pine']);
  }
  // b23 — Mekdep
  {
    const b = B.b23;
    lawnBlock(b);
    A.school(F(165, 300, Math.PI / 2));
    A.sportsField(F(86, 300, Math.PI / 2), 60, 34);
    A.foot(F(86, 300, Math.PI / 2), 60, 34, 0, 0, false);
    A.resiTower(F(46, 240), { w: 30, d: 18, floors: 12, crown: 2 });
    A.resiTower(F(46, 362, Math.PI), { w: 30, d: 18, floors: 12, crown: 3 });
    scatter(b, 45, ['cynar', 'arca']);
  }
  // b33 — Ýaşaýyş zolagy (howly)
  {
    const b = B.b33;
    lawnBlock(b);
    A.lowRise(F(300, 250, Math.PI), { w: 70, d: 14, floors: 5, roof: 'roofGreen' });
    A.lowRise(F(300, 352, 0), { w: 70, d: 14, floors: 5, roof: 'roofBlue' });
    A.lowRise(F(238, 301, -Math.PI / 2), { w: 50, d: 14, floors: 4, roof: 'roofRed' });
    A.lowRise(F(362, 301, Math.PI / 2), { w: 50, d: 14, floors: 4, roof: 'roofGreen' });
    playground(A, F(300, 301), rand);
    A.parkingLot(F(300, 222), 64, 12, { rows: 1 });
    A.foot(F(300, 222), 64, 12, 0, 0, false);
    scatter(b, 40, ['cynar', 'arca']);
  }

  // ---- Awtobus duralgalary ----
  for (const bs of busStops) {
    const p = pointOn(bs.ds, bs.s, bs.ds.surfHalf + 3.4);
    A.busShelter(F(p.x, p.z, bs.ds.heading + Math.PI / 2));
  }

  // ---- Aýlaw: Ahal-teke bedewi we gül halkasy ----
  const rn = nodes.find((n) => n.round);
  out.horse = { x: rn.x, z: rn.z, y: CURB_H + 0.05 };
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    for (const r of [6.2, 7.6, 9.0]) {
      trees.push({ x: rn.x + Math.cos(a + r) * r, y: CURB_H + 0.05, z: rn.z + Math.sin(a + r) * r, type: 'flower', s: 1.0, rot: a, tint: flowerTints[(k + Math.round(r)) % 3] });
    }
  }

  // ---- Şäheriň daş töweregi ----
  const R = CITY_RECT;
  const roadClear = (x, z, m = 14) => !onRoad(x, z, m);
  let k = 0;
  for (let x = R.minX + 30; x <= R.maxX - 20; x += 74) {
    A.resiTower(F(x, R.maxZ + 36, Math.PI), { w: 32, d: 18, floors: 9 + Math.floor(rand() * 8), crown: k++ });
    A.lowRise(F(x + 30, R.maxZ + 96, Math.PI), { w: 44, d: 14, floors: 5, roof: ['roofGreen', 'roofBlue', 'roofRed'][k % 3] });
  }
  for (let z = R.minZ + 40; z <= R.maxZ - 30; z += 72) {
    A.resiTower(F(R.minX - 36, z, -Math.PI / 2), { w: 30, d: 18, floors: 8 + Math.floor(rand() * 6), crown: k++ });
    A.resiTower(F(R.maxX + 36, z + 30, Math.PI / 2), { w: 30, d: 18, floors: 8 + Math.floor(rand() * 6), crown: k++ });
    A.lowRise(F(R.minX - 96, z + 30, -Math.PI / 2), { w: 44, d: 14, floors: 5, roof: 'roofGreen' });
    A.lowRise(F(R.maxX + 96, z, Math.PI / 2), { w: 44, d: 14, floors: 5, roof: 'roofRed' });
  }
  for (let x = R.minX + 14; x <= R.maxX - 14; x += 28) {
    if (!roadClear(x, R.minZ - 34, 18)) continue;
    const f = F(x, R.minZ - 34, 0, 0);
    A.lotWall(f, 25, 27, true);
    A.house(F(x, R.minZ - 38, 0, 0), { w: 11, d: 9, floors: rand() < 0.3 ? 2 : 1, roof: ['roofGreen', 'roofRed', 'roofBlue'][Math.floor(rand() * 3)], lotW: 0 });
  }
  // ýaşyl guşak
  for (let n = 0, tries = 0; n < 900 && tries < 9000; tries++) {
    const x = -540 + rand() * 1080, z = -280 + rand() * 840;
    if (x > R.minX - 8 && x < R.maxX + 8 && z > R.minZ - 8 && z < R.maxZ + 8) continue;
    if (!roadClear(x, z, 6) || !A.free(x, z, 4)) continue;
    tree(x, z, ['cynar', 'arca', 'pine', 'arca'][n % 4], 0.8 + rand() * 0.5, -0.1);
    n++;
  }

  // ---- Awtoýol we çöl ----
  A.cityGate(F(0, -292, 0, 0), 2 * 10.7 + 1.2);
  A.gasStation(F(-42, -432, Math.PI / 2, 0));
  A.add('lot', rectCap(-27, -446, -10.7, -418), F(0, 0, 0, 0.01));
  A.policePost(F(28, -346, -Math.PI / 2, 0));
  out.billboards.push(
    A.billboard(F(-27, -486, Math.PI, 0), 0),
    A.billboard(F(27, -262, 0, 0), 1),
    A.billboard(F(-380, 22, Math.PI, Y), 2),
    A.billboard(F(380, -22, 0, Y), 3),
    A.billboard(F(-120, -575, Math.PI, 0), 4),
  );
  for (let n = 0, tries = 0; n < 420 && tries < 6000; tries++) {
    const a = rand() * Math.PI * 2, r = 330 + rand() * 900;
    const x = Math.cos(a) * r * 1.3, z = Math.sin(a) * r - 150;
    if (x > -560 && x < 560 && z > -290 && z < 560) continue;
    if (!roadClear(x, z, 7) || !A.free(x, z, 4)) continue;
    tree(x, z, 'saxaul', 0.7 + rand() * 0.8, groundHeight(x, z) - 0.05);
    n++;
  }
  for (const [x0, z0, n] of [[-210, -612, 5], [180, -518, 4], [-430, -470, 3]]) {
    for (let i = 0; i < n; i++) {
      const x = x0 + (rand() - 0.5) * 50, z = z0 + (rand() - 0.5) * 20;
      out.camels.push({ x, z, y: groundHeight(x, z), ry: rand() * 6.28, s: 1 + rand() * 0.15 });
      A.col.circle(x, z, 1.2, 'animal');
    }
  }
  for (let x = -390; x <= 390; x += 52) {
    out.power.push({ x, z: -541, y: groundHeight(x, -541), ry: Math.PI / 2 });
  }
  for (const p of out.power) A.col.circle(p.x, p.z, 0.3, 'pole');
  return out;
}

// ---------------------------------------------------------------------------------

function cylGeoCompat(r0, r1, h) {
  return cylGeo(r0, r1, h, 12);
}
function sphereCompat(r, y) {
  return new THREE.SphereGeometry(r, 12, 10).translate(0, y, 0);
}
function rectCap(minX, minZ, maxX, maxZ) {
  return capGeo([[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]], 0, 8);
}

/** Çagalar meýdançasy: reňkli oýun enjamlary */
function playground(A, f, rand) {
  A.add('track', capGeo([[-14, -12], [14, -12], [14, 12], [-14, 12]], 0.025, 4), f);
  const parts = [
    [boxGeo(3, 0.15, 3, -7, 1.6, -4), 0xe53950], [boxGeo(0.15, 1.6, 0.15, -8.4, 0, -5.4), 0xffc928],
    [boxGeo(0.15, 1.6, 0.15, -5.6, 0, -2.6), 0xffc928], [boxGeo(0.15, 1.6, 0.15, -8.4, 0, -2.6), 0xffc928], [boxGeo(0.15, 1.6, 0.15, -5.6, 0, -5.4), 0xffc928],
    [boxGeo(1, 0.1, 4, -7, 0.8, 0.2).rotateX(0), 0x1d8fd8],
    [boxGeo(4.4, 0.15, 0.15, 6, 2.4, -4), 0x1d8f4e], [boxGeo(0.15, 2.4, 0.15, 3.9, 0, -4), 0x1d8f4e], [boxGeo(0.15, 2.4, 0.15, 8.1, 0, -4), 0x1d8f4e],
    [boxGeo(0.6, 0.08, 0.3, 5, 0.6, -4), 0x333333], [boxGeo(0.6, 0.08, 0.3, 7, 0.6, -4), 0x333333],
    [cylGeo(2.4, 2.4, 0.2, 16, 0, 0.3, 5), 0xff8a1c], [cylGeo(0.1, 0.1, 1.2, 6, 0, 0.3, 5), 0x888888],
    [boxGeo(5, 0.4, 5, -7, 0, 7), 0xd8b783],
  ];
  for (const [g, c] of parts) A.add('vc', colorize(g, c), f);
  for (const [x, z, ry] of [[-12, -10, 0], [12, -10, 0], [-12, 10, Math.PI], [12, 10, Math.PI]]) {
    const p = toWorld(f, x, z);
    A.bench({ x: p.x, y: f.y + 0.02, z: p.z, ry: (f.ry || 0) + ry });
  }
  A.foot(f, 28, 24, 0, 0, false);
  void rand;
}
