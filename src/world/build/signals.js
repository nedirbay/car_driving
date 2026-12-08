// Ýol belgileriniň dünýädäki diregleri we swetoforlar (çyralary wagta görä ýanýar).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pointOn } from '../network.js';
import { signs } from '../regulation.js';
import { lightNodes, lightState, axisOf } from '../trafficLights.js';
import { SignBatch } from '../signs.js';
import { CURB_H } from './roads.js';

const ORDER = { 2: 0, 1: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 };

/** Belgiler: birmeňzeş ýerdäki belgiler bir diregde jemlenýär */
export function buildSigns(scene, col) {
  const batch = new SignBatch();
  const groups = new Map();
  for (const sg of signs) {
    const key = `${sg.ds.id}|${sg.side}|${Math.round(sg.s / 3)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(sg);
  }
  const posts = [];
  for (const list of groups.values()) {
    const sg0 = list[0];
    const ds = sg0.ds;
    const s = list.reduce((a, b) => a + b.s, 0) / list.length;
    let lat;
    const off = ds.rural ? 1.6 : 0.9;
    if (sg0.side === 'right') lat = ds.surfHalf + off;
    else if (sg0.side === 'left') lat = ds.median ? ds.median / 2 - 0.7 : -(ds.surfHalf + off);
    else lat = 0;
    const p = pointOn(ds, s, lat);
    const items = [];
    list.sort((a, b) => (ORDER[a.id[0]] ?? 9) - (ORDER[b.id[0]] ?? 9));
    let wide = false;
    for (const sg of list) {
      const params = { value: sg.value, text: sg.text, board: sg.board };
      items.push({ id: sg.id, params, width: sg.wide ? 2.9 : undefined });
      if (sg.wide) wide = true;
      if (sg.plate) items.push({ id: sg.plate.id, params: { text: sg.plate.text } });
    }
    const y0 = ds.rural || sg0.side === 'center' ? 0 : CURB_H;
    const top = sg0.side === 'center' ? 1.7 : wide ? 4.6 : 3.0 + Math.min(0.6, (items.length - 1) * 0.2);
    batch.addPost(p.x, p.z, ds.heading + Math.PI, items.map((it) => ({ ...it, y0 })), { top: top + y0, twoPoles: wide });
    posts.push(p);
  }
  for (const c of batch.colliders) col.box(c.minX, c.minZ, c.maxX, c.maxZ, 'pole');
  const frontMaterials = batch.build(scene, 0);
  return { posts, frontMaterials };
}

// ---------------------------------------------------------------------------------
// Swetoforlar
// ---------------------------------------------------------------------------------
const OFF = { red: 0x2a0a0a, yellow: 0x2a200a, green: 0x0a2a14 };
const ON = { red: 0xff2a1a, yellow: 0xffb000, green: 0x2cff7a };

export class TrafficLights {
  constructor(scene, col) {
    this.mats = new Map(); // `${node}|${axis}|${color}` → material
    const lampGeos = new Map();
    const bodyGeos = [], poleGeos = [];
    const mat = (node, axis, color) => {
      const k = `${node.key}|${axis}|${color}`;
      if (!this.mats.has(k)) {
        this.mats.set(k, { node, axis, color, m: new THREE.MeshStandardMaterial({ color: OFF[color], emissive: ON[color], emissiveIntensity: 0, roughness: 0.3 }) });
        lampGeos.set(k, []);
      }
      return k;
    };
    const head = (x, y, z, face, node, axis) => {
      const body = new THREE.BoxGeometry(0.36, 1.06, 0.24);
      body.translate(0, 0, -0.06);
      const back = new THREE.BoxGeometry(0.56, 1.24, 0.03);
      back.translate(0, 0, -0.2);
      const visors = [];
      ['red', 'yellow', 'green'].forEach((c, i) => {
        const yy = 0.32 - i * 0.32;
        const v = new THREE.CylinderGeometry(0.15, 0.15, 0.2, 12, 1, true, -Math.PI / 2, Math.PI);
        v.rotateX(Math.PI / 2);
        v.translate(0, yy, 0.14);
        visors.push(v);
        const lamp = new THREE.CircleGeometry(0.12, 16);
        lamp.translate(0, yy, 0.065);
        lamp.rotateY(face);
        lamp.translate(x, y, z);
        lampGeos.get(mat(node, axis, c)).push(lamp);
      });
      for (const g of [body, back, ...visors]) {
        g.rotateY(face);
        g.translate(x, y, z);
        bodyGeos.push(g.index ? g.toNonIndexed() : g);
      }
    };
    const pole = (x, z, h, y0) => {
      const g = new THREE.CylinderGeometry(0.075, 0.09, h, 10);
      g.translate(x, y0 + h / 2, z);
      poleGeos.push(g);
      col.circle(x, z, 0.2, 'pole');
    };

    for (const n of lightNodes) {
      for (const ds of n.ins) {
        if (ds.noEntry) continue;
        const axis = axisOf(ds);
        const face = ds.heading + Math.PI;
        const ext = ds.seg.horizontal ? n.hx : n.hz;
        const lat = ds.surfHalf + 0.9;
        // ýakyn burç (durmak çyzygynyň ýanynda)
        const a = pointOn(ds, ds.length + 0.6, lat);
        pole(a.x, a.z, 3.6, CURB_H);
        head(a.x, CURB_H + 2.9, a.z, face, n, axis);
        // gapdal kolonna üstünden asylan (köp zolakly ýollarda)
        if (ds.lanes.length > 1) {
          const armLen = lat - (ds.lanes[0] - ds.laneW / 2) - 0.5;
          const arm = new THREE.BoxGeometry(0.1, 0.1, armLen);
          arm.rotateY(ds.heading + Math.PI / 2);
          const mid = pointOn(ds, ds.length + 0.6, lat - armLen / 2);
          arm.translate(mid.x, CURB_H + 6.2, mid.z);
          poleGeos.push(arm);
          const g = new THREE.CylinderGeometry(0.09, 0.11, 2.8, 10);
          g.translate(a.x, CURB_H + 3.6 + 1.4, a.z);
          poleGeos.push(g);
          const hp = pointOn(ds, ds.length + 0.6, (ds.lanes[0] + ds.lanes[1]) / 2);
          head(hp.x, CURB_H + 5.1, hp.z, face, n, axis);
        }
        // çatrygyň aňyrsyndaky gaýtalaýjy (sürüjiniň görüş meýdanynda)
        const far = pointOn(ds, ds.length + 2 * ext + 1.2, lat);
        pole(far.x, far.z, 3.6, CURB_H);
        head(far.x, CURB_H + 2.9, far.z, face, n, axis);
      }
    }
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.5, metalness: 0.3 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.45, metalness: 0.6 });
    const bm = new THREE.Mesh(mergeGeometries(bodyGeos.map((g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; })), darkMat);
    const pm = new THREE.Mesh(mergeGeometries(poleGeos.map((g) => (g.index ? g.toNonIndexed() : g))), poleMat);
    bm.castShadow = pm.castShadow = true;
    scene.add(bm, pm);
    for (const [k, list] of lampGeos) {
      const m = new THREE.Mesh(mergeGeometries(list), this.mats.get(k).m);
      scene.add(m);
    }
  }

  update(t) {
    const blink = Math.floor(t * 2) % 2 === 0;
    const cache = new Map();
    for (const e of this.mats.values()) {
      const k = `${e.node.key}|${e.axis}`;
      if (!cache.has(k)) cache.set(k, lightState(e.node, e.axis, t));
      const st = cache.get(k);
      let on = false;
      if (e.color === 'red') on = st.state === 'red' || st.state === 'redyellow';
      else if (e.color === 'yellow') on = st.state === 'yellow' || st.state === 'redyellow';
      else on = st.state === 'green' && (!st.flash || blink);
      e.m.emissiveIntensity = on ? 4 : 0;
      e.m.color.setHex(on ? ON[e.color] : OFF[e.color]);
    }
  }
}
