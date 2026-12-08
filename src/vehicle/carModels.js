// Döwrebap ulaglaryň prosedur modelleri: sedan, ýolagçy SUV, krossower, hetçbek, sport kupe,
// şeýle hem AI üçin taksi we şäher awtobusy. Kuzowyň gapdal şekili tegelek gyralar bilen
// basylyp (extrude) ýasalýar, aýna kabinasy ýokarlygyna daralýar.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Model parametrleri (metr). z — öňe (+L/2 öňki bamper), y — ýokary.
 * zWs — öňki aýnanyň esasy, zRoofF/zRoofR — üçegiň öňi/yzy, zRw — yzky aýnanyň esasy.
 */
export const CAR_MODELS = [
  {
    id: 'sedan', L: 4.88, W: 1.84, cl: 0.17, wheelR: 0.345, tyreW: 0.235, wb: 2.83, fo: 0.98,
    hf: 0.80, belt: 0.99, zWs: 0.78, zRoofF: -0.02, roofY: 1.44, zRoofR: -0.98, zRw: -1.68, ht: 1.0,
    taper: 0.17, physics: { maxSpeed: 55, accel: 4.4, steer: 0.6, brake: 9.6 }, stats: [4, 3, 4], seats: 5,
  },
  {
    id: 'suv', L: 4.95, W: 1.98, cl: 0.24, wheelR: 0.41, tyreW: 0.27, wb: 2.85, fo: 0.95,
    hf: 1.06, belt: 1.22, zWs: 0.98, zRoofF: 0.25, roofY: 1.9, zRoofR: -2.12, zRw: -2.36, ht: 1.22,
    taper: 0.1, rails: true, physics: { maxSpeed: 50, accel: 3.7, steer: 0.55, brake: 8.8 }, stats: [3, 2, 3], seats: 7,
  },
  {
    id: 'crossover', L: 4.55, W: 1.87, cl: 0.2, wheelR: 0.37, tyreW: 0.24, wb: 2.7, fo: 0.92,
    hf: 0.92, belt: 1.08, zWs: 0.86, zRoofF: 0.06, roofY: 1.66, zRoofR: -1.62, zRw: -2.08, ht: 1.08,
    taper: 0.13, rails: true, physics: { maxSpeed: 52, accel: 4.1, steer: 0.58, brake: 9.2 }, stats: [3, 3, 4], seats: 5,
  },
  {
    id: 'hatch', L: 4.26, W: 1.79, cl: 0.15, wheelR: 0.325, tyreW: 0.215, wb: 2.63, fo: 0.88,
    hf: 0.79, belt: 0.97, zWs: 0.8, zRoofF: 0.0, roofY: 1.46, zRoofR: -1.52, zRw: -1.98, ht: 0.99,
    taper: 0.15, physics: { maxSpeed: 50, accel: 4.5, steer: 0.63, brake: 9.4 }, stats: [3, 4, 5], seats: 5,
  },
  {
    id: 'coupe', L: 4.6, W: 1.9, cl: 0.12, wheelR: 0.35, tyreW: 0.27, wb: 2.72, fo: 0.92,
    hf: 0.68, belt: 0.88, zWs: 0.58, zRoofF: -0.36, roofY: 1.3, zRoofR: -0.98, zRw: -1.86, ht: 0.92,
    taper: 0.2, sport: true, physics: { maxSpeed: 64, accel: 5.6, steer: 0.6, brake: 10.6 }, stats: [5, 5, 4], seats: 4,
  },
];
export const MODEL_MAP = new Map(CAR_MODELS.map((m) => [m.id, m]));

/** Oýunçy üçin reňkler (Aşgabatda ak reňk iň köp ýaýran) */
export const CAR_COLORS = [
  { id: 'white', hex: 0xf2f3f5 },
  { id: 'pearl', hex: 0xe6dfcf },
  { id: 'silver', hex: 0xb9bec4 },
  { id: 'graphite', hex: 0x3b3f45 },
  { id: 'black', hex: 0x111215 },
  { id: 'blue', hex: 0x1d4a9a },
  { id: 'green', hex: 0x0f6a48 },
  { id: 'red', hex: 0x9e1219 },
];
export const COLOR_MAP = new Map(CAR_COLORS.map((c) => [c.id, c]));

