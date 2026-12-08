// Ýol belgileriniň 3D görnüşi we interfeýs üçin suratlary.
// Ähli belgi ýüzleri bir ýa-da birnäçe tekstura atlasyna çekilýär we birleşdirilen
// geometriýa hökmünde çyzylýar (müňlerçe aýry obýekt bolmaz ýaly).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getSign, drawSign } from './signCatalog.js';

const PAGE = 2048;
const BASE = 200;     // atlasda 256 birlikli belginiň pikselleri
const PAD = 6;

// ---------------- Interfeýs üçin suratlar ----------------
const iconCache = new Map();
/** Belginiň kiçi suraty (data URL) */
export function signIcon(id, params = {}, px = 96) {
  const key = `${id}|${params.value ?? ''}|${params.text ?? ''}|${px}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const e = getSign(id);
  if (!e) return '';
  const k = px / Math.max(e.w, e.h);
  const cv = document.createElement('canvas');
  cv.width = Math.round(e.w * k);
  cv.height = Math.round(e.h * k);
  const ctx = cv.getContext('2d');
  ctx.scale(k, k);
  drawSign(ctx, id, params);
  const url = cv.toDataURL();
  iconCache.set(key, url);
  return url;
}

// ---------------- Atlas ----------------
class Atlas {
  constructor() {
    this.pages = [];
    this.entries = new Map();
  }

  newPage() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = PAGE;
    const page = { cv, ctx: cv.getContext('2d'), x: PAD, y: PAD, rowH: 0 };
    this.pages.push(page);
    return page;
  }

  get(id, params = {}) {
    const key = `${id}|${params.value ?? ''}|${params.text ?? ''}|${JSON.stringify(params.board ?? '')}`;
    if (this.entries.has(key)) return this.entries.get(key);
    const e = getSign(id);
    const w = Math.ceil((e.w / 256) * BASE), h = Math.ceil((e.h / 256) * BASE);
    let page = this.pages[this.pages.length - 1] ?? this.newPage();
    if (page.x + w + PAD > PAGE) { page.x = PAD; page.y += page.rowH + PAD; page.rowH = 0; }
    if (page.y + h + PAD > PAGE) { page = this.newPage(); }
    const x = page.x, y = page.y;
    page.x += w + PAD;
    page.rowH = Math.max(page.rowH, h);
    page.ctx.save();
    page.ctx.translate(x, y);
    page.ctx.scale(BASE / 256, BASE / 256);
    drawSign(page.ctx, id, params);
    page.ctx.restore();
    const entry = {
      pageIndex: this.pages.indexOf(page),
      u0: x / PAGE, u1: (x + w) / PAGE, v0: 1 - (y + h) / PAGE, v1: 1 - y / PAGE,
      aspect: e.h / e.w, units: e.w,
    };
    this.entries.set(key, entry);
    return entry;
  }
}

function setQuadUV(g, a, flip = false) {
  const uv = g.attributes.uv;
  // PlaneGeometry: 0 — çep ýokary, 1 — sag ýokary, 2 — çep aşak, 3 — sag aşak
  const L = flip ? a.u1 : a.u0, R = flip ? a.u0 : a.u1;
  uv.setXY(0, L, a.v1); uv.setXY(1, R, a.v1); uv.setXY(2, L, a.v0); uv.setXY(3, R, a.v0);
}

const POLE_R = 0.045;

/**
 * Belgileri ýygnaýar we bir gezekde birleşdirilen meshlere öwürýär.
 * addPost(x, z, face, items, opts) — face: belginiň ýüzüniň seredýän ugry (radian).
 */
export class SignBatch {
  constructor() {
    this.atlas = new Atlas();
    this.quads = [];   // {pageIndex, front: geo, back: geo}
    this.poles = [];
    this.colliders = [];
  }

  /** items: [{ id, params, width }] — ýokardan aşak tertipde bir diregiň üstünde */
  addPost(x, z, face, items, { top = 3.0, twoPoles = false } = {}) {
    let cursor = top;
    for (const it of items) {
      const a = this.atlas.get(it.id, it.params);
      const w = it.width ?? (a.units / 256) * 0.9;
      const h = w * a.aspect;
      const cy = cursor - h / 2;
      cursor -= h + 0.06;
      const front = new THREE.PlaneGeometry(w, h);
      setQuadUV(front, a);
      front.translate(0, cy, POLE_R + 0.03);
      const back = new THREE.PlaneGeometry(w, h);
      setQuadUV(back, a, true);
      back.rotateY(Math.PI);
      back.translate(0, cy, POLE_R + 0.02);
      for (const g of [front, back]) { g.rotateY(face); g.translate(x, 0, z); }
      this.quads.push({ pageIndex: a.pageIndex, front, back });
      it._w = w;
    }
    const bottom = Math.max(0, cursor);
    const poleTop = top - 0.02;
    const offs = twoPoles ? [-(items[0]._w ?? 1) * 0.33, (items[0]._w ?? 1) * 0.33] : [0];
    for (const o of offs) {
      const g = new THREE.CylinderGeometry(POLE_R, POLE_R, poleTop, 8);
      g.translate(o, poleTop / 2, 0);
      g.rotateY(face);
      g.translate(x, 0, z);
      this.poles.push(g);
      const px = x + Math.cos(face) * o, pz = z - Math.sin(face) * o;
      this.colliders.push({ minX: px - 0.1, maxX: px + 0.1, minZ: pz - 0.1, maxZ: pz + 0.1 });
    }
    return bottom;
  }

  /** Bir gezekde mesh-leri döredýär; gije üçin ýüz materiallaryny gaýtarýar */
  build(scene, y0 = 0) {
    this.frontMaterials = [];
    this.atlas.pages.forEach((page, idx) => {
      const tex = new THREE.CanvasTexture(page.cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const frontMat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.5, roughness: 0.45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22,
      });
      const backMat = new THREE.MeshStandardMaterial({ color: 0x8d949b, map: tex, alphaTest: 0.5, metalness: 0.35, roughness: 0.55 });
      backMat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <map_fragment>',
          '#ifdef USE_MAP\n diffuseColor.a *= texture2D( map, vMapUv ).a;\n#endif',
        );
      };
      backMat.customProgramCacheKey = () => 'sign-back';
      const fronts = this.quads.filter((q) => q.pageIndex === idx);
      if (!fronts.length) return;
      const fm = new THREE.Mesh(mergeGeometries(fronts.map((q) => q.front)), frontMat);
      const bm = new THREE.Mesh(mergeGeometries(fronts.map((q) => q.back)), backMat);
      fm.castShadow = bm.castShadow = true;
      fm.position.y = bm.position.y = y0;
      scene.add(fm, bm);
      this.frontMaterials.push(frontMat);
    });
    if (this.poles.length) {
      const pm = new THREE.Mesh(
        mergeGeometries(this.poles),
        new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.4 }),
      );
      pm.castShadow = true;
      pm.position.y = y0;
      scene.add(pm);
    }
    return this.frontMaterials;
  }
}
