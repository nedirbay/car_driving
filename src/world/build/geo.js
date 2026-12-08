// Geometriýa kömekçileri we birleşdiriji: şäheriň müňlerçe bölegi material we
// giňişlik öýjügi boýunça birleşdirilip, az sanly çyzgy çagyryşy bilen çyzylýar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv'];

function normalize(g, withColor) {
  let geo = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(geo.attributes)) {
    if (!KEEP.includes(name) && !(withColor && name === 'color')) geo.deleteAttribute(name);
  }
  const n = geo.attributes.position.count;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  if (withColor && !geo.attributes.color) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  }
  geo.clearGroups();
  return geo;
}

/**
 * Merger: add(materialKey, geometry) — geometriýa dünýä koordinatlarynda bolmaly.
 * build(scene, materials) — her material we 160 m öýjük üçin bir mesh.
 */
export class Merger {
  constructor(cell = 160) {
    this.cell = cell;
    this.groups = new Map();
  }

  add(key, geo) {
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    const cx = Math.floor((b.min.x + b.max.x) / 2 / this.cell);
    const cz = Math.floor((b.min.z + b.max.z) / 2 / this.cell);
    const k = `${key}|${cx},${cz}`;
    if (!this.groups.has(k)) this.groups.set(k, { key, list: [] });
    this.groups.get(k).list.push(geo);
    return geo;
  }

  /** Ýerli geometriýany (x, z, burç) ýerleşdirip goşmak */
  place(key, geo, x, y, z, ry = 0, s = 1) {
    const g = geo.clone();
    if (s !== 1) g.scale(s, s, s);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return this.add(key, g);
  }

  build(scene, materials, { cast = true, receive = true, noShadow = [] } = {}) {
    const meshes = [];
    for (const { key, list } of this.groups.values()) {
      const mat = materials[key];
      if (!mat) throw new Error(`Material ýok: ${key}`);
      const withColor = !!mat.vertexColors;
      const geo = mergeGeometries(list.map((g) => normalize(g, withColor)));
      if (!geo) continue;
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast && !noShadow.includes(key);
      mesh.receiveShadow = receive;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      scene.add(mesh);
      meshes.push(mesh);
    }
    this.groups.clear();
    return meshes;
  }
}

// ---------------- Esasy şekiller ----------------

/** Ýerli ölçegdäki guty (merkez aşakda) */
export function boxGeo(w, h, d, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

export function cylGeo(rTop, rBot, h, seg = 12, x = 0, y = 0, z = 0, open = false) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open);
  g.translate(x, y + h / 2, z);
  return g;
}

/** Ýarym şar (gümmez) */
export function domeGeo(r, x = 0, y = 0, z = 0, seg = 24, stretch = 1) {
  const g = new THREE.SphereGeometry(r, seg, Math.ceil(seg / 2), 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, stretch, 1);
  g.translate(x, y, z);
  return g;
}

/** Sogan görnüşli gümmez (lathe) */
export function onionDomeGeo(r, h, x = 0, y = 0, z = 0, seg = 20) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const rr = r * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t * 0.25) + (t > 0.85 ? 0 : 0);
    pts.push(new THREE.Vector2(Math.max(0.001, t < 0.5 ? r * (0.85 + Math.sin(t * Math.PI) * 0.15) : rr), t * h));
  }
  pts.push(new THREE.Vector2(0.001, h));
  const g = new THREE.LatheGeometry(pts, seg);
  g.translate(x, y, z);
  return g;
}

/**
 * Köpburçluk esasly diwarlar. pts: [[x, z], ...]; UV: u = perimetr / uScale, v = beýiklik / vScale.
 * Normalar daşyna gönükdirilýär.
 */
