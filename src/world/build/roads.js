// Ýollaryň 3D gurluşy: asfalt, kwartallaryň beýik pyýada ýodalary (bordýur bilen),
// orta bölüjiler, aýlawyň adasy, ýol bellikleri (çyzyklar, zebra, oklar, durmak çyzyklary),
// ýasama gedir we ýol işleriniň päsgelçilikleri.
import * as THREE from 'three';
import {
  nodes, segments, dsegs, blocks, CITY_RECT, FILLET, pointOn, allowedExits, maneuverOf, nodeMap,
} from '../network.js';
import { zones, crosswalks, roadworks, bumps } from '../regulation.js';
import { Merger, flatQuad, prismWalls, capGeo, roundedRectPts, cylGeo, boxGeo, mergeColored } from './geo.js';
import {
  asphaltTexture, pavingTexture, grassTexture, gravelTexture, arrowAtlas, ARROW_KINDS, bumpTexture, barrierTexture, sandTexture,
} from '../textures.js';

export const CURB_H = 0.15;
const MARK_Y = 0.014;

export function roadMaterials() {
  const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  return {
    asphalt: new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.92, metalness: 0 }),
    paving: new THREE.MeshStandardMaterial({ map: pavingTexture(), roughness: 0.85 }),
    curb: new THREE.MeshStandardMaterial({ color: 0xdcdcd6, roughness: 0.75 }),
    grass: new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95 }),
    gravel: new THREE.MeshStandardMaterial({ map: gravelTexture(), roughness: 0.95 }),
    sand: new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf0f0ea, roughness: 0.65, ...off }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf0bb22, roughness: 0.65, ...off }),
    arrows: new THREE.MeshStandardMaterial({ map: arrowAtlas().texture, alphaTest: 0.5, roughness: 0.65, ...off }),
    bump: new THREE.MeshStandardMaterial({ map: bumpTexture(), roughness: 0.6 }),
    barrier: new THREE.MeshStandardMaterial({ map: barrierTexture(), roughness: 0.6 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.85 }),
  };
}

/** Dünýä koordinatlaryndan UV (metr / k) */
function worldUV(g, k) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / k, p.getZ(i) / k);
  return g;
}

function rectGeo(minX, minZ, maxX, maxZ, y, k) {
  const g = flatQuad({ x: minX, z: minZ }, { x: maxX, z: minZ }, { x: maxX, z: maxZ }, { x: minX, z: maxZ }, y);
  return worldUV(g, k);
}

/** Bölegiň boýunça dörtburçluk (s0..s1, lat0..lat1) */
function bandGeo(ds, s0, s1, lat0, lat1, y, k = null) {
  const g = flatQuad(pointOn(ds, s0, lat0), pointOn(ds, s1, lat0), pointOn(ds, s1, lat1), pointOn(ds, s0, lat1), y);
  return k ? worldUV(g, k) : g;
}

