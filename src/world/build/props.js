// Şäheriň bezegi: agaçlar (arça, çynar, sazak), Aşgabat görnüşli ak-altyn çyralar we
// gije ýoluň üstündäki ýagtylyk tegmilleri, pasyrdaýan Türkmen baýdaklary, fontanlar,
// aýlawdaky altyn Ahal-teke bedewi, düýeler, elektrik sütünleri, çöl barhanlary we Köpetdag.
import * as THREE from 'three';
import { mergeColored, cylGeo, boxGeo } from './geo.js';
import { flagTexture, glowTexture, sandTexture, rng } from '../textures.js';
import { segments, nodeMap } from '../network.js';

// ---------------------------------------------------------------------------------
// Ýer üsti: tekiz şäher, töweregi barhanlar
// ---------------------------------------------------------------------------------
const FLAT = { minX: -560, maxX: 560, minZ: -290, maxZ: 560 };
const BASE_Y = -0.25;
/** Çölde tekiz ýerler (ýangyç beketi, post, derweze) */
export const FLAT_SPOTS = [{ x: -42, z: -432, r: 36 }, { x: 28, z: -346, r: 16 }, { x: 0, z: -292, r: 24 }];
const ruralSegs = segments.filter((s) => s.rural);

function distToRoads(x, z) {
  let d = Infinity;
  for (const s of ruralSegs) {
    const a = nodeMap.get(s.a), b = nodeMap.get(s.b);
    const dx = b.x - a.x, dz = b.z - a.z;
    const L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L2));
    d = Math.min(d, Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - s.surfHalf);
  }
  return d;
}

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ýeriň beýikligi (çöl barhanlary); şäherde we ýollaryň golaýynda tekiz */
export function groundHeight(x, z) {
  const dx = Math.max(FLAT.minX - x, 0, x - FLAT.maxX);
  const dz = Math.max(FLAT.minZ - z, 0, z - FLAT.maxZ);
  const dFlat = Math.hypot(dx, dz);
  let mask = smooth(10, 120, dFlat);
  if (mask > 0) mask *= smooth(8, 70, distToRoads(x, z));
  for (const f of FLAT_SPOTS) if (mask > 0) mask *= smooth(f.r, f.r + 40, Math.hypot(x - f.x, z - f.z));
  if (mask <= 0) return BASE_Y;
  const dunes = Math.sin(x * 0.021 + Math.sin(z * 0.011) * 2.2) * 0.5 + 0.5;
  const ridge = Math.pow(Math.sin(x * 0.006 + z * 0.012 + Math.sin(x * 0.003) * 3) * 0.5 + 0.5, 3);
  const small = Math.sin(x * 0.09 + z * 0.05) * 0.25 + Math.sin(z * 0.07 - x * 0.03) * 0.25;
  return BASE_Y + mask * (dunes * 4 + ridge * 7 + small);
}

export function buildTerrain(scene) {
  const size = 4600, seg = 230;
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, groundHeight(x, z));
    uv.setXY(i, x / 16, z / 16);
  }
  g.computeVertexNormals();
  const sand = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1 }));
  sand.receiveShadow = true;
  scene.add(sand);

  // Köpetdag (günortada) we uzakdaky depeler — duman täsiri el bilen
  const mg = new THREE.PlaneGeometry(14000, 2600, 220, 40);
  mg.rotateX(-Math.PI / 2);
  const mp = mg.attributes.position;
  const colors = [];
  const cLow = new THREE.Color(0x9b8466), cHigh = new THREE.Color(0x6f6a72);
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i), z = mp.getZ(i);
    const t = (z + 1300) / 2600; // 0 — ýakyn gyrasy, 1 — uzak
    const peaks = Math.abs(Math.sin(x * 0.0021 + Math.sin(x * 0.0007) * 2)) * 0.6
      + Math.abs(Math.sin(x * 0.0053 + 1.3)) * 0.3 + Math.abs(Math.sin(x * 0.013 + z * 0.004)) * 0.12;
    const h = Math.max(0, Math.sin(Math.min(1, (1 - t) * 1.25) * Math.PI)) * (220 + peaks * 620) - 40;
    mp.setY(i, h);
    const c = cLow.clone().lerp(cHigh, Math.min(1, Math.max(0, h / 600)));
    colors.push(c.r, c.g, c.b);
  }
  mg.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mg.computeVertexNormals();
  const mountMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  const mountains = new THREE.Mesh(mg, mountMat);
  mountains.position.set(0, 0, -3500);
  mountains.rotation.y = Math.PI; // ýakyn gyrasy demirgazyga
  scene.add(mountains);
  return { sand, mountains, mountMat };
}