// ---------------- Umumy materiallar ----------------
export const SHARED = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1218, metalness: 0.1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.65, metalness: 0.1 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe4e8ee, metalness: 1, roughness: 0.14 }),
  tyre: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.88 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.26 }),
  rimDark: new THREE.MeshStandardMaterial({ color: 0x2a2d31, metalness: 0.8, roughness: 0.3 }),
  lampGlass: new THREE.MeshPhysicalMaterial({ color: 0x1b2229, metalness: 0.3, roughness: 0.05, clearcoat: 1 }),
  aiHead: new THREE.MeshStandardMaterial({ color: 0xf3f6ff, emissive: 0xeaf1ff, emissiveIntensity: 0.6 }),
  interior: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.8 }),
};

// ---------------- Geometriýa kömekçileri ----------------
function arcPts(cx, cy, r, a0, a1, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}
function quadPts(p0, c, p1, n) {
  const pts = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
  }
  return pts;
}

/** Gapdal şekili (z, y) X oky boýunça width ini bilen basyp çykarmak */
function extrudeSide(pts, width, bevel, segs = 3) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const depth = Math.max(0.01, width - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: segs, curveSegments: 4, steps: 1,
  });
  g.rotateY(-Math.PI / 2);
  g.translate(depth / 2, 0, 0);
  return g;
}

/** Ýokarlygyna daralma (kabina) */
function taperX(g, y0, y1, k) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0)));
    p.setX(i, p.getX(i) * (1 - k * t * (0.6 + 0.4 * t)));
  }
}

function smooth(g, angle = 0.6) {
  const out = toCreasedNormals(g.index ? g.toNonIndexed() : g, angle);
  return out;
}