// ---------------------------------------------------------------------------------
export function buildRoads(scene, col) {
  const M = new Merger(200);
  const mats = { ...roadMaterials(), ...extraRoadMaterials() };

  // ---- Şäheriň asfalt meýdany ----
  M.add('asphalt', rectGeo(CITY_RECT.minX - 1, CITY_RECT.minZ - 1, CITY_RECT.maxX + 1, CITY_RECT.maxZ + 1, 0, 8));

  // ---- Şäherden daşarky ýollar ----
  for (const seg of segments.filter((s) => s.rural)) {
    const f = seg.f;
    M.add('asphalt', bandGeo(f, -0.5, f.length + 0.5, -seg.half, seg.half, 0, 8));
    M.add('gravel', bandGeo(f, -0.5, f.length + 0.5, seg.half, seg.surfHalf + 0.6, -0.01, 3));
    M.add('gravel', bandGeo(f, -0.5, f.length + 0.5, -seg.surfHalf - 0.6, -seg.half, -0.01, 3));
    if (seg.median) {
      M.add('gravel', bandGeo(f, 0, f.length, -seg.median / 2 + 0.25, seg.median / 2 - 0.25, 0.006, 3));
      // beton bölüji
      const g = new THREE.BoxGeometry(0.5, 0.8, f.length);
      g.translate(0, 0.4, 0);
      g.rotateY(f.heading);
      const mid = pointOn(f, f.length / 2, 0);
      g.translate(mid.x, 0, mid.z);
      M.add('concrete', g);
      const a = pointOn(f, 0, 0), b = pointOn(f, f.length, 0);
      col.box(Math.min(a.x, b.x) - 0.25, Math.min(a.z, b.z) - 0.25, Math.max(a.x, b.x) + 0.25, Math.max(a.z, b.z) + 0.25);
    }
  }
  for (const n of nodes.filter((x) => !x.city)) {
    M.add('asphalt', rectGeo(n.x - n.hx, n.z - n.hz, n.x + n.hx, n.z + n.hz, 0.001, 8));
  }

  // ---- Kwartallar (pyýada ýodasy + bordýur) ----
  for (const b of blocks) {
    const pts = blockOutline(b);
    M.add('paving', capGeo(pts, CURB_H, 4));
    M.add('curb', prismWalls(pts, -0.02, CURB_H, 1, 1));
    b.outline = pts;
  }
  // Şäheriň daş töweregindäki pyýada ýodasy
  const R = CITY_RECT, SW = 6;
  const southGaps = segments.filter((s) => s.rural && !s.horizontal).map((s) => [nodeMap.get(s.a).x, s.surfHalf + 0.6]);
  const strips = [
    [R.minX - SW, R.maxZ, R.maxX + SW, R.maxZ + SW],
    [R.minX - SW, R.minZ, R.minX, R.maxZ],
    [R.maxX, R.minZ, R.maxX + SW, R.maxZ],
  ];
  let x0 = R.minX - SW;
  for (const [gx, gh] of southGaps.sort((a, b) => a[0] - b[0])) {
    if (gx - gh > x0) strips.push([x0, R.minZ - SW, gx - gh, R.minZ]);
    x0 = gx + gh;
  }
  strips.push([x0, R.minZ - SW, R.maxX + SW, R.minZ]);
  for (const [a, b, c, d] of strips) {
    const pts = [[a, b], [c, b], [c, d], [a, d]];
    M.add('paving', capGeo(pts, CURB_H, 4));
    M.add('curb', prismWalls(pts, -0.02, CURB_H));
  }

  // ---- Orta bölüjiler (şaýollar) ----
  for (const seg of segments.filter((s) => s.median && !s.rural)) {
    const f = seg.f;
    const cuts = crosswalks.filter((c) => c.seg === seg).map((c) => (c.ds === f ? c.s : f.length - c.s));
    const parts = [];
    let s0 = 1.5;
    for (const c of cuts.sort((a, b) => a - b)) {
      parts.push([s0, c - 2.4]);
      s0 = c + 2.4;
    }
    parts.push([s0, f.length - 1.5]);
    const h = seg.median / 2;
    for (const [a, b] of parts) {
      const p = [pointOn(f, a, -h), pointOn(f, b, -h), pointOn(f, b, h), pointOn(f, a, h)].map((q) => [q.x, q.z]);
      M.add('grass', capGeo(p, CURB_H + 0.02, 10));
      M.add('curb', prismWalls(p, -0.02, CURB_H + 0.02));
      const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
      col.box(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), 'curb');
    }
    seg.medianParts = parts;
  }

  // ---- Aýlawyň adasy ----
  for (const n of nodes.filter((x) => x.round)) {
    const ring = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ring.push([n.x + Math.cos(a) * n.Rin, n.z + Math.sin(a) * n.Rin]);
    }
    M.add('grass', capGeo(ring, CURB_H + 0.05, 10));
    M.add('curb', prismWalls(ring, -0.02, CURB_H + 0.05, 0.6));
    col.circle(n.x, n.z, n.Rin, 'curb');
    // daşky gyradaky ak-gara bordýur bellik
    for (let i = 0; i < 48; i += 2) {
      const a0 = (i / 48) * Math.PI * 2, a1 = ((i + 1) / 48) * Math.PI * 2;
      const r0 = n.Rin + 0.02, r1 = n.Rin + 0.5;
      M.add('white', flatQuad(
        { x: n.x + Math.cos(a0) * r0, z: n.z + Math.sin(a0) * r0 }, { x: n.x + Math.cos(a1) * r0, z: n.z + Math.sin(a1) * r0 },
        { x: n.x + Math.cos(a1) * r1, z: n.z + Math.sin(a1) * r1 }, { x: n.x + Math.cos(a0) * r1, z: n.z + Math.sin(a0) * r1 }, MARK_Y,
      ));
    }
  }

  buildMarkings(M);
  buildBumps(M);
  buildRoadworks(M, col);

  return M.build(scene, mats, { noShadow: ['asphalt', 'paving', 'grass', 'gravel', 'white', 'yellow', 'arrows', 'sand'] });
}

