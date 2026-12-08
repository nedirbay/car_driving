// Aşgabat stilindäki binalaryň prosedur generatorlary: ak mermer ýaşaýyş jaýlary,
// altyn gümmezli ministrlikler, dört minaraly metjit, Bitaraplyk ýadygärligi görnüşli diňli
// ýadygärlik, bazar, mekdep, stadion, hassahana, hususy jaýlar, ýangyç beketi we ş.m.
// Her generator ýerli koordinatlarda işleýär (öňi +Z), soň f = {x, y, z, ry} bilen ýerleşdirilýär.
import * as THREE from 'three';
import {
  boxGeo, cylGeo, domeGeo, prismWalls, capGeo, rectPts, polyPts, planeGeo, starGeo, flatQuad, colorize,
} from './geo.js';
import {
  facadeTexture, FACADES, FACADE_CELLS, marbleTexture, ornamentTexture, carpetTexture, labelTexture,
  asphaltTexture, grassTexture, pavingTexture, billboardTexture,
} from '../textures.js';

const FS = (kind) => [FACADES[kind].bay * FACADE_CELLS, FACADES[kind].floor * FACADE_CELLS];

export function archMaterials() {
  const fac = (kind) => {
    const { map, emissiveMap } = facadeTexture(kind);
    const glass = kind === 'glass';
    return new THREE.MeshStandardMaterial({
      map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0, roughness: glass ? 0.12 : 0.5, metalness: glass ? 0.5 : 0.05,
    });
  };
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const mats = {
    f_resi: fac('resi'), f_office: fac('office'), f_glass: fac('glass'), f_house: fac('house'),
    f_ministry: fac('ministry'), f_shop: fac('shop'),
    marble: new THREE.MeshStandardMaterial({ map: marbleTexture(), roughness: 0.32 }),
    gold: std(0xdcaa3c, { metalness: 1, roughness: 0.2 }),
    roof: std(0xa5a49e, { roughness: 0.9 }),
    roofGreen: std(0x2c7a52, { metalness: 0.35, roughness: 0.45 }),
    roofRed: std(0x9e3d2a, { metalness: 0.3, roughness: 0.5 }),
    roofBlue: std(0x2b5d97, { metalness: 0.35, roughness: 0.45 }),
    turq: std(0x1d9cab, { metalness: 0.25, roughness: 0.28 }),
    glassDark: std(0x0d1b25, { metalness: 0.7, roughness: 0.08 }),
    ornament: new THREE.MeshStandardMaterial({ map: ornamentTexture(), roughness: 0.4, metalness: 0.2 }),
    stone: std(0xece3cf, { roughness: 0.85 }),
    greenMetal: std(0x276a44, { metalness: 0.5, roughness: 0.4 }),
    vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    track: std(0xb4533b, { roughness: 0.9 }),
    canopy: std(0xf4f4f0, { side: THREE.DoubleSide, roughness: 0.4 }),
    lampHead: new THREE.MeshStandardMaterial({ color: 0xfffbe8, emissive: 0xfff2cc, emissiveIntensity: 0.2 }),
    concrete: std(0xc9c6bf, { roughness: 0.85 }),
    lot: new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.9, color: 0xd8d8d8 }),
    lawn: new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95 }),
    plaza: new THREE.MeshStandardMaterial({ map: pavingTexture(), roughness: 0.8, color: 0xf4efe6 }),
    lines: std(0xf2f2ee, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  };
  for (let i = 0; i < 3; i++) {
    mats[`carpet${i}`] = new THREE.MeshStandardMaterial({ map: carpetTexture(i), side: THREE.DoubleSide, roughness: 0.95 });
  }
  return mats;
}

/** Ýerli geometriýany ýerleşdirmek */
function place(g, f) {
  if (f.ry) g.rotateY(f.ry);
  g.translate(f.x, f.y ?? 0, f.z);
  return g;
}

/** f çarçuwasyndaky ýerli nokady dünýä koordinatlaryna */
export function toWorld(f, lx, lz) {
  const c = Math.cos(f.ry || 0), s = Math.sin(f.ry || 0);
  return { x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c };
}

export class Arch {
  constructor(M, col) {
    this.M = M;
    this.col = col;
    this.footprints = [];
    this.flags = [];
    this.fountains = [];
    this.parking = [];
    this.extraMats = {};
    this.trees = [];
    this.benches = [];
    this.lamps = [];
  }

  add(key, g, f) {
    this.M.add(key, place(g, f));
  }

  /** Çaknyşma we boş ýer barlagy üçin esas (ýerli gönüburçluk) */
  foot(f, w, d, ox = 0, oz = 0, collide = true) {
    const pts = rectPts(ox, oz, w, d).map(([x, z]) => toWorld(f, x, z));
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
    const b = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
    this.footprints.push(b);
    if (collide) this.col.box(b.minX, b.minZ, b.maxX, b.maxZ, 'building');
    return b;
  }

  /** Nokat binalardan boşmy */
  free(x, z, r = 2) {
    for (const b of this.footprints) {
      if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return false;
    }
    return true;
  }

  label(f, text, w, h, ly, lz, { fg = '#d8b04a', bg = 'rgba(0,0,0,0)', lx = 0, ry = 0 } = {}) {
    const key = `label:${text}:${fg}:${bg}`;
    if (!this.extraMats[key]) {
      this.extraMats[key] = new THREE.MeshStandardMaterial({
        map: labelTexture(text, { fg, bg }), transparent: bg === 'rgba(0,0,0,0)', alphaTest: 0.1,
        roughness: 0.3, metalness: fg === '#d8b04a' ? 0.6 : 0, emissive: 0xffffff, emissiveIntensity: 0.05,
        emissiveMap: labelTexture(text, { fg, bg }),
      });
    }
    this.add(key, planeGeo(w, h, lx, ly, lz, ry), f);
  }