export function prismWalls(pts, y0, y1, uScale = 1, vScale = 1, closed = true, inward = false) {
  let cx = 0, cz = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= pts.length; cz /= pts.length;
  const pos = [], nor = [], uv = [];
  let u = 0;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    let a = pts[i], b = pts[(i + 1) % pts.length];
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const len = Math.hypot(ex, ez);
    if (len < 1e-4) continue;
    let nx = ez / len, nz = -ex / len;
    const mx = (a[0] + b[0]) / 2 - cx, mz = (a[1] + b[1]) / 2 - cz;
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    if (inward) { nx = -nx; nz = -nz; }
    // daşyndan seredeniňde çepden saga: r = up × n = (nz, 0, -nx)
    if (ex * nz + ez * -nx < 0) [a, b] = [b, a];
    const u0 = u / uScale, u1 = (u + len) / uScale;
    const v0 = y0 / vScale, v1 = y1 / vScale;
    const A = [a[0], y0, a[1]], B = [b[0], y0, b[1]], C = [b[0], y1, b[1]], Dd = [a[0], y1, a[1]];
    pos.push(...A, ...B, ...C, ...A, ...C, ...Dd);
    for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    u += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Köpburçlugyň gorizontal ýüzi (ýokary seredýän); UV — metr / uvScale */
export function capGeo(pts, y, uvScale = 1, down = false) {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2);
  if (down) {
    g.rotateX(Math.PI);
    g.scale(1, 1, -1);
  }
  g.translate(0, y, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uvScale, p.getZ(i) / uvScale);
  return g;
}

/** Shape (deşikli bolup biler) — gorizontal ýüz; Shape nokatlary (x, -z) */
export function shapeCap(shape, y, uvScale = 1) {
  const g = new THREE.ShapeGeometry(shape, 6);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uvScale, p.getZ(i) / uvScale);
  return g;
}

/** Gönüburçluk: [[x,z]...] merkezden w×d, burç bilen */
export function rectPts(cx, cz, w, d, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]);
}

/** Tegelek/köpburçluk nokatlary */
export function polyPts(cx, cz, r, n, rot = 0, rz = r) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * rz]);
  }
  return pts;
}

/** Tegelek burçly gönüburçluk (Shape üçin nokatlar) */
export function roundedRectPts(minX, minZ, maxX, maxZ, r, seg = 5) {
  const pts = [];
  const corner = (cx, cz, a0) => {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  corner(maxX - r, minZ + r, -Math.PI / 2);
  corner(maxX - r, maxZ - r, 0);
  corner(minX + r, maxZ - r, Math.PI / 2);
  corner(minX + r, minZ + r, Math.PI);
  return pts;
}

/** Tekiz dörtburçluk (ýeriň üstünde, ýokary seredýän) */
export function flatQuad(p0, p1, p2, p3, y, uv = null) {
  const pts = [p0, p1, p2, p3];
  // ýokardan seredeniňde sagat diline garşy bolmaly (normal +Y)
  const area = (p1.x - p0.x) * (p2.z - p0.z) - (p1.z - p0.z) * (p2.x - p0.x);
  const order = area < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const pos = [], nor = [], uvs = [];
  const U = uv ?? [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const i of order) {
    pos.push(pts[i].x, y, pts[i].z);
    nor.push(0, 1, 0);
    uvs.push(U[i][0], U[i][1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

/** Wertikal tekiz (tagta, baýdak): merkez aşakda, ýüzi +Z */
export function planeGeo(w, h, x = 0, y = 0, z = 0, ry = 0, both = false) {
  const g = new THREE.PlaneGeometry(w, h);
  g.translate(0, h / 2, 0);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  if (!both) return g;
  const back = g.clone();
  const idx = back.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const n = back.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return mergeGeometries([g, back]);
}

/** Sekiz burçly ýyldyz (Oguz han ýyldyzy) — tekiz basylan */
export function starGeo(r, depth = 0.3, points = 8, inner = 0.72) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? r * inner : r;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Geometriýa reňk atributyny bermek (vertexColors materiallary üçin) */
export function colorize(g, hex) {
  const c = new THREE.Color(hex);
  const geo = g.index ? g.toNonIndexed() : g;
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

/** Birnäçe reňkli bölekden bir geometriýa (instancing üçin) */
export function mergeColored(parts) {
  return mergeGeometries(parts.map(([g, hex]) => {
    const c = colorize(g, hex);
    for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'color'].includes(k)) c.deleteAttribute(k);
    return c;
  }));
}