/** Kwartalyň daş çyzygy: tegelek burçlar, aýlawyň ýanynda ýaý. inset — içe süýşürmek */
export function blockOutline(b, inset = 0) {
  const r = Math.max(0.5, FILLET - inset);
  const pts = [];
  const minX = b.minX + inset, maxX = b.maxX - inset, minZ = b.minZ + inset, maxZ = b.maxZ - inset;
  const cornerDefs = [
    [maxX, minZ, b.corners[1], -Math.PI / 2, [-1, 1]],
    [maxX, maxZ, b.corners[2], 0, [-1, -1]],
    [minX, maxZ, b.corners[3], Math.PI / 2, [1, -1]],
    [minX, minZ, b.corners[0], Math.PI, [1, 1]],
  ];
  for (const [cx, cz, node, a0, [sx, sz]] of cornerDefs) {
    if (node.round) {
      const Rr = node.R + 0.4 + inset;
      // girýän gyra (öňki burçdan gelýän) we çykýan gyra
      const onZEdge = { x: node.x + Math.sign(cx - node.x) * Math.sqrt(Math.max(0, Rr * Rr - (cz - node.z) ** 2)), z: cz };
      const onXEdge = { x: cx, z: node.z + Math.sign(cz - node.z) * Math.sqrt(Math.max(0, Rr * Rr - (cx - node.x) ** 2)) };
      // roundedRectPts tertibi: aşaky/ýokarky gyradan gapdal gyra, ýa-da tersine
      const first = a0 === -Math.PI / 2 || a0 === Math.PI / 2 ? onZEdge : onXEdge;
      const last = first === onZEdge ? onXEdge : onZEdge;
      let a1 = Math.atan2(first.z - node.z, first.x - node.x);
      let a2 = Math.atan2(last.z - node.z, last.x - node.x);
      while (a2 - a1 > Math.PI) a2 -= Math.PI * 2;
      while (a1 - a2 > Math.PI) a2 += Math.PI * 2;
      for (let i = 0; i <= 10; i++) {
        const a = a1 + ((a2 - a1) * i) / 10;
        pts.push([node.x + Math.cos(a) * Rr, node.z + Math.sin(a) * Rr]);
      }
      continue;
    }
    const ccx = cx + sx * r, ccz = cz + sz * r;
    for (let i = 0; i <= 5; i++) {
      const a = a0 + (i / 5) * (Math.PI / 2);
      pts.push([ccx + Math.cos(a) * r, ccz + Math.sin(a) * r]);
    }
  }
  return pts;
}

// ---------------------------------------------------------------------------------
// Ýol bellikleri
// ---------------------------------------------------------------------------------
function mergeIntervals(list) {
  const s = list.filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const iv of s) {
    if (out.length && iv[0] <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], iv[1]);
    else out.push([...iv]);
  }
  return out;
}

function complement(ivs, a, b) {
  const out = [];
  let cur = a;
  for (const [x, y] of ivs) {
    if (x > cur) out.push([cur, Math.min(x, b)]);
    cur = Math.max(cur, y);
  }
  if (cur < b) out.push([cur, b]);
  return out.filter(([x, y]) => y - x > 0.5);
}