  flag(f, lx, lz, poleH, fw, fh) {
    const p = toWorld(f, lx, lz);
    this.add('marble', cylGeo(0.09, 0.14, poleH, 10, lx, 0, lz), f);
    this.add('gold', new THREE.SphereGeometry(0.22, 10, 8).translate(lx, poleH + 0.15, lz), f);
    this.flags.push({ x: p.x, y: (f.y ?? 0) + poleH - fh - 0.2, z: p.z, w: fw, h: fh, ry: (f.ry || 0) + Math.PI / 2 });
  }

  // ---------------------------------------------------------------------------
  /** Gatly ak mermer ýaşaýyş jaýy (aşaky gat — dükanlar) */
  resiTower(f, { w = 30, d = 18, floors = 12, crown = 0, shops = true } = {}) {
    const H = (shops ? 4.5 : 0) + floors * 3.2;
    const pts = rectPts(0, 0, w, d);
    const [uS, vS] = FS('resi');
    if (shops) {
      const [su, sv] = FS('shop');
      this.add('f_shop', prismWalls(pts, 0, 4.5, su, sv), f);
      this.add('marble', boxGeo(w + 1.6, 0.45, d + 1.6, 0, 4.4, 0), f);
    }
    this.add('f_resi', prismWalls(pts, shops ? 4.5 : 0, H, uS, vS), f);
    for (const [px, pz] of pts) this.add('marble', boxGeo(1.1, H + 0.6, 1.1, px, 0, pz), f);
    // orta oky boýunça mermer zolak
    this.add('marble', boxGeo(2.2, H - 5, 0.5, 0, shops ? 4.8 : 0.3, d / 2 + 0.2), f);
    this.add('marble', boxGeo(2.2, H - 5, 0.5, 0, shops ? 4.8 : 0.3, -d / 2 - 0.2), f);
    const cpts = rectPts(0, 0, w + 0.8, d + 0.8);
    this.add('ornament', prismWalls(cpts, H, H + 1.3, 4, 1.3), f);
    this.add('roof', capGeo(cpts, H + 1.3, 4), f);
    this.crown(f, crown, H + 1.3, Math.min(w, d));
    this.foot(f, w + 1.6, d + 1.6);
    return H;
  }