function box(w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

// ---------------- Kuzow ----------------
function lowerProfile(m) {
  const b = 0.09;
  const { L, cl, wheelR, hf, belt, zWs, zRw, ht } = m;
  const zf = L / 2 - m.fo, zr = zf - m.wb;
  const hl = L / 2 - b, rl = -L / 2 + b;
  const yb = cl + b, top = belt - b, hfa = hf - b, hta = ht - b;
  const Ra = wheelR + 0.05 + b;
  const pts = [];
  // öňi
  pts.push([hl - 0.07, yb + 0.06], [hl, yb + 0.24], [hl - 0.005, hfa - 0.16], [hl - 0.06, hfa - 0.04], [hl - 0.22, hfa]);
  pts.push(...quadPts([hl - 0.22, hfa], [(hl + zWs) / 2, (hfa + top) / 2 + 0.04], [zWs, top], 5));
  // bilini çyzygy we yzy
  pts.push([zRw, top + 0.005]);
  if (zRw > rl + 0.3) {
    pts.push(...quadPts([zRw, top + 0.005], [(zRw + rl) / 2, hta + 0.02], [rl + 0.14, hta], 4));
  } else {
    pts.push([rl + 0.06, hta]);
  }
  pts.push([rl + 0.01, hta - 0.1], [rl, yb + 0.26], [rl + 0.08, yb + 0.06], [rl + 0.22, yb]);
  // aşagy we tigir arkalary
  const a0 = Math.asin(Math.max(-0.99, Math.min(0.99, (wheelR - yb) / Ra)));
  pts.push([zr - Ra * Math.cos(a0) - 0.02, yb]);
  pts.push(...arcPts(zr, wheelR, Ra, Math.PI + a0, -a0, 14));
  pts.push([zr + Ra * Math.cos(a0) + 0.02, yb]);
  pts.push([zf - Ra * Math.cos(a0) - 0.02, yb]);
  pts.push(...arcPts(zf, wheelR, Ra, Math.PI + a0, -a0, 14));
  pts.push([zf + Ra * Math.cos(a0) + 0.02, yb], [hl - 0.22, yb]);
  return pts;
}

function greenhousePts(m, lift = 0) {
  const { belt, zWs, zRoofF, roofY, zRoofR, zRw } = m;
  const y0 = belt - 0.04, y1 = roofY - 0.04 + lift;
  const pts = [[zWs + 0.02, y0]];
  pts.push(...quadPts([zWs + 0.02, y0], [zRoofF + (zWs - zRoofF) * 0.3, y1 + 0.01], [zRoofF, y1], 6));
  pts.push([(zRoofF + zRoofR) / 2, y1 + 0.025]);
  pts.push([zRoofR, y1]);
  const steep = zRoofR - zRw < 0.35;
  pts.push(...quadPts([zRoofR, y1], steep ? [zRw + 0.02, y1 - 0.08] : [zRoofR - (zRoofR - zRw) * 0.35, y1 - 0.01], [zRw - 0.02, y0 + 0.01], 6));
  return pts;
}

function roofPts(m) {
  const { zRoofF, roofY, zRoofR } = m;
  const y = roofY - 0.035;
  const f = zRoofF - 0.08, r = zRoofR + 0.05;
  return [[f, y - 0.03], [f + 0.06, y + 0.03], [(f + r) / 2, y + 0.055], [r - 0.06, y + 0.03], [r, y - 0.03], [(f + r) / 2, y - 0.01]];
}

// ---------------- Nomer belgisi ----------------
const LETTERS = 'ABDEHKLMNPRSTUWYZ';
const REGIONS = ['AG', 'AG', 'AG', 'AG', 'AH', 'AK', 'MR', 'LB', 'DZ', 'BN'];
export function randomPlate(rand = Math.random) {
  const L2 = () => LETTERS[Math.floor(rand() * LETTERS.length)] + LETTERS[Math.floor(rand() * LETTERS.length)];
  const d2 = () => String(Math.floor(rand() * 100)).padStart(2, '0');
  return `${L2()} ${d2()} ${d2()} ${REGIONS[Math.floor(rand() * REGIONS.length)]}`;
}

/** Türkmenistanyň nomer belgisi: çepde baýdak we "TM", "XX ## ## XX" */
export function plateTexture(text) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 108;
  const c = cv.getContext('2d');
  c.fillStyle = '#111'; c.beginPath(); c.roundRect(0, 0, 512, 108, 10); c.fill();
  c.fillStyle = '#f7f7f4'; c.beginPath(); c.roundRect(4, 4, 504, 100, 8); c.fill();
  // baýdak
  c.fillStyle = '#1f9d55'; c.fillRect(14, 14, 58, 40);
  c.fillStyle = '#b5121b'; c.fillRect(22, 14, 14, 40);
  c.fillStyle = '#f3c04a'; for (let k = 0; k < 4; k++) c.fillRect(26, 18 + k * 9, 6, 5);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(52, 26, 7, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1f9d55'; c.beginPath(); c.arc(55, 25, 6, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#111'; c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('TM', 43, 80);
  c.font = 'bold 72px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  c.fillText(text, 292, 58, 400);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------- Tigir ----------------
const wheelCache = new Map();
function wheelGeometry(r, w, sport) {
  const key = `${r}|${w}|${sport}`;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const rimR = r * 0.66;
  const prof = [
    [rimR, -w / 2], [r - 0.035, -w / 2], [r - 0.006, -w / 2 + 0.03], [r, -w / 4], [r, w / 4],
    [r - 0.006, w / 2 - 0.03], [r - 0.035, w / 2], [rimR, w / 2],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const tyre = new THREE.LatheGeometry(prof, 30);
  tyre.rotateZ(Math.PI / 2);
  const parts = [];
  const face = w / 2 - 0.015;
  const disc = new THREE.CylinderGeometry(rimR, rimR, 0.03, 28);
  disc.rotateZ(Math.PI / 2);
  // içki tarapy garaňky, daşky tarapy disk
  const barrel = new THREE.CylinderGeometry(rimR - 0.01, rimR - 0.01, w - 0.04, 24, 1, true);
  barrel.rotateZ(Math.PI / 2);
  const spokes = [];
  const n = sport ? 10 : 5;
  for (let k = 0; k < n; k++) {
    const sw = sport ? 0.03 : 0.07;
    const g = new THREE.BoxGeometry(0.035, rimR * 0.95, sw);
    g.translate(0, rimR * 0.48, 0);
    g.rotateX((k / n) * Math.PI * 2);
    spokes.push(g);
  }
  const hub = new THREE.CylinderGeometry(rimR * 0.24, rimR * 0.28, 0.06, 16);
  hub.rotateZ(Math.PI / 2);
  const ringG = new THREE.TorusGeometry(rimR - 0.015, 0.018, 6, 28);
  ringG.rotateY(Math.PI / 2);
  for (const sx of [1, -1]) {
    const side = [...spokes.map((g) => g.clone()), hub.clone(), ringG.clone()];
    for (const g of side) g.translate(sx * face, 0, 0);
    parts.push(...side);
  }
  const rimGeo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  const discGeo = mergeGeometries([disc, barrel].map((g) => (g.index ? g.toNonIndexed() : g)));
  const res = { tyre, rim: rimGeo, disc: discGeo };
  wheelCache.set(key, res);
  return res;
}

function makeWheel(m) {
  const wg = wheelGeometry(m.wheelR, m.tyreW, !!m.sport);
  const g = new THREE.Group();
  const t = new THREE.Mesh(wg.tyre, SHARED.tyre);
  const r = new THREE.Mesh(wg.rim, m.sport ? SHARED.rimDark : SHARED.rim);
  const d = new THREE.Mesh(wg.disc, SHARED.trim);
  t.castShadow = true;
  g.add(t, r, d);
  return g;
}

// ---------------- Ulagyň modeli ----------------
/**
 * Ulagyň 3D modelini gurýar.
 * Gaýtarýar: { group, wheels, frontPivots, mats, cabinParts, cockpitParts, steeringWheel, size }
 */
export function buildCarModel(modelId, { color = 0xf2f3f5, plate = 'AG 00 00 AG', player = false, taxi = false } = {}) {
  if (modelId === 'bus') return buildBus({ plate });
  const m = MODEL_MAP.get(modelId) ?? CAR_MODELS[0];
  const { L, W, belt, roofY } = m;
  const zf = L / 2 - m.fo, zr = zf - m.wb;
  const group = new THREE.Group();

  const paint = new THREE.MeshPhysicalMaterial({
    color, metalness: color === 0x111215 ? 0.4 : 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06,
  });
  const lampMat = (c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
  const mats = {
    paint,
    head: player ? lampMat(0xf3f6ff, 0.6) : SHARED.aiHead,
    tail: lampMat(0xff1a1a, 0.55),
    indL: lampMat(0xffa000, 0.04),
    indR: lampMat(0xffa000, 0.04),
    reverse: lampMat(0xffffff, 0),
  };
  const paintGeos = [], glassGeos = [], trimGeos = [], chromeGeos = [];
  const add = (mesh) => { mesh.castShadow = true; group.add(mesh); return mesh; };

  // Kuzowyň aşaky bölegi
  const body = extrudeSide(lowerProfile(m), W, 0.09);
  // bil çyzygynda ýeňil içe ýapgytlyk
  taperX(body, belt - 0.14, belt + 0.02, 0.035);
  paintGeos.push(smooth(body, 0.55));

  // Aýna kabinasy we reňklenen üçek
  const gw = W - 0.14;
  const gh = extrudeSide(greenhousePts(m), gw, 0.05, 3);
  taperX(gh, belt - 0.04, roofY, m.taper);
  const ghMesh = add(new THREE.Mesh(smooth(gh, 0.7), SHARED.glass));
  const roof = extrudeSide(roofPts(m), gw + 0.02, 0.03, 2);
  taperX(roof, belt - 0.04, roofY, m.taper);
  const roofMesh = new THREE.Mesh(smooth(roof, 0.7), paint);
  add(roofMesh);

  // Gara bölekler: aşaky ýüz, bamperleriň aşagy, tigir arkalarynyň içi, öňki gözenek
  trimGeos.push(box(W - 0.3, 0.06, m.wb + 0.4, 0, m.cl + 0.04, (zf + zr) / 2));
  for (const z of [zf, zr]) {
    const liner = new THREE.CylinderGeometry(m.wheelR + 0.08, m.wheelR + 0.08, W - 0.36, 16, 1, false, 0, Math.PI);
    liner.rotateZ(Math.PI / 2);
    liner.translate(0, m.wheelR, z);
    trimGeos.push(liner);
  }
  const front = L / 2;
  const gY = m.hf - 0.2;
  trimGeos.push(box(W * (m.sport ? 0.5 : 0.48), m.sport ? 0.1 : 0.2, 0.06, 0, gY, front - 0.04));
  trimGeos.push(box(W * 0.62, 0.09, 0.06, 0, m.cl + 0.16, front - 0.05));
  trimGeos.push(box(W * 0.7, 0.08, 0.06, 0, m.cl + 0.14, -L / 2 + 0.05));
  // gapdal bosagalar
  for (const s of [1, -1]) trimGeos.push(box(0.03, 0.08, m.wb - 0.75, s * (W / 2 - 0.035), m.cl + 0.12, (zf + zr) / 2));
  // gapylaryň çyzyklary
  const doorZ = [m.zWs + 0.06, (m.zWs + m.zRw) / 2 + 0.05];
  if (m.seats > 4) doorZ.push(Math.max(zr + m.wheelR + 0.2, m.zRw + 0.12));
  for (const s of [1, -1]) {
    for (const z of doorZ) trimGeos.push(box(0.012, belt - m.cl - 0.32, 0.012, s * (W / 2 - 0.006), (belt + m.cl + 0.16) / 2 + 0.02, z));
    // B-sütün
    trimGeos.push(box(0.03, roofY - belt - 0.08, 0.09, s * (gw / 2 - (gw / 2) * m.taper * 0.55), (belt + roofY) / 2 - 0.02, (m.zWs + m.zRw) / 2 + 0.05));
    // aýna çarçuwasy (hrom)
    chromeGeos.push(box(0.018, 0.018, m.zWs - m.zRw - 0.1, s * (gw / 2 + 0.005), belt - 0.035, (m.zWs + m.zRw) / 2));
    // gapy tutawaçlary
    for (const z of doorZ.slice(0, 2)) chromeGeos.push(box(0.02, 0.03, 0.14, s * (W / 2 - 0.0), belt - 0.12, z - 0.25));
    // gapdal aýnalar
    const mx = s * (W / 2 + 0.07), my = belt + 0.07, mz = m.zWs - 0.12;
    paintGeos.push(box(0.16, 0.11, 0.09, mx, my, mz));
    trimGeos.push(box(0.1, 0.03, 0.05, s * (W / 2 - 0.01), belt + 0.02, mz + 0.01));
  }
  if (m.rails) for (const s of [1, -1]) trimGeos.push(box(0.04, 0.04, m.zRoofF - m.zRoofR - 0.2, s * (gw / 2) * (1 - m.taper) * 0.8, roofY + 0.03, (m.zRoofF + m.zRoofR) / 2));
  // akula ganaty antenna
  trimGeos.push(box(0.05, 0.06, 0.16, 0, roofY + 0.02, m.zRoofR + 0.15));

  // Çyralar
  const headY = m.hf - 0.11;
  const lampGlassGeos = [];
  const headGeos = [], tailGeos = [], indLGeos = [], indRGeos = [], revGeos = [];
  for (const s of [1, -1]) {
    const x = s * (W / 2 - 0.27);
    lampGlassGeos.push(box(0.46, 0.13, 0.1, x, headY, front - 0.08, s * 0.22));
    headGeos.push(box(0.36, 0.035, 0.04, x - s * 0.02, headY + 0.03, front - 0.03, s * 0.22));
    headGeos.push(box(0.12, 0.05, 0.04, x - s * 0.1, headY - 0.025, front - 0.015, s * 0.22));
    (s > 0 ? indLGeos : indRGeos).push(box(0.1, 0.03, 0.04, s * (W / 2 - 0.1), headY - 0.01, front - 0.12, s * 0.5));
    // yzky çyralar
    const ty = m.ht - 0.16;
    tailGeos.push(box(0.36, 0.08, 0.05, s * (W / 2 - 0.24), ty, -L / 2 + 0.03, -s * 0.2));
    (s > 0 ? indLGeos : indRGeos).push(box(0.12, 0.04, 0.05, s * (W / 2 - 0.16), ty - 0.07, -L / 2 + 0.035, -s * 0.2));
    revGeos.push(box(0.1, 0.035, 0.04, s * 0.42, m.cl + 0.26, -L / 2 + 0.01));
    // gapdal gaýtalaýjy (aýnanyň aşagynda)
    (s > 0 ? indLGeos : indRGeos).push(box(0.02, 0.025, 0.08, s * (W / 2 + 0.14), belt + 0.04, m.zWs - 0.13));
  }
  tailGeos.push(box(W - 0.62, 0.025, 0.04, 0, m.ht - 0.14, -L / 2 + 0.03)); // doly inli LED zolak

  const mk = (geos, mat, shadow = false) => {
    if (!geos.length) return null;
    const mesh = new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g))), mat);
    mesh.castShadow = shadow;
    group.add(mesh);
    return mesh;
  };
  const paintMesh = mk(paintGeos, paint, true);
  mk(trimGeos, SHARED.trim, true);
  mk(chromeGeos, SHARED.chrome);
  mk(lampGlassGeos, SHARED.lampGlass);
  mk(headGeos, mats.head);
  mk(tailGeos, mats.tail);
  mk(indLGeos, mats.indL);
  mk(indRGeos, mats.indR);
  if (player) mk(revGeos, mats.reverse);

  // Nomer belgileri
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(plate), roughness: 0.5 });
  const pg = new THREE.PlaneGeometry(0.52, 0.11);
  const pf = new THREE.Mesh(pg, plateMat);
  pf.position.set(0, m.cl + 0.3, front + 0.012);
  const pr = new THREE.Mesh(pg, plateMat);
  pr.rotation.y = Math.PI;
  pr.position.set(0, m.ht - 0.34, -L / 2 - 0.012);
  group.add(pf, pr);

  // Taksi belgisi
  if (taxi) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const c = cv.getContext('2d');
    c.fillStyle = '#ffd200'; c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#111';
    for (let k = 0; k < 16; k++) c.fillRect(k * 16, (k % 2) * 8, 8, 8);
    c.font = 'bold 40px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAKSI', 128, 40);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const lbl = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 });
    const plain = new THREE.MeshStandardMaterial({ color: 0xffd200 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.22), [plain, plain, plain, plain, lbl, lbl]);
    sign.position.set(0, roofY + 0.1, (m.zRoofF + m.zRoofR) / 2);
    group.add(sign);
  }

  // Tigirler
  const wheels = [], frontPivots = [];
  const tx = W / 2 - m.tyreW / 2 - 0.04;
  for (const [x, z, isFront] of [[tx, zf, true], [-tx, zf, true], [tx, zr, false], [-tx, zr, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, m.wheelR, z);
    const wheel = makeWheel(m);
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (isFront) frontPivots.push(pivot);
  }

  // Kabinanyň içi (diňe kabinadan seredilende görünýär)
  const cockpit = new THREE.Group();
  const dash = new THREE.Mesh(box(W - 0.2, 0.16, 0.5, 0, belt - 0.02, m.zWs - 0.18), SHARED.interior);
  const pillars = [1, -1].map((s) => {
    const len = Math.hypot(m.zWs - m.zRoofF, roofY - belt);
    const g = new THREE.BoxGeometry(0.06, len, 0.07);
    g.rotateX(-Math.atan2(m.zWs - m.zRoofF, roofY - belt));
    g.translate(s * (gw / 2 - 0.06 - (gw / 2) * m.taper * 0.5), (belt + roofY) / 2, (m.zWs + m.zRoofF) / 2);
    return new THREE.Mesh(g, SHARED.interior);
  });
  const header = new THREE.Mesh(box(gw - 0.2, 0.06, 0.18, 0, roofY - 0.06, m.zRoofF - 0.05), SHARED.interior);
  const steeringWheel = new THREE.Group();
  const swRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 28), SHARED.interior);
  const swBar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.03), SHARED.interior);
  steeringWheel.add(swRing, swBar);
  steeringWheel.position.set(0.37, belt + 0.04, m.zWs - 0.52);
  steeringWheel.rotation.x = -0.35;
  const cluster = new THREE.Mesh(box(0.3, 0.08, 0.04, 0.37, belt + 0.09, m.zWs - 0.4), new THREE.MeshStandardMaterial({ color: 0x0b1524, emissive: 0x1a6dd8, emissiveIntensity: 0.6 }));
  cockpit.add(dash, ...pillars, header, steeringWheel, cluster);
  cockpit.visible = false;
  group.add(cockpit);

  return {
    group, wheels, frontPivots, mats, steeringWheel,
    cabinParts: [ghMesh, roofMesh],
    cockpit,
    paintMesh,
    size: { length: L, width: W, height: roofY, wheelBase: m.wb, eyeY: belt + 0.3, eyeZ: m.zWs - 0.72 },
    model: m,
  };
}