function buildMarkings(M) {
  const line = (ds, s0, s1, lat, w, key = 'white') => {
    if (s1 - s0 > 0.05) M.add(key, bandGeo(ds, s0, s1, lat - w / 2, lat + w / 2, MARK_Y));
  };
  const dashed = (ds, s0, s1, lat, w, dash, gap, key = 'white') => {
    for (let s = s0; s < s1; s += dash + gap) line(ds, s, Math.min(s + dash, s1), lat, w, key);
  };
  /** s aralyklary: zebra ýerlerini aýyrmak */
  const zebraCuts = (seg, f) => crosswalks.filter((c) => c.seg === seg).map((c) => {
    const s = c.ds === f ? c.s : f.length - c.s;
    return [s - 2.3, s + 2.3];
  });
  const draw = (ds, ranges, lat, w, solid, dash = 3, gap = 6) => {
    for (const [a, b] of ranges) {
      if (solid) line(ds, a, b, lat, w);
      else dashed(ds, a, b, lat, w, dash, gap);
    }
  };
  const drawLine = (f, seg, solidIvs, lat, w, dash, gap) => {
    const cuts = mergeIntervals(zebraCuts(seg, f));
    const all = complement(cuts, 0, f.length);
    const solids = mergeIntervals(solidIvs);
    for (const [a, b] of all) {
      const sub = solids.map(([x, y]) => [Math.max(a, x), Math.min(b, y)]).filter(([x, y]) => y > x);
      draw(f, sub, lat, w, true);
      draw(f, complement(sub, a, b), lat, w, false, dash, gap);
    }
  };

  for (const seg of segments) {
    const f = seg.f, r = seg.r, L = f.length;
    const toF = (z) => (z.ds === f ? [z.s0, z.s1] : [L - z.s1, L - z.s0]);
    if (seg.type === 'street' || seg.type === 'rural') {
      // orta çyzyk: çatryk golaýynda we ozup geçmek gadagan ýerde dowamly
      const solid = [[0, 18], [L - 18, L]];
      for (const z of zones) if (z.type === 'no_overtaking' && z.ds.seg === seg) solid.push(toF(z));
      for (const c of crosswalks) if (c.seg === seg) { const s = c.ds === f ? c.s : L - c.s; solid.push([s - 14, s + 14]); }
      if (seg.rural) {
        // egrem-bugram ýollarda howply öwrüm öňünde
        solid.push([L - 90, L]);
        solid.push([0, 60]);
      }
      drawLine(f, seg, solid, 0, 0.14, seg.rural ? 4 : 3, seg.rural ? 8 : 6);
    }
    // birmeňzeş ugurdaky zolaklaryň arasy
    for (const ds of [f, r]) {
      if (ds.noEntry || ds.lanes.length < 2) continue;
      const lat = (ds.lanes[0] + ds.lanes[1]) / 2;
      const Ld = ds.length;
      const solid = seg.rural ? [] : [[Ld - 24, Ld]];
      const dsCuts = crosswalks.filter((c) => c.seg === seg).map((c) => (c.ds === ds ? c.s : Ld - c.s));
      for (const s of dsCuts) solid.push([s - 12, s + 6]);
      const cuts = mergeIntervals(dsCuts.map((s) => [s - 2.3, s + 2.3]));
      for (const [a, b] of complement(cuts, 0, Ld)) {
        const sub = mergeIntervals(solid).map(([x, y]) => [Math.max(a, x), Math.min(b, y)]).filter(([x, y]) => y > x);
        draw(ds, sub, lat, 0.13, true);
        draw(ds, complement(sub, a, b), lat, 0.13, false, seg.rural ? 4 : 3, seg.rural ? 8 : 6);
      }
    }
    // gyra çyzyklary (şäherden daşarda)
    if (seg.rural) {
      for (const ds of [f, r]) {
        if (ds.noEntry) continue;
        line(ds, 0, ds.length, ds.half - 0.12, 0.15);
        if (seg.median) line(ds, 0, ds.length, seg.median / 2 + 0.12, 0.15);
      }
    }
  }

  // ---- Durmak çyzyklary we "ýol ber" üçburçluklary ----
  for (const ds of dsegs) {
    if (ds.noEntry) continue;
    const ctl = ds.approach.control;
    const inner = ds.median ? ds.median / 2 : ds.reverse.noEntry ? -ds.half : 0;
    const s = ds.approach.stopS ?? ds.length - 2;
    if (ctl === 'light' || ctl === 'stop') {
      line(ds, s - 0.4, s, (inner + ds.half) / 2, ds.half - inner - 0.1);
    } else if (ctl === 'yield' || ctl === 'round') {
      for (let l = inner + 0.3; l < ds.half - 0.4; l += 1.0) {
        const a = pointOn(ds, s - 0.8, l), b = pointOn(ds, s - 0.8, l + 0.6), c = pointOn(ds, s, l + 0.3);
        M.add('white', flatQuad(a, b, c, c, MARK_Y));
      }
    }
    // zolak oklary
    if ((ctl !== 'none' || ds.lanes.length > 1) && ds.length > 60 && !ds.toNode.round) {
      const exits = allowedExits(ds).map((o) => maneuverOf(ds, o));
      const n = ds.lanes.length;
      ds.lanes.forEach((lat, i) => {
        let set = exits.filter((m) => {
          if (n === 1) return true;
          if (m === 'left') return i === 0;
          if (m === 'right') return i === n - 1;
          return true;
        });
        if (!set.length) set = exits;
        const kind = ['S', 'L', 'R'].filter((k) => set.includes({ S: 'straight', L: 'left', R: 'right' }[k])).join('');
        // ARROW_KINDS tertibi: S L R SL SR LR SLR
        const norm = kind.length === 2 && kind === 'LS' ? 'SL' : kind;
        const idx = ARROW_KINDS.indexOf(norm);
        if (idx < 0) return;
        for (const sa of ds.length > 150 ? [ds.length - 16, ds.length - 50] : [ds.length - 16]) {
          arrow(M, ds, sa, lat, idx);
        }
      });
    }
  }

  // ---- Pyýada geçelgeleri (zebra) ----
  for (const cw of crosswalks) {
    const ds = cw.ds, h = cw.half, m = cw.median ? cw.median / 2 : 0;
    for (let l = -h + 0.3; l < h - 0.4; l += 1.0) {
      if (m && Math.abs(l + 0.25) < m) continue;
      line(ds, cw.s - 2, cw.s + 2, l + 0.25, 0.5);
    }
  }

  // ---- Durmak gadagan: sary çyzyk ----
  for (const z of zones) {
    if (z.type === 'no_stopping') line(z.ds, z.s0, z.s1, z.ds.half - 0.2, 0.12, 'yellow');
  }
}