// ---------------------------------------------------------------------------------
// Agaçlar (instancing)
// ---------------------------------------------------------------------------------
function jitter(g, amt, seed) {
  // birmeňzeş ýerdäki depeler birmeňzeş süýşýär (üçburçluklar aýrylmaz ýaly)
  const p = g.attributes.position;
  const h = (x, y, z, k) => {
    const v = Math.sin(Math.round(x * 97) * 12.9898 + Math.round(y * 97) * 78.233 + Math.round(z * 97) * 37.719 + seed * 4.1 + k) * 43758.5453;
    return v - Math.floor(v) - 0.5;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x * (1 + h(x, y, z, 1) * amt), y * (1 + h(x, y, z, 2) * amt), z * (1 + h(x, y, z, 3) * amt));
  }
  g.computeVertexNormals();
  return g;
}

function treeGeos() {
  const ico = (r, y, sx = 1, sy = 1, seed = 1) => {
    const g = new THREE.IcosahedronGeometry(r, 1);
    jitter(g, 0.22, seed);
    g.scale(sx, sy, sx);
    g.translate(0, y, 0);
    return g;
  };
  const cone = (r, h, y) => new THREE.ConeGeometry(r, h, 9).translate(0, y + h / 2, 0);
  return {
    arca: mergeColored([
      [cylGeo(0.12, 0.18, 1.2, 6), 0x5a3d26],
      [cone(1.3, 2.6, 0.8), 0x1f4a2a], [cone(1.0, 2.2, 2.4), 0x24552f], [cone(0.65, 1.8, 3.8), 0x2a5e34],
    ]),
    cynar: mergeColored([
      [cylGeo(0.16, 0.28, 3.4, 7), 0x6b5440],
      [ico(2.4, 4.8, 1, 0.85, 3), 0x3f7a2c], [ico(1.6, 6.0, 1, 0.9, 5), 0x4b8a33], [ico(1.5, 4.3, 1, 0.8, 7).translate(1.3, 0, 0.4), 0x37702a],
    ]),
    pine: mergeColored([
      [cylGeo(0.12, 0.22, 4.2, 6), 0x5c4130],
      [cone(1.7, 3.6, 2.6), 0x1c4426], [cone(1.25, 3.2, 4.6), 0x214d2b], [cone(0.7, 2.6, 6.6), 0x275631],
    ]),
    shrub: mergeColored([[ico(0.75, 0.55, 1, 0.75, 9), 0x3a6e2c]]),
    flower: mergeColored([[ico(0.5, 0.3, 1, 0.5, 11), 0xffffff]]),
    saxaul: mergeColored([
      [cylGeo(0.07, 0.12, 0.7, 5), 0x6a5844],
      [ico(1.1, 1.1, 1.2, 0.55, 13), 0x8a9468], [ico(0.7, 1.4, 1, 0.6, 15).translate(0.6, 0, 0.2), 0x7d875c],
    ]),
  };
}

/**
 * list: [{x, y, z, type, s, rot, tint}] → her görnüş üçin bir InstancedMesh
 * Ýöne bir "flower" görnüşi reňkli (tint) bolup biler.
 */