// ---------------- Şäher awtobusy ----------------
function buildBus({ plate }) {
  const L = 12, W = 2.55, H = 3.1, wheelR = 0.5;
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xf4f5f2, metalness: 0.3, roughness: 0.35, clearcoat: 0.8 });
  const green = new THREE.MeshStandardMaterial({ color: 0x139a4f, roughness: 0.5 });
  const lampMat = (c, i) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
  const mats = { paint, head: SHARED.aiHead, tail: lampMat(0xff1a1a, 0.55), indL: lampMat(0xffa000, 0.04), indR: lampMat(0xffa000, 0.04) };
  const zf = L / 2 - 2.6, zr = -L / 2 + 3.1;
  const Ra = wheelR + 0.12;
  const shapePts = [[L / 2, 0.35], [L / 2, H - 0.25], [L / 2 - 0.3, H], [-L / 2 + 0.2, H], [-L / 2, H - 0.2], [-L / 2, 0.35],
    [zr - Ra, 0.35], ...arcPts(zr, wheelR, Ra, Math.PI, 0, 10), [zf - Ra, 0.35], ...arcPts(zf, wheelR, Ra, Math.PI, 0, 10), [zf + Ra, 0.35]];
  const body = new THREE.Mesh(smooth(extrudeSide(shapePts, W, 0.08)), paint);
  body.castShadow = true;
  group.add(body);
  const glass = new THREE.Mesh(box(W + 0.02, 1.05, L - 1.2, 0, 2.15, -0.2), SHARED.glass);
  const wind = new THREE.Mesh(box(W - 0.2, 1.6, 0.05, 0, 1.95, L / 2 + 0.01), SHARED.glass);
  const stripe = new THREE.Mesh(box(W + 0.03, 0.22, L - 0.6, 0, 1.25, 0), green);
  const stripe2 = new THREE.Mesh(box(W + 0.03, 0.06, L - 0.6, 0, 1.45, 0), green);
  // marşrut tablosy
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 48;
  const c = cv.getContext('2d');
  c.fillStyle = '#060a08'; c.fillRect(0, 0, 256, 48);
  c.fillStyle = '#ffb21c'; c.font = 'bold 30px Arial'; c.textBaseline = 'middle';
  c.fillText(`${18 + Math.floor(Math.random() * 60)}  Aşgabat`, 12, 25);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8 }));
  board.position.set(0, H - 0.3, L / 2 + 0.03);
  group.add(glass, wind, stripe, stripe2, board);
  const mk = (geos, mat) => { const ms = new THREE.Mesh(mergeGeometries(geos), mat); group.add(ms); return ms; };
  mk([box(0.4, 0.14, 0.05, 0.9, 0.7, L / 2 + 0.01), box(0.4, 0.14, 0.05, -0.9, 0.7, L / 2 + 0.01)], mats.head);
  mk([box(0.3, 0.3, 0.05, 1.0, 0.9, -L / 2 - 0.01), box(0.3, 0.3, 0.05, -1.0, 0.9, -L / 2 - 0.01)], mats.tail);
  mk([box(0.15, 0.1, 0.06, 1.1, 0.5, L / 2 + 0.01), box(0.15, 0.1, 0.06, 1.1, 0.5, -L / 2 - 0.01)], mats.indL);
  mk([box(0.15, 0.1, 0.06, -1.1, 0.5, L / 2 + 0.01), box(0.15, 0.1, 0.06, -1.1, 0.5, -L / 2 - 0.01)], mats.indR);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(plate) });
  const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), plateMat);
  pr.rotation.y = Math.PI;
  pr.position.set(0, 0.55, -L / 2 - 0.02);
  group.add(pr);
  const wheels = [], frontPivots = [];
  const m = { wheelR, tyreW: 0.3, sport: false };
  for (const [x, z, f] of [[W / 2 - 0.2, zf, true], [-W / 2 + 0.2, zf, true], [W / 2 - 0.2, zr, false], [-W / 2 + 0.2, zr, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelR, z);
    const wheel = makeWheel(m);
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (f) frontPivots.push(pivot);
  }
  return {
    group, wheels, frontPivots, mats, steeringWheel: null, cabinParts: [], cockpit: null, paintMesh: body,
    size: { length: L, width: W, height: H, wheelBase: zf - zr, eyeY: 2.2, eyeZ: L / 2 - 0.8 },
    model: { id: 'bus', L, W, physics: { maxSpeed: 20, accel: 1.5, steer: 0.5, brake: 5 } },
  };
}