  crown(f, kind, y, size) {
    const r = size * 0.24;
    switch (kind % 4) {
      case 0: // gümmezli rotonda
        this.add('marble', cylGeo(r, r, 4.2, 20, 0, y, 0), f);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          this.add('marble', cylGeo(0.3, 0.3, 4.2, 8, Math.cos(a) * (r + 0.8), y, Math.sin(a) * (r + 0.8)), f);
        }
        this.add('ornament', cylGeo(r + 1.2, r + 1.2, 0.8, 20, 0, y + 4.2, 0), f);
        this.add('gold', domeGeo(r + 0.6, 0, y + 5, 0, 20, 1.3), f);
        this.add('gold', cylGeo(0.06, 0.3, 4, 8, 0, y + 5 + (r + 0.6) * 1.3 - 0.3, 0), f);
        break;
      case 1: { // altyn piramida
        const g = new THREE.ConeGeometry(size * 0.42, 7, 4);
        g.rotateY(Math.PI / 4);
        g.translate(0, y + 3.5, 0);
        this.add('gold', g, f);
        this.add('gold', cylGeo(0.05, 0.2, 3, 6, 0, y + 7, 0), f);
        break;
      }
      case 2: // dört burç diňjagazlary
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const x = sx * (size * 0.5 - 1.6), z = sz * (size * 0.5 - 1.6);
          this.add('marble', cylGeo(1.1, 1.1, 3.2, 12, x, y, z), f);
          this.add('gold', domeGeo(1.25, x, y + 3.2, z, 12, 1.4), f);
        }
        this.add('marble', boxGeo(size * 0.45, 3.4, size * 0.45, 0, y, 0), f);
        this.add('gold', new THREE.ConeGeometry(size * 0.3, 4, 8).translate(0, y + 5.4, 0), f);
        break;
      default: { // basgançakly üçek we ýyldyz
        this.add('marble', boxGeo(size * 0.62, 3.6, size * 0.62, 0, y, 0), f);
        this.add('ornament', prismWalls(rectPts(0, 0, size * 0.64, size * 0.64), y + 3.6, y + 4.4, 4, 0.8), f);
        this.add('roof', capGeo(rectPts(0, 0, size * 0.64, size * 0.64), y + 4.4, 4), f);
        const s = starGeo(1.6, 0.3);
        s.translate(0, y + 7, 0);
        this.add('gold', s, f);
        this.add('gold', cylGeo(0.08, 0.08, 2.6, 6, 0, y + 4.4, 0), f);
      }
    }
  }

  /** Iş merkezi diňi: basgançakly, aýna ýa-da mermer, altyn täç */
  officeTower(f, { w = 24, d = 24, h = 60, kind = 'glass', crown = 0 } = {}) {
    const [pu, pv] = FS('shop');
    const pod = rectPts(0, 0, w + 8, d + 8);
    this.add('f_shop', prismWalls(pod, 0, 7, pu, pv), f);
    this.add('ornament', prismWalls(rectPts(0, 0, w + 8.4, d + 8.4), 7, 8, 4, 1), f);
    this.add('roof', capGeo(rectPts(0, 0, w + 8.4, d + 8.4), 8, 4), f);
    const tiers = [[8, h * 0.62, 1], [h * 0.62, h * 0.84, 0.82], [h * 0.84, h, 0.64]];
    const [uS, vS] = FS(kind === 'glass' ? 'glass' : 'office');
    for (const [y0, y1, k] of tiers) {
      const pts = rectPts(0, 0, w * k, d * k);
      this.add(kind === 'glass' ? 'f_glass' : 'f_office', prismWalls(pts, y0, y1, uS, vS), f);
      // mermer burç gapyrgalary
      for (const [px, pz] of pts) this.add('marble', boxGeo(1.4, y1 - y0, 1.4, px, y0, pz), f);
      const cp = rectPts(0, 0, w * k + 0.6, d * k + 0.6);
      this.add('ornament', prismWalls(cp, y1, y1 + 1.0, 4, 1), f);
      this.add('roof', capGeo(cp, y1 + 1.0, 4), f);
    }
    const top = h + 1;
    if (crown % 2 === 0) {
      this.add('gold', cylGeo(w * 0.2, w * 0.28, 3, 16, 0, top, 0), f);
      this.add('gold', new THREE.ConeGeometry(w * 0.2, 9, 16).translate(0, top + 7.5, 0), f);
    } else {
      this.add('gold', new THREE.SphereGeometry(w * 0.18, 20, 14).translate(0, top + w * 0.16, 0), f);
      const s = starGeo(2.2, 0.4);
      s.translate(0, top + w * 0.36 + 2.4, 0);
      this.add('gold', s, f);
    }
    this.foot(f, w + 8, d + 8);
  }

  /** Ministrlik: sütünli portik we altyn gümmez */
  ministry(f, { w = 90, d = 26, h = 22, dome = true, label = null } = {}) {
    const [uS, vS] = FS('ministry');
    const pts = rectPts(0, 0, w, d);
    this.add('marble', boxGeo(w + 2, 1.2, d + 2), f);
    this.add('f_ministry', prismWalls(pts, 1.2, h, uS, vS), f);
    const cp = rectPts(0, 0, w + 1.2, d + 1.2);
    this.add('ornament', prismWalls(cp, h, h + 1.6, 4, 1.6), f);
    this.add('marble', prismWalls(rectPts(0, 0, w + 0.6, d + 0.6), h + 1.6, h + 2.6, 8, 8), f);
    this.add('roof', capGeo(rectPts(0, 0, w + 0.6, d + 0.6), h + 2.6, 4), f);
    // portik
    const pw = Math.min(w * 0.55, 56);
    const n = Math.floor(pw / 4.2);
    const zc = d / 2 + 4.6;
    for (let i = 0; i <= n; i++) {
      const x = -pw / 2 + (pw * i) / n;
      this.add('marble', cylGeo(0.85, 0.85, 0.6, 12, x, 1.2, zc), f);
      this.add('marble', cylGeo(0.58, 0.66, h - 3.4, 14, x, 1.8, zc), f);
      this.add('gold', cylGeo(0.9, 0.6, 1.0, 12, x, h - 1.6, zc), f);
    }
    this.add('marble', boxGeo(pw + 4, 1.8, 10.5, 0, h - 0.6, d / 2 + 4.2), f);
    // üçburç frontonly üçek
    const tw = pw / 2 + 2, th = 4.2;
    const tri = new THREE.Shape();
    tri.moveTo(-tw, 0); tri.lineTo(tw, 0); tri.lineTo(0, th); tri.closePath();
    const ped = new THREE.ExtrudeGeometry(tri, { depth: 10.5, bevelEnabled: false });
    ped.translate(0, h + 1.2, d / 2 - 1.05);
    this.add('marble', ped, f);
    // basgançaklar
    for (let k = 0; k < 4; k++) this.add('marble', boxGeo(pw + 6, 0.3 * (k + 1), 2, 0, 0, d / 2 + 15.5 - k * 1.6 + 1.2), f);
    if (label) this.label(f, label, Math.min(pw, 34), 1.6, h - 0.5, d / 2 + 9.48);
    if (dome) {
      const R = Math.min(d * 0.42, 13);
      const y = h + 2.6;
      this.add('marble', cylGeo(R, R, 5.5, 28, 0, y, 0), f);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        this.add('marble', boxGeo(0.7, 5.5, 0.7, Math.cos(a) * (R + 0.2), y, Math.sin(a) * (R + 0.2)), f);
      }
      this.add('ornament', cylGeo(R + 0.6, R + 0.6, 1.0, 28, 0, y + 5.5, 0), f);
      this.add('gold', domeGeo(R + 0.3, 0, y + 6.5, 0, 28, 1.28), f);
      const ty2 = y + 6.5 + (R + 0.3) * 1.28;
      this.add('marble', cylGeo(1.4, 1.4, 2.2, 12, 0, ty2 - 0.4, 0), f);
      this.add('gold', domeGeo(1.6, 0, ty2 + 1.8, 0, 12, 1.4), f);
      const s = starGeo(1.3, 0.25);
      s.translate(0, ty2 + 5.2, 0);
      this.add('gold', s, f);
    }
    this.flag(f, -pw / 2 - 6, d / 2 + 15, 14, 4.2, 2.8);
    this.flag(f, pw / 2 + 6, d / 2 + 15, 14, 4.2, 2.8);
    this.foot(f, w + 2, d + 2);
    this.foot(f, pw + 6, 18, 0, d / 2 + 8);
  }

  /** Dört minaraly metjit */
  mosque(f, { s = 44 } = {}) {
    const [uS, vS] = FS('ministry');
    const H = 17;
    this.add('marble', boxGeo(s + 3, 1.2, s + 3), f);
    this.add('f_ministry', prismWalls(rectPts(0, 0, s, s), 1.2, H, uS, vS), f);
    this.add('ornament', prismWalls(rectPts(0, 0, s + 1, s + 1), H, H + 1.5, 4, 1.5), f);
    this.add('roof', capGeo(rectPts(0, 0, s + 1, s + 1), H + 1.5, 4), f);
    const R = s * 0.31;
    const y = H + 1.5;
    this.add('marble', prismWalls(polyPts(0, 0, R + 1.4, 8, Math.PI / 8), y, y + 6.5, 8, 8), f);
    this.add('roof', capGeo(polyPts(0, 0, R + 1.4, 8, Math.PI / 8), y + 6.5, 4), f);
    this.add('ornament', cylGeo(R + 0.9, R + 0.9, 1.1, 32, 0, y + 6.5, 0), f);
    this.add('gold', domeGeo(R + 0.5, 0, y + 7.6, 0, 32, 1.22), f);
    const top = y + 7.6 + (R + 0.5) * 1.22;
    this.add('gold', cylGeo(0.12, 0.4, 5, 8, 0, top - 0.5, 0), f);
    this.add('gold', new THREE.TorusGeometry(1.0, 0.18, 8, 20, Math.PI * 1.4).translate(0, top + 5, 0), f);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = sx * s * 0.33, z = sz * s * 0.33;
      this.add('marble', cylGeo(3.6, 3.6, 2.6, 16, x, y, z), f);
      this.add('gold', domeGeo(3.8, x, y + 2.6, z, 16, 1.2), f);
      // minaralar
      const mx = sx * (s / 2 + 7), mz = sz * (s / 2 + 7);
      this.add('marble', prismWalls(polyPts(mx, mz, 2.6, 8, Math.PI / 8), 0, 8, 8, 8), f);
      this.add('marble', cylGeo(1.45, 1.8, 48, 16, mx, 8, mz), f);
      for (const by of [30, 46]) {
        this.add('gold', cylGeo(2.5, 2.0, 1.1, 16, mx, by, mz), f);
        this.add('marble', cylGeo(2.5, 2.5, 0.9, 16, mx, by + 1.1, mz, true), f);
      }
      this.add('marble', cylGeo(1.2, 1.2, 6, 12, mx, 56, mz), f);
      this.add('gold', new THREE.ConeGeometry(1.45, 8, 16).translate(mx, 66, mz), f);
      this.add('gold', new THREE.SphereGeometry(0.35, 8, 6).translate(mx, 70.4, mz), f);
      this.foot(f, 5.4, 5.4, mx, mz);
    }
    // girelge portaly
    this.add('marble', boxGeo(16, 23, 3.4, 0, 0, s / 2 + 1.7), f);
    this.add('ornament', prismWalls(rectPts(0, s / 2 + 1.7, 16.4, 3.8), 23, 24.2, 4, 1.2), f);
    const arch = new THREE.Shape();
    arch.moveTo(-4.5, 0); arch.lineTo(-4.5, 11); arch.absarc(0, 11, 4.5, Math.PI, 0, true); arch.lineTo(4.5, 0); arch.closePath();
    const ag = new THREE.ShapeGeometry(arch, 12);
    ag.translate(0, 1.2, s / 2 + 3.42);
    this.add('glassDark', ag, f);
    this.foot(f, s + 3, s + 3);
    this.foot(f, 16, 4, 0, s / 2 + 1.7);
  }

  /** Bitaraplyk ýadygärligine meňzeş diň: üç basgançakly binýat, altyn täç we sekiz burçly ýyldyz */
  monument(f) {
    let y = 0;
    for (const [r, h] of [[16, 1.2], [12.5, 1.2], [9, 1.4]]) {
      const p = polyPts(0, 0, r, 8, Math.PI / 8);
      this.add('marble', prismWalls(p, y, y + h, 4, 4), f);
      this.add('marble', capGeo(p, y + h, 4), f);
      this.add('gold', prismWalls(polyPts(0, 0, r + 0.05, 8, Math.PI / 8), y + h - 0.25, y + h - 0.05, 8, 8), f);
      y += h;
    }
    const tower = new THREE.CylinderGeometry(2.3, 3.7, 52, 8);
    tower.rotateY(Math.PI / 8);
    tower.translate(0, y + 26, 0);
    this.add('marble', tower, f);
    for (let k = 1; k <= 4; k++) {
      const yy = y + k * 11;
      const r = 3.7 - (1.4 * (yy - y)) / 52 + 0.18;
      const band = new THREE.CylinderGeometry(r, r, 0.9, 8);
      band.rotateY(Math.PI / 8);
      band.translate(0, yy, 0);
      this.add('gold', band, f);
    }
    const top = y + 52;
    this.add('gold', cylGeo(2.6, 2.2, 1.4, 16, 0, top, 0), f);
    this.add('gold', new THREE.SphereGeometry(2.6, 20, 14).scale(1, 1.25, 1).translate(0, top + 3.6, 0), f);
    for (const ry of [0, Math.PI / 2]) {
      const s = starGeo(3.4, 0.45);
      s.rotateY(ry);
      s.translate(0, top + 10, 0);
      this.add('gold', s, f);
    }
    // binýadyň dört tarapynda heýkel postamentleri
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const x = Math.cos(a) * 11, z = Math.sin(a) * 11;
      this.add('marble', boxGeo(1.8, 2.4, 1.8, x, 2.4, z), f);
      this.add('gold', new THREE.SphereGeometry(0.8, 12, 10).translate(x, 5.6, z), f);
    }
    const c = toWorld(f, 0, 0);
    this.col.circle(c.x, c.z, 16, 'building');
    this.footprints.push({ minX: c.x - 16, maxX: c.x + 16, minZ: c.z - 16, maxZ: c.z + 16 });
  }

  /** Hususy jaý howlusy bilen */
  house(f, { w = 12, d = 10, floors = 1, roof = 'roofGreen', lotW = 24, lotD = 26, gate = true } = {}) {
    const H = floors * 3.0 + 0.4;
    const [uS, vS] = FS('house');
    this.add('stone', boxGeo(w + 0.6, 0.4, d + 0.6), f);
    this.add('f_house', prismWalls(rectPts(0, 0, w, d), 0.4, H, uS, vS), f);
    const g = new THREE.ConeGeometry(1, 1, 4);
    g.rotateY(Math.PI / 4);
    g.scale((w / Math.SQRT2) * 1.18, 2.6, (d / Math.SQRT2) * 1.18);
    g.translate(0, H + 1.3, 0);
    this.add(roof, g, f);
    // eýwan (öňki aýwan)
    this.add('stone', boxGeo(w * 0.6, 0.25, 2.6, 0, 0, d / 2 + 1.3), f);
    for (const x of [-w * 0.28, w * 0.28]) this.add('marble', cylGeo(0.16, 0.16, 2.8, 8, x, 0.25, d / 2 + 2.4), f);
    this.add(roof, boxGeo(w * 0.62, 0.15, 2.9, 0, 3.0, d / 2 + 1.35), f);
    this.foot(f, w + 0.6, d + 0.6);
    if (lotW) this.lotWall(f, lotW, lotD, gate);
  }

  lotWall(f, W, D, gate = true) {
    const t = 0.3, h = 2.2;
    const z0 = D / 2;
    this.add('stone', boxGeo(W, h, t, 0, 0, -z0), f);
    this.add('stone', boxGeo(t, h, D, -W / 2, 0, 0), f);
    this.add('stone', boxGeo(t, h, D, W / 2, 0, 0), f);
    const gw = gate ? 4 : 0;
    const side = (W - gw) / 2;
    this.add('stone', boxGeo(side, h, t, -W / 2 + side / 2, 0, z0), f);
    this.add('stone', boxGeo(side, h, t, W / 2 - side / 2, 0, z0), f);
    if (gate) this.add('greenMetal', boxGeo(gw, 2.0, 0.1, 0, 0, z0), f);
    for (const [lx, lz, w, d] of [[0, -z0, W, t], [-W / 2, 0, t, D], [W / 2, 0, t, D], [0, z0, W, t]]) this.foot(f, w, d, lx, lz);
  }

  /** 4–6 gatly ýaşaýyş jaýy (ýaşaýyş zolagy) */
  lowRise(f, { w = 50, d = 14, floors = 5, roof = 'roofGreen' } = {}) {
    const H = floors * 3.2;
    const [uS, vS] = FS('resi');
    this.add('marble', boxGeo(w + 1, 0.8, d + 1), f);
    this.add('f_resi', prismWalls(rectPts(0, 0, w, d), 0.8, H, uS, vS), f);
    this.add('ornament', prismWalls(rectPts(0, 0, w + 0.6, d + 0.6), H, H + 1, 4, 1), f);
    const g = new THREE.ConeGeometry(1, 1, 4);
    g.rotateY(Math.PI / 4);
    g.scale((w / Math.SQRT2) * 1.06, 3, (d / Math.SQRT2) * 1.06);
    g.translate(0, H + 2.5, 0);
    this.add(roof, g, f);
    for (const x of [-w / 4, w / 4]) {
      this.add('marble', boxGeo(3.2, 3, 1.6, x, 0, d / 2 + 0.8), f);
      this.add(roof, boxGeo(3.6, 0.2, 2.0, x, 3, d / 2 + 0.8), f);
    }
    this.foot(f, w + 1, d + 2);
  }

  /** Merkezi bazar: gök gümmezli zal, söwda hatarlary we halylar */
  bazaar(f) {
    const W = 72, D = 36, H = 11;
    const [uS, vS] = FS('ministry');
    this.add('marble', boxGeo(W + 2, 0.8, D + 2), f);
    this.add('f_ministry', prismWalls(rectPts(0, 0, W, D), 0.8, H, uS, vS), f);
    this.add('ornament', prismWalls(rectPts(0, 0, W + 1, D + 1), H, H + 1.4, 4, 1.4), f);
    this.add('roof', capGeo(rectPts(0, 0, W + 1, D + 1), H + 1.4, 4), f);
    this.add('marble', cylGeo(12.5, 12.5, 3.2, 32, 0, H + 1.4, 0), f);
    this.add('turq', domeGeo(12.8, 0, H + 4.6, 0, 32, 0.95), f);
    this.add('gold', cylGeo(0.1, 0.35, 4, 8, 0, H + 4.6 + 12, 0), f);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = sx * W / 2, z = sz * D / 2;
      this.add('marble', cylGeo(2.6, 2.8, 16, 16, x, 0, z), f);
      this.add('turq', domeGeo(2.9, x, 16, z, 16, 1.3), f);
    }
    this.add('marble', boxGeo(18, 16.5, 3, 0, 0, D / 2 + 1.5), f);
    const arch = new THREE.Shape();
    arch.moveTo(-5, 0); arch.lineTo(-5, 8.5); arch.absarc(0, 8.5, 5, Math.PI, 0, true); arch.lineTo(5, 0); arch.closePath();
    const ag = new THREE.ShapeGeometry(arch, 12);
    ag.translate(0, 0.8, D / 2 + 3.02);
    this.add('glassDark', ag, f);
    this.label(f, 'MERKEZI BAZAR', 16, 1.8, 14.2, D / 2 + 3.04, { fg: '#ffffff', bg: '#1d6f8a' });
    this.foot(f, W + 6, D + 6);
  }

  /** Söwda hatarlary: reňkli sakwalar */
  stalls(f, rows, cols, rand) {
    const colors = [0xc8202f, 0x1d8f4e, 0x1d4a9a, 0xf2b31c, 0xe86a1a, 0x6b2b8f];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * 4.2, z = (r - (rows - 1) / 2) * 9;
        const col = colors[Math.floor(rand() * colors.length)];
        const parts = [
          colorize(boxGeo(3.6, 1.0, 1.6, x, 0, z + 0.9), 0x8a6a45),
          colorize(boxGeo(3.4, 0.35, 1.2, x, 1.0, z + 0.9), [0xe94f37, 0x4caf50, 0xffc107, 0x8bc34a][Math.floor(rand() * 4)]),
          colorize(boxGeo(4.0, 0.12, 3.4, x, 2.5, z + 0.4), col),
          colorize(boxGeo(0.08, 2.5, 0.08, x - 1.9, 0, z + 2), 0xdddddd),
          colorize(boxGeo(0.08, 2.5, 0.08, x + 1.9, 0, z + 2), 0xdddddd),
          colorize(boxGeo(3.8, 2.4, 0.1, x, 0, z - 1.2), 0xe8dcc0),
        ];
        for (const p of parts) this.add('vc', p, f);
      }
    }
    this.foot(f, cols * 4.2, rows * 9, 0, 0, false);
  }

  /** Halylar asylan çarçuwa */
  carpets(f, n, rand) {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 3.0;
      this.add('concrete', cylGeo(0.05, 0.05, 3.2, 6, x - 1.4, 0, 0), f);
      this.add('concrete', boxGeo(3, 0.08, 0.08, x, 3.15, 0), f);
      this.add(`carpet${Math.floor(rand() * 3)}`, planeGeo(2.2, 2.9, x, 0.2, 0, 0, false), f);
    }
    this.add('concrete', cylGeo(0.05, 0.05, 3.2, 6, (n / 2) * 3.0 - 1.4 + 0.0, 0, 0), f);
  }

  /** Mekdep (U görnüşli) we sport meýdançasy */
  school(f) {
    const [uS, vS] = FS('resi');
    const H = 3 * 3.6;
    for (const [w, d, x, z] of [[64, 16, 0, 0], [14, 30, -25, -23], [14, 30, 25, -23]]) {
      const pts = rectPts(x, z, w, d);
      this.add('marble', boxGeo(w + 1, 0.8, d + 1, x, 0, z), f);
      this.add('f_resi', prismWalls(pts, 0.8, H, uS, vS), f);
      this.add('ornament', prismWalls(rectPts(x, z, w + 0.6, d + 0.6), H, H + 1, 4, 1), f);
      this.add('roofGreen', capGeo(rectPts(x, z, w + 0.6, d + 0.6), H + 1, 4), f);
      this.foot(f, w + 1, d + 1, x, z);
    }
    for (const x of [-6, -2, 2, 6]) this.add('marble', cylGeo(0.4, 0.45, 7, 12, x, 0.8, 11), f);
    this.add('marble', boxGeo(15, 1, 5, 0, 7.8, 10), f);
    this.add('roofGreen', boxGeo(15.4, 0.3, 5.4, 0, 8.8, 10), f);
    this.label(f, 'MEKDEP', 12, 1.8, H - 2.4, 8.06, { fg: '#0f6a48', bg: '#ffffff' });
    this.flag(f, -12, 16, 11, 3.6, 2.4);
  }

  sportsField(f, w, d) {
    this.add('lawn', capGeo(rectPts(0, 0, w, d), 0.03, 10), f);
    const L = (lw, ld, x, z) => this.add('lines', capGeo(rectPts(x, z, lw, ld), 0.05, 1), f);
    L(w - 2, 0.15, 0, -d / 2 + 1); L(w - 2, 0.15, 0, d / 2 - 1); L(0.15, d - 2, -w / 2 + 1, 0); L(0.15, d - 2, w / 2 - 1, 0); L(0.15, d - 2, 0, 0);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 1);
      this.add('canopy', boxGeo(0.12, 2.2, 0.12, x, 0, -3.6), f);
      this.add('canopy', boxGeo(0.12, 2.2, 0.12, x, 0, 3.6), f);
      this.add('canopy', boxGeo(0.12, 0.12, 7.3, x, 2.2, 0), f);
    }
  }

  /** Stadion (ellips) */
  stadium(f, { rx = 74, rz = 54 } = {}) {
    const n = 64;
    const ell = (k, y = 0) => polyPts(0, 0, rx * k, n, 0, rz * k);
    const [uS, vS] = FS('ministry');
    this.add('f_ministry', prismWalls(ell(1), 0, 18, uS, vS), f);
    this.add('ornament', prismWalls(ell(1.004), 18, 19.6, 4, 1.6), f);
    this.add('marble', prismWalls(ell(0.985), 2, 19.6, 8, 8, true, true), f);
    // tribunalar
    const pos = [], col = [];
    const a = 0.6, b = 0.985, ya = 1.4, yb = 18.4;
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2;
      const P = (t, k, y) => [Math.cos(t) * rx * k, y, Math.sin(t) * rz * k];
      const A = P(t0, a, ya), B = P(t1, a, ya), C = P(t1, b, yb), Dd = P(t0, b, yb);
      pos.push(...A, ...B, ...C, ...A, ...C, ...Dd);
      const cc = new THREE.Color(i % 8 < 4 ? 0x1d8f4e : 0xf2f2f2);
      for (let k = 0; k < 6; k++) col.push(cc.r, cc.g, cc.b);
    }
    const st = new THREE.BufferGeometry();
    st.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    st.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    st.computeVertexNormals();
    this.add('vc', st, f);
    this.add('lawn', capGeo(ell(0.6), 1.4, 10), f);
    this.add('track', capGeo(ell(0.6), 1.42, 4), f);
    this.add('lawn', capGeo(ell(0.52), 1.45, 10), f);
    // örtük halkasy
    const shape = new THREE.Shape(ell(1.03).map(([x, z]) => new THREE.Vector2(x, -z)));
    shape.holes.push(new THREE.Path(ell(0.8).map(([x, z]) => new THREE.Vector2(x, -z))));
    const ring = new THREE.ShapeGeometry(shape);
    ring.rotateX(-Math.PI / 2);
    ring.translate(0, 21.5, 0);
    this.add('canopy', ring, f);
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2;
      this.add('marble', cylGeo(0.35, 0.35, 2.4, 8, Math.cos(t) * rx * 1.0, 19.6, Math.sin(t) * rz * 1.0), f);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = sx * rx * 0.86, z = sz * rz * 0.86;
      this.add('concrete', cylGeo(0.4, 0.7, 34, 8, x, 0, z), f);
      this.add('concrete', boxGeo(5, 3, 0.6, x, 34, z, Math.atan2(sx, sz)), f);
      this.add('lampHead', boxGeo(4.4, 2.4, 0.2, x - sx * 0.25, 34.3, z - sz * 0.25, Math.atan2(sx, sz)), f);
    }
    this.label(f, 'OLIMPIÝA STADIONY', 30, 3, 13.5, rz + 0.3, { fg: '#d8b04a' });
    const c = toWorld(f, 0, 0);
    const rr = Math.max(rx, rz);
    this.footprints.push({ minX: c.x - rr, maxX: c.x + rr, minZ: c.z - rr, maxZ: c.z + rr });
    // ellips çaknyşmasy: birnäçe tegelek
    for (let i = 0; i < 24; i++) {
      const t = (i / 24) * Math.PI * 2;
      const p = toWorld(f, Math.cos(t) * rx * 0.92, Math.sin(t) * rz * 0.92);
      this.col.circle(p.x, p.z, Math.min(rx, rz) * 0.24, 'building');
    }
    this.col.circle(c.x, c.z, Math.min(rx, rz) * 0.9, 'building');
  }

  /** Hassahana: merkezi korpus we iki ganat */
  hospital(f) {
    const [uS, vS] = FS('office');
    for (const [w, d, h, x, z] of [[46, 22, 26, 0, 0], [18, 44, 18, -32, -10], [18, 44, 18, 32, -10]]) {
      this.add('marble', boxGeo(w + 1, 1, d + 1, x, 0, z), f);
      this.add('f_office', prismWalls(rectPts(x, z, w, d), 1, h, uS, vS), f);
      this.add('ornament', prismWalls(rectPts(x, z, w + 0.6, d + 0.6), h, h + 1.2, 4, 1.2), f);
      this.add('roof', capGeo(rectPts(x, z, w + 0.6, d + 0.6), h + 1.2, 4), f);
      this.foot(f, w + 1, d + 1, x, z);
    }
    this.add('glassDark', new THREE.CylinderGeometry(6, 6, 6, 24, 1, false, 0, Math.PI).translate(0, 4, 11), f);
    this.add('marble', boxGeo(14, 0.8, 8, 0, 4.2, 15), f);
    this.label(f, 'HASSAHANA', 18, 2.4, 20.5, 11.06, { fg: '#0f6a48', bg: '#ffffff' });
    this.add('gold', domeGeo(5, 0, 27.2, 0, 20, 1.2), f);
  }

  /** Söwda merkezi: aýna gümmezli */
  shopCenter(f, { w = 46, d = 46, h = 14 } = {}) {
    const [uS, vS] = FS('shop');
    this.add('f_shop', prismWalls(rectPts(0, 0, w, d), 0, h, uS, vS), f);
    this.add('ornament', prismWalls(rectPts(0, 0, w + 0.8, d + 0.8), h, h + 1.4, 4, 1.4), f);
    this.add('roof', capGeo(rectPts(0, 0, w + 0.8, d + 0.8), h + 1.4, 4), f);
    this.add('glassDark', domeGeo(Math.min(w, d) * 0.3, 0, h + 1.4, 0, 28, 0.7), f);
    for (const x of [-w / 2 + 3, w / 2 - 3]) for (const z of [-d / 2 + 3, d / 2 - 3]) {
      this.add('gold', new THREE.ConeGeometry(1.4, 4, 8).translate(x, h + 3.4, z), f);
    }
    this.label(f, 'SÖWDA MERKEZI', 20, 2.2, h - 3.2, d / 2 + 0.06, { fg: '#d8b04a', bg: '#132530' });
    this.foot(f, w + 1, d + 1);
  }

  /** Ýangyç guýujy beket */
  gasStation(f) {
    this.add('lot', capGeo(rectPts(0, 0, 44, 30), 0.03, 8), f);
    for (const [x, z] of [[-9, -4], [9, -4], [-9, 6], [9, 6]]) this.add('marble', cylGeo(0.4, 0.4, 5.4, 12, x, 0, z), f);
    this.add('vc', colorize(boxGeo(26, 1.1, 16, 0, 5.4, 1), 0xf6f6f4), f);
    this.add('vc', colorize(boxGeo(26.2, 0.45, 16.2, 0, 5.75, 1), 0x1d8f4e), f);
    for (const x of [-6, 0, 6]) {
      this.add('vc', colorize(boxGeo(0.9, 1.6, 0.6, x, 0, 1), 0xe8e8e8), f);
      this.add('vc', colorize(boxGeo(0.92, 0.3, 0.62, x, 1.3, 1), 0x1d8f4e), f);
      this.add('concrete', boxGeo(1.8, 0.2, 3.8, x, 0, 1), f);
    }
    const [uS, vS] = FS('shop');
    this.add('f_shop', prismWalls(rectPts(0, -12, 16, 7), 0, 4.2, uS, vS), f);
    this.add('roof', capGeo(rectPts(0, -12, 16.4, 7.4), 4.2, 4), f);
    this.foot(f, 16.4, 7.4, 0, -12);
    this.add('marble', boxGeo(0.6, 7, 0.6, 18, 0, 12), f);
    this.label(f, 'AI-92  AI-95', 4.2, 1.6, 7, 12.32, { fg: '#ffffff', bg: '#1d8f4e', lx: 18 });
    this.label(f, 'BENZIN', 4.2, 1.1, 8.6, 12.32, { fg: '#1d8f4e', bg: '#ffffff', lx: 18 });
    for (const [x, z] of [[-9, -4], [9, -4], [-9, 6], [9, 6]]) {
      const p = toWorld(f, x, z);
      this.col.circle(p.x, p.z, 0.5, 'pole');
    }
  }

  /** Ýol polisiýasynyň posty */
  policePost(f) {
    const [uS, vS] = FS('house');
    this.add('f_house', prismWalls(rectPts(0, 0, 9, 8), 0, 6, uS, vS), f);
    this.add('roof', capGeo(rectPts(0, 0, 9.4, 8.4), 6, 4), f);
    this.add('glassDark', prismWalls(polyPts(0, 0, 2.6, 8, Math.PI / 8), 6, 8.6, 4, 4), f);
    this.add('roofBlue', new THREE.ConeGeometry(3.2, 1.6, 8).translate(0, 9.4, 0), f);
    this.label(f, 'ÝOL POLISIÝASY', 8, 1.0, 4.6, 4.06, { fg: '#ffffff', bg: '#1d4a9a' });
    this.foot(f, 9.4, 8.4);
    this.flag(f, 6.5, 4, 9, 2.4, 1.6);
  }

  /** Şäher derwezesi ýoluň üstünde */
  cityGate(f, span) {
    const half = span / 2;
    for (const s of [-1, 1]) {
      const x = s * (half + 1.6);
      this.add('marble', boxGeo(3.2, 1.5, 3.6, x, 0, 0), f);
      this.add('marble', boxGeo(2.6, 17, 3.0, x, 1.5, 0), f);
      this.add('ornament', prismWalls(rectPts(x, 0, 2.8, 3.2), 13.5, 14.8, 4, 1.3), f);
      this.add('gold', domeGeo(1.6, x, 18.5, 0, 12, 1.6), f);
      this.add('gold', cylGeo(0.06, 0.2, 2.5, 6, x, 20.8, 0), f);
      const p = toWorld(f, x, 0);
      this.col.box(p.x - 2, p.z - 2, p.x + 2, p.z + 2, 'building');
    }
    this.add('marble', boxGeo(span + 6.4, 3.2, 2.6, 0, 13.4, 0), f);
    this.add('ornament', prismWalls(rectPts(0, 0, span + 6.6, 2.8), 16.6, 17.6, 4, 1), f);
    for (const [ry, lz] of [[0, 1.32], [Math.PI, -1.32]]) this.label(f, 'AŞGABAT', 14, 2.4, 13.8, lz, { ry, fg: '#d8b04a' });
    const s = starGeo(2.2, 0.35);
    s.translate(0, 20.2, 0);
    this.add('gold', s, f);
  }

  /** Awtoduralga: [{x, z, heading}] ýerleri gaýtarýar */
  parkingLot(f, w, d, { rows = 2 } = {}) {
    this.add('lot', capGeo(rectPts(0, 0, w, d), 0.025, 8), f);
    const bays = [];
    const bw = 2.7, depth = 5.4;
    const n = Math.floor((w - 2) / bw);
    for (let r = 0; r < rows; r++) {
      const zc = r === 0 ? -d / 2 + depth / 2 + 0.5 : d / 2 - depth / 2 - 0.5;
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + 1 + i * bw;
        this.add('lines', capGeo(rectPts(x, zc, 0.12, depth), 0.04, 1), f);
        if (i < n) {
          const p = toWorld(f, x + bw / 2, zc);
          bays.push({ x: p.x, z: p.z, y: (f.y ?? 0) + 0.03, heading: (f.ry || 0) + (r === 0 ? 0 : Math.PI) });
        }
      }
    }
    this.parking.push(...bays);
    return bays;
  }

  plaza(f, w, d, y = 0.012) {
    this.add('plaza', capGeo(rectPts(0, 0, w, d), y, 4), f);
  }

  lawn(f, w, d, y = 0.01) {
    this.add('lawn', capGeo(rectPts(0, 0, w, d), y, 10), f);
  }

  /** Bildiriş tagtasy (iki direg) */
  billboard(f, idx) {
    for (const x of [-3, 3]) this.add('concrete', cylGeo(0.18, 0.22, 4.4, 8, x, 0, -0.2), f);
    this.add('concrete', boxGeo(8.6, 4.4, 0.3, 0, 4.2, -0.35), f);
    const key = `billboard${idx}`;
    if (!this.extraMats[key]) {
      const map = billboardTexture(idx);
      this.extraMats[key] = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.15, roughness: 0.5 });
    }
    this.add(key, planeGeo(8.2, 4.1, 0, 4.35, -0.19), f);
    this.foot(f, 8.6, 0.8, 0, -0.3, false);
    for (const x of [-3, 3]) { const p = toWorld(f, x, -0.2); this.col.circle(p.x, p.z, 0.3, 'pole'); }
    return key;
  }

  /** Oturgyç */
  bench(f) {
    this.add('vc', colorize(boxGeo(1.8, 0.08, 0.5, 0, 0.42, 0), 0x8a5a32), f);
    this.add('vc', colorize(boxGeo(1.8, 0.45, 0.06, 0, 0.5, -0.24), 0x8a5a32), f);
    for (const x of [-0.75, 0.75]) this.add('vc', colorize(boxGeo(0.08, 0.42, 0.45, x, 0, 0), 0x333333), f);
  }

  /** Awtobus duralgasy */
  busShelter(f) {
    for (const x of [-2.1, 2.1]) this.add('marble', cylGeo(0.07, 0.07, 2.6, 8, x, 0, -0.6), f);
    this.add('vc', colorize(boxGeo(4.6, 0.14, 1.9, 0, 2.6, 0), 0xf4f4f2), f);
    this.add('vc', colorize(boxGeo(4.7, 0.12, 2.0, 0, 2.74, 0), 0x1d8f4e), f);
    this.add('glassDark', boxGeo(4.2, 1.8, 0.05, 0, 0.6, -0.8), f);
    this.add('vc', colorize(boxGeo(3.4, 0.08, 0.45, 0, 0.45, -0.5), 0x8a5a32), f);
    this.label(f, 'AWTOBUS', 1.6, 0.35, 2.32, 0.96, { fg: '#ffffff', bg: '#1d8f4e', lx: 1.2 });
    this.foot(f, 4.6, 1.9, 0, 0, false);
  }
}