export function buildTrees(scene, list) {
  const geos = treeGeos();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const byType = new Map();
  for (const t of list) {
    if (!byType.has(t.type)) byType.set(t.type, []);
    byType.get(t.type).push(t);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  const CELL = 240;
  for (const [type, all] of byType) {
    // giňişlik bölekleri: kamera görmeýän agaçlar çyzylmaz ýaly
    const chunks = new Map();
    for (const t of all) {
      const k = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`;
      if (!chunks.has(k)) chunks.set(k, []);
      chunks.get(k).push(t);
    }
    for (const items of chunks.values()) {
      const mesh = new THREE.InstancedMesh(geos[type], mat, items.length);
      items.forEach((t, i) => {
        q.setFromAxisAngle(up, t.rot ?? 0);
        s.setScalar(t.s ?? 1);
        pos.set(t.x, t.y ?? 0, t.z);
        m4.compose(pos, q, s);
        mesh.setMatrixAt(i, m4);
        col.setHex(t.tint ?? 0xffffff);
        mesh.setColorAt(i, col);
      });
      mesh.castShadow = type !== 'flower' && type !== 'saxaul';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  }
}

// ---------------------------------------------------------------------------------
// Köçe çyralary
// ---------------------------------------------------------------------------------
export class StreetLamps {
  /** list: [{x, y, z, ry, double}] */
  constructor(scene, list) {
    const body = mergeColored([
      [cylGeo(0.3, 0.36, 0.5, 10), 0xf1f0ea],
      [cylGeo(0.09, 0.14, 8.6, 10, 0, 0.5), 0xf1f0ea],
      [cylGeo(0.2, 0.2, 0.25, 12, 0, 3.0), 0xd6a740],
      [cylGeo(0.17, 0.17, 0.2, 12, 0, 8.4), 0xd6a740],
      [boxGeo(3.0, 0.09, 0.09, 0, 8.7), 0xf1f0ea],
      [new THREE.TorusGeometry(0.42, 0.04, 6, 16, Math.PI).translate(0, 8.75, 0), 0xd6a740],
      [new THREE.ConeGeometry(0.16, 0.7, 10).translate(0, 9.5, 0), 0xd6a740],
      [new THREE.SphereGeometry(0.11, 8, 6).translate(0, 9.9, 0), 0xd6a740],
      [cylGeo(0.2, 0.13, 0.18, 10, -1.45, 8.62), 0xd6a740],
      [cylGeo(0.2, 0.13, 0.18, 10, 1.45, 8.62), 0xd6a740],
    ]);
    const globes = mergeColored([
      [new THREE.SphereGeometry(0.24, 12, 10).translate(-1.45, 8.38, 0), 0xffffff],
      [new THREE.SphereGeometry(0.24, 12, 10).translate(1.45, 8.38, 0), 0xffffff],
    ]);
    const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.4 });
    this.globeMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe2a8, emissiveIntensity: 0.2, roughness: 0.2 });
    const bm = new THREE.InstancedMesh(body, bodyMat, list.length);
    const gm = new THREE.InstancedMesh(globes, this.globeMat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    list.forEach((l, i) => {
      q.setFromAxisAngle(up, l.ry ?? 0);
      p.set(l.x, l.y ?? 0, l.z);
      m4.compose(p, q, one);
      bm.setMatrixAt(i, m4);
      gm.setMatrixAt(i, m4);
    });
    bm.castShadow = true;
    bm.computeBoundingSphere();
    gm.computeBoundingSphere();
    scene.add(bm, gm);

    // Gije ýoluň üstündäki ýagtylyk tegmilleri
    const pos = [], uv = [];
    for (const l of list) {
      const r = 9;
      for (const [cx, cz, y = 0.02] of l.pools ?? [[l.x, l.z]]) {
        const quad = [[-r, -r], [r, -r], [r, r], [-r, -r], [r, r], [-r, r]];
        const uvs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
        quad.forEach(([dx, dz], k) => {
          pos.push(cx + dx, y, cz - dz);
          uv.push(...uvs[k]);
        });
      }
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.poolMat = new THREE.MeshBasicMaterial({
      map: glowTexture(), color: 0xffc77a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    });
    this.pools = new THREE.Mesh(pg, this.poolMat);
    this.pools.renderOrder = 2;
    scene.add(this.pools);
  }

  setIntensity(lampI) {
    this.globeMat.emissiveIntensity = lampI;
    this.poolMat.opacity = Math.max(0, Math.min(0.55, (lampI - 0.5) * 0.22));
    this.pools.visible = this.poolMat.opacity > 0.01;
  }
}

// ---------------------------------------------------------------------------------
// Baýdaklar (şemalda pasyrdaýar)
// ---------------------------------------------------------------------------------
export class Flags {
  constructor(scene, list) {
    this.uniforms = { uTime: { value: 0 } };
    const mat = new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.7 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uniforms.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nattribute float aPhase;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float k = uv.x;
          float w = sin(uv.x * 7.0 - uTime * 4.2 + aPhase) * 0.5 + sin(uv.x * 13.0 - uTime * 6.1 + uv.y * 2.0 + aPhase) * 0.18;
          transformed.z += w * k * 0.16 * position.x;
          transformed.y -= k * k * 0.04 * position.x;`);
    };
    for (const f of list) {
      const g = new THREE.PlaneGeometry(f.w, f.h, 18, 8);
      g.translate(f.w / 2, f.h / 2, 0);
      g.setAttribute('aPhase', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(Math.random() * 6), 1));
      const m = new THREE.Mesh(g, mat);
      m.position.set(f.x, f.y, f.z);
      m.rotation.y = f.ry;
      m.castShadow = true;
      scene.add(m);
    }
  }

  update(t) {
    this.uniforms.uTime.value = t;
  }
}