function arrow(M, ds, s, lat, idx) {
  const n = ARROW_KINDS.length;
  const w = 1.3, L = 5;
  const g = flatQuad(
    pointOn(ds, s - L / 2, lat - w / 2), pointOn(ds, s - L / 2, lat + w / 2),
    pointOn(ds, s + L / 2, lat + w / 2), pointOn(ds, s + L / 2, lat - w / 2), MARK_Y + 0.002,
    [[idx / n, 0], [(idx + 1) / n, 0], [(idx + 1) / n, 1], [idx / n, 1]],
  );
  M.add('arrows', g);
}

// ---------------------------------------------------------------------------------
function buildBumps(M) {
  for (const b of bumps) {
    const ds = b.ds;
    const w = ds.surfHalf * 2 - 0.4;
    const g = new THREE.CylinderGeometry(0.45, 0.45, w, 16, 1, false, 0, Math.PI);
    g.scale(1, 1, 1);
    g.rotateZ(Math.PI / 2);
    g.scale(1, 0.12 / 0.45, 1);
    // UV: zolaklar ini boýunça
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.2, uv.getY(i));
    g.rotateY(ds.heading);
    const c = pointOn(ds, b.s, 0);
    g.translate(c.x, 0, c.z);
    M.add('bump', g);
  }
}

function buildRoadworks(M, col) {
  for (const rw of roadworks) {
    const ds = rw.ds;
    const lane = ds.lanes[rw.lane];
    const edge = lane - ds.laneW / 2;            // ýapyk zolagyň içki gyrasy
    const outer = ds.half - 0.3;
    // konuslar: kiçelýän (taper) we zolagyň gyrasy boýunça
    const cones = [];
    for (let s = rw.s0 - 18; s <= rw.s1 + 4; s += 3) {
      const t = Math.min(1, Math.max(0, (s - (rw.s0 - 18)) / 18));
      const lat = outer + (edge - outer) * t;
      cones.push(pointOn(ds, s, lat));
    }
    const coneGeo = mergeColored([
      [cylGeo(0.04, 0.2, 0.7, 10), 0xff5a14],
      [cylGeo(0.13, 0.16, 0.14, 10, 0, 0.3), 0xffffff],
      [boxGeo(0.42, 0.04, 0.42), 0x222222],
    ]);
    for (const p of cones) {
      const g = coneGeo.clone();
      g.translate(p.x, 0, p.z);
      M.add('cone', g);
    }
    // päsgelçilik tagtalary
    for (const s of [rw.s0 - 1, rw.s1 + 1]) {
      const c = pointOn(ds, s, (edge + outer) / 2);
      const w = outer - edge;
      const board = new THREE.BoxGeometry(w, 0.32, 0.06);
      board.translate(0, 0.75, 0);
      board.rotateY(ds.heading + Math.PI);
      board.translate(c.x, 0, c.z);
      // UV: zolaklar
      const p = board.attributes.uv;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * w * 1.2);
      M.add('barrier', board);
      for (const o of [-w / 2 + 0.1, w / 2 - 0.1]) {
        const q = pointOn(ds, s, (edge + outer) / 2 + o);
        M.add('concrete', boxGeo(0.06, 0.9, 0.06, q.x, 0, q.z));
      }
    }
    // gum üýşmegi we gazylan ýer
    const sp = pointOn(ds, (rw.s0 + rw.s1) / 2 + 10, (edge + outer) / 2);
    M.add('sandpile', cylGeo(0.2, 2.2, 1.4, 12, sp.x, 0, sp.z));
    M.add('pit', bandGeo(ds, rw.s0 + 8, rw.s0 + 26, edge + 0.6, outer - 0.4, 0.008));
    // çaknyşma: ýapyk ýer
    const a = pointOn(ds, rw.s0 - 1, edge), b = pointOn(ds, rw.s1 + 1, outer);
    col.box(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z), 'barrier');
  }
}

export function extraRoadMaterials() {
  return {
    cone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    sandpile: new THREE.MeshStandardMaterial({ map: sandTexture(), color: 0xc9a46c, roughness: 1 }),
    pit: new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  };
}