// ---------------------------------------------------------------------------------
// Fontanlar
// ---------------------------------------------------------------------------------
export class Fountains {
  constructor(scene, list, marble, gold) {
    this.jets = [];
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x3f8fb5, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85 });
    const jetMat = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false });
    for (const f of list) {
      const R = f.r ?? 6;
      const g = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.2, 0.7, 40, 1, true), marble);
      rim.position.y = 0.35;
      const top = new THREE.Mesh(new THREE.TorusGeometry(R, 0.25, 8, 40), marble);
      top.rotation.x = Math.PI / 2;
      top.position.y = 0.7;
      const water = new THREE.Mesh(new THREE.CircleGeometry(R, 40), waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.5;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 2.2, 12), marble);
      ped.position.y = 1.1;
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(R * 0.32, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gold);
      bowl.position.y = 2.4;
      g.add(rim, top, water, ped, bowl);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1, 12, 1, true), jetMat);
      jet.position.y = 2.3;
      g.add(jet);
      this.jets.push({ m: jet, h: R * 0.8, phase: Math.random() * 6 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const j = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1, 8, 1, true), jetMat);
        j.position.set(Math.cos(a) * R * 0.72, 0.5, Math.sin(a) * R * 0.72);
        j.rotation.z = -Math.cos(a) * 0.35;
        j.rotation.x = Math.sin(a) * 0.35;
        g.add(j);
        this.jets.push({ m: j, h: 2.2, phase: i });
      }
      g.position.set(f.x, f.y ?? 0, f.z);
      for (const c of g.children) c.castShadow = c.material !== jetMat;
      scene.add(g);
    }
  }

  update(t) {
    for (const j of this.jets) {
      const h = j.h * (0.85 + Math.sin(t * 2 + j.phase) * 0.15);
      j.m.scale.y = h;
      j.m.position.y = (j.m.userData.y0 ??= j.m.position.y) + h / 2;
    }
  }
}

// ---------------------------------------------------------------------------------
// Ahal-teke bedewi (altyn heýkel)
// ---------------------------------------------------------------------------------
function limb(x0, y0, z0, x1, y1, z1, r0, r1) {
  const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, 10);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate(x0, y0, z0);
  return g;
}

function ellipsoid(sx, sy, sz, x, y, z, seg = 16) {
  return new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.75)).scale(sx, sy, sz).translate(x, y, z);
}

export function horseGeometry() {
  const parts = [
    ellipsoid(0.36, 0.4, 0.82, 0, 1.28, -0.05),
    ellipsoid(0.34, 0.42, 0.42, 0, 1.3, 0.55),
    ellipsoid(0.38, 0.44, 0.45, 0, 1.33, -0.62),
    limb(0, 1.45, 0.72, 0, 2.15, 1.18, 0.26, 0.15),
    ellipsoid(0.13, 0.15, 0.36, 0, 2.12, 1.42).rotateX(0.0),
    limb(0, 2.18, 1.3, 0, 1.92, 1.72, 0.12, 0.08),
    limb(0.06, 2.3, 1.14, 0.07, 2.52, 1.1, 0.04, 0.005),
    limb(-0.06, 2.3, 1.14, -0.07, 2.52, 1.1, 0.04, 0.005),
    // ýal
    limb(0, 1.62, 0.66, 0, 2.3, 1.08, 0.06, 0.05).translate(0, 0.09, -0.08),
    // aýaklar: sag öňki galdyrylan
    limb(0.18, 1.05, 0.58, 0.18, 0.08, 0.6, 0.085, 0.06),
    limb(-0.18, 1.05, 0.62, -0.2, 0.75, 0.95, 0.085, 0.07),
    limb(-0.2, 0.75, 0.95, -0.2, 0.45, 0.85, 0.07, 0.055),
    limb(0.2, 1.1, -0.62, 0.2, 0.08, -0.78, 0.1, 0.06),
    limb(-0.2, 1.1, -0.62, -0.2, 0.08, -0.5, 0.1, 0.06),
    // guýruk
    limb(0, 1.55, -1.02, 0, 0.75, -1.35, 0.09, 0.04),
    // toýnaklar
    ...[[0.18, 0.6], [0.2, -0.78], [-0.2, -0.5]].map(([x, z]) => cylGeo(0.075, 0.085, 0.1, 10, x, 0.0, z)),
  ];
  return mergeColored(parts.map((p) => [p, 0xffffff]));
}

export function buildHorseMonument(scene, x, z, y0, mats) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.8, 8), mats.marble);
  base.position.y = 0.4;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 3.4, 24), mats.marble);
  ped.position.y = 0.8 + 1.7;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.4, 24), mats.gold);
  band.position.y = 3.6;
  const capm = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.2, 0.5, 24), mats.marble);
  capm.position.y = 4.45;
  const horse = new THREE.Mesh(horseGeometry(), mats.gold);
  horse.scale.setScalar(2.1);
  horse.position.y = 4.7;
  horse.rotation.y = -Math.PI / 4;
  for (const m of [base, ped, band, capm, horse]) { m.castShadow = true; g.add(m); }
  g.position.set(x, y0, z);
  scene.add(g);
  return g;
}

// ---------------------------------------------------------------------------------
// Düýeler
// ---------------------------------------------------------------------------------
export function camelGeometry() {
  const parts = [
    ellipsoid(0.42, 0.42, 0.95, 0, 1.7, 0),
    ellipsoid(0.36, 0.42, 0.42, 0, 2.12, -0.05),
    limb(0, 1.75, 0.8, 0, 2.05, 1.3, 0.2, 0.14),
    limb(0, 2.05, 1.3, 0, 2.35, 1.45, 0.14, 0.12),
    ellipsoid(0.13, 0.14, 0.32, 0, 2.38, 1.6),
    limb(0.25, 1.5, 0.6, 0.25, 0.05, 0.62, 0.11, 0.06),
    limb(-0.25, 1.5, 0.6, -0.25, 0.05, 0.58, 0.11, 0.06),
    limb(0.25, 1.5, -0.6, 0.25, 0.05, -0.62, 0.12, 0.06),
    limb(-0.25, 1.5, -0.6, -0.25, 0.05, -0.58, 0.12, 0.06),
    limb(0, 1.7, -0.9, 0, 1.1, -1.05, 0.05, 0.03),
  ];
  return mergeColored(parts.map((p) => [p, 0xffffff]));
}

export function buildCamels(scene, list) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const mesh = new THREE.InstancedMesh(camelGeometry(), mat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  list.forEach((c, i) => {
    q.setFromAxisAngle(up, c.ry);
    p.set(c.x, c.y, c.z);
    m4.compose(p, q, new THREE.Vector3(c.s, c.s, c.s));
    mesh.setMatrixAt(i, m4);
    mesh.setColorAt(i, col.setHex([0xb08a5a, 0xc29b68, 0x9a7650, 0xd0ad7a][i % 4]));
  });
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  scene.add(mesh);
}

// ---------------------------------------------------------------------------------
// Elektrik sütünleri we simler
// ---------------------------------------------------------------------------------
export function buildPowerLine(scene, pts) {
  const poleGeo = mergeColored([
    [cylGeo(0.13, 0.18, 10, 8), 0xb8b2a6],
    [boxGeo(2.6, 0.14, 0.14, 0, 9.3), 0x8a8478],
  ]);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const mesh = new THREE.InstancedMesh(poleGeo, mat, pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const wires = [];
  pts.forEach((a, i) => {
    q.setFromAxisAngle(up, a.ry);
    p.set(a.x, a.y, a.z);
    m4.compose(p, q, one);
    mesh.setMatrixAt(i, m4);
    const b = pts[i + 1];
    if (!b) return;
    for (const o of [-1.2, 0, 1.2]) {
      const ax = a.x + Math.cos(a.ry) * o, az = a.z - Math.sin(a.ry) * o;
      const bx = b.x + Math.cos(b.ry) * o, bz = b.z - Math.sin(b.ry) * o;
      for (let k = 0; k < 6; k++) {
        const t0 = k / 6, t1 = (k + 1) / 6;
        const sag = (t) => -Math.sin(t * Math.PI) * 0.9;
        wires.push(ax + (bx - ax) * t0, a.y + 9.42 + (b.y - a.y) * t0 + sag(t0), az + (bz - az) * t0);
        wires.push(ax + (bx - ax) * t1, a.y + 9.42 + (b.y - a.y) * t1 + sag(t1), az + (bz - az) * t1);
      }
    }
  });
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  scene.add(mesh);
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a2a2a })));
}
