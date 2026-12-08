// Dünýä: ýollar, belgiler, swetoforlar, binalar, agaçlar, çyralar, baýdaklar, fontanlar,
// duralgadaky ulaglar, çöl we daglar. Günüň wagtyna görä ýagtylyk sazlanýar.
import * as THREE from 'three';
import { zones } from './regulation.js';
import { pointOn } from './network.js';
import { Merger, flatQuad } from './build/geo.js';
import { buildRoads, CURB_H } from './build/roads.js';
import { buildSigns, TrafficLights } from './build/signals.js';
import { Arch, archMaterials } from './build/architecture.js';
import { buildDistricts } from './build/districts.js';
import {
  buildTerrain, buildTrees, StreetLamps, Flags, Fountains, buildHorseMonument, buildCamels, buildPowerLine,
} from './build/props.js';
import { grassTexture, rng } from './textures.js';
import { buildCarModel, CAR_MODELS, randomPlate } from '../vehicle/carModels.js';

export const ZONE_COLORS = {
  speed_max: '#ff4d4d',
  speed_min: '#3d8bff',
  stop: '#ff7a00',
  yield: '#ffd000',
  no_overtaking: '#c04dff',
  crosswalk: '#1fd1c1',
  no_stopping: '#ffe14d',
  no_parking: '#4dd2ff',
};

/** Çaknyşma şekilleri (guty we tegelek) üçin giňişlik tory */
export class Colliders {
  constructor(cell = 16) {
    this.cell = cell;
    this.grid = new Map();
    this.stamp = 0;
    this.count = 0;
  }

  insert(sh, minX, minZ, maxX, maxZ) {
    const c = this.cell;
    for (let i = Math.floor(minX / c); i <= Math.floor(maxX / c); i++) {
      for (let j = Math.floor(minZ / c); j <= Math.floor(maxZ / c); j++) {
        const k = i * 100003 + j;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(sh);
      }
    }
    this.count++;
  }

  box(minX, minZ, maxX, maxZ, kind = 'static') {
    this.insert({ t: 'box', minX, minZ, maxX, maxZ, kind, s: 0 }, minX, minZ, maxX, maxZ);
  }

  circle(x, z, r, kind = 'static') {
    this.insert({ t: 'circle', x, z, r, kind, s: 0 }, x - r, z - r, x + r, z + r);
  }

  query(x, z, r) {
    const out = [];
    const c = this.cell;
    this.stamp++;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) {
      for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
        const list = this.grid.get(i * 100003 + j);
        if (!list) continue;
        for (const sh of list) {
          if (sh.s === this.stamp) continue;
          sh.s = this.stamp;
          out.push(sh);
        }
      }
    }
    return out;
  }
}

const PARKED_COLORS = [0xf2f3f5, 0xf2f3f5, 0xf2f3f5, 0xe6dfcf, 0xb9bec4, 0xb9bec4, 0x111215, 0x3b3f45, 0x1d4a9a, 0x9e1219];

export class World {
  constructor(scene) {
    this.scene = scene;
    const col = (this.col = new Colliders());

    this.terrain = buildTerrain(scene);
    // şäheriň töweregindäki ýaşyl guşak
    const belt = new THREE.Mesh(
      flatQuad({ x: -560, z: -290 }, { x: 560, z: -290 }, { x: 560, z: 560 }, { x: -560, z: 560 }, -0.1),
      new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1, color: 0xc8d8a8 }),
    );
    const uv = belt.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 112, uv.getY(i) * 85);
    belt.receiveShadow = true;
    scene.add(belt);

    buildRoads(scene, col);
    const signs = buildSigns(scene, col);
    this.signMaterials = signs.frontMaterials;
    this.lights = new TrafficLights(scene, col);

    const M = new Merger(160);
    const A = new Arch(M, col);
    const d = buildDistricts(A, signs.posts);
    this.mats = archMaterials();
    M.build(scene, { ...this.mats, ...A.extraMats }, { noShadow: ['lot', 'lawn', 'plaza', 'lines', 'track'] });
    this.extraMats = A.extraMats;
    this.footprints = A.footprints;

    // garaž meýdançasy (ulag saýlananda ulag şu ýerde görkezilýär) — agaçlardan boşadylýar
    const sr = (this.showroomSpot = { x: -60, z: 36 });
    d.trees = d.trees.filter((t) => Math.hypot(t.x - sr.x, t.z - sr.z) > 12);
    buildTrees(scene, d.trees);
    for (const t of d.trees) {
      if (t.type === 'arca' || t.type === 'cynar' || t.type === 'pine') col.circle(t.x, t.z, 0.32 * t.s, 'tree');
    }
    this.lamps = new StreetLamps(scene, d.lamps);
    for (const l of d.lamps) col.circle(l.x, l.z, 0.3, 'pole');
    this.flags = new Flags(scene, A.flags);
    this.fountains = new Fountains(scene, A.fountains, this.mats.marble, this.mats.gold);
    buildHorseMonument(scene, d.horse.x, d.horse.z, d.horse.y, this.mats);
    buildCamels(scene, d.camels);
    buildPowerLine(scene, d.power);
    this.buildParkedCars(A.parking);
    this.buildZones();
  }

  /** Duralgadaky ulaglar: material boýunça birleşdirilen statik geometriýa */
  buildParkedCars(bays) {
    const rand = rng(77);
    const M = new Merger(200);
    const mats = {};
    const keyOf = (m) => {
      const k = `${m.type}|${m.color?.getHex()}|${m.emissive?.getHex() ?? ''}|${m.map?.uuid ?? ''}|${m.metalness}|${m.roughness}`;
      if (!mats[k]) mats[k] = m;
      return k;
    };
    const tmp = new THREE.Scene();
    for (const b of bays) {
      if (rand() > (b.taxi ? 0.9 : 0.72)) continue;
      const model = b.taxi ? 'sedan' : CAR_MODELS[Math.floor(rand() * CAR_MODELS.length)].id;
      const color = b.taxi ? 0xf2f3f5 : PARKED_COLORS[Math.floor(rand() * PARKED_COLORS.length)];
      const car = buildCarModel(model, { color, plate: randomPlate(rand), taxi: !!b.taxi });
      car.cockpit?.removeFromParent();
      car.group.position.set(b.x, b.y ?? CURB_H, b.z);
      car.group.rotation.y = b.heading;
      tmp.add(car.group);
      car.group.updateMatrixWorld(true);
      car.group.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        const g = o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        M.add(keyOf(o.material), g);
      });
      tmp.remove(car.group);
      const f = { x: Math.sin(b.heading), z: Math.cos(b.heading) };
      for (const o of [-1.4, 0, 1.4]) this.col.circle(b.x + f.x * o, b.z + f.z * o, 0.95, 'car');
    }
    M.build(this.scene, mats, { receive: false });
  }

  /** Kada zolaklarynyň ýerdäki reňkli görkezijisi (Z düwmesi) */
  buildZones() {
    this.zoneGroup = new THREE.Group();
    const byType = new Map();
    for (const z of zones) {
      if (z.implicit || !ZONE_COLORS[z.type]) continue;
      const ds = z.ds;
      const inner = ds.median ? ds.median / 2 : ds.reverse.noEntry ? -ds.half : 0;
      const l0 = z.type === 'no_overtaking' ? -0.6 : inner + 0.15;
      const l1 = z.type === 'no_overtaking' ? 0.6 : ds.half - 0.15;
      if (!byType.has(z.type)) byType.set(z.type, { fill: [], edge: [] });
      const e = byType.get(z.type);
      e.fill.push(flatQuad(pointOn(ds, z.s0, l0), pointOn(ds, z.s1, l0), pointOn(ds, z.s1, l1), pointOn(ds, z.s0, l1), 0.03));
      for (const s of [z.s0, z.s1]) {
        e.edge.push(flatQuad(pointOn(ds, s - 0.25, l0), pointOn(ds, s + 0.25, l0), pointOn(ds, s + 0.25, l1), pointOn(ds, s - 0.25, l1), 0.035));
      }
    }
    for (const [type, { fill, edge }] of byType) {
      const color = new THREE.Color(ZONE_COLORS[type]);
      const M = new Merger(10000);
      for (const g of fill) M.add('f', g);
      for (const g of edge) M.add('e', g);
      const mk = (opacity) => new THREE.MeshBasicMaterial({
        color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
      });
      const g = new THREE.Group();
      M.build(g, { f: mk({ speed_max: 0.1, speed_min: 0.14 }[type] ?? 0.22), e: mk(0.6) }, { cast: false, receive: false });
      g.children.forEach((m) => { m.renderOrder = 3; });
      this.zoneGroup.add(g);
    }
    this.scene.add(this.zoneGroup);
  }

  setZonesVisible(v) {
    this.zoneGroup.visible = v;
  }

  /** Günüň wagty: çyralar, penjireler, belgiler, daglar */
  applyTime(p, name) {
    this.lamps.setIntensity(p.lampI);
    for (const k of ['f_resi', 'f_office', 'f_glass', 'f_house', 'f_ministry', 'f_shop']) this.mats[k].emissiveIntensity = p.windowI;
    this.mats.lampHead.emissiveIntensity = p.lampI * 1.2;
    for (const m of this.signMaterials) m.emissiveIntensity = p.signI;
    for (const m of Object.values(this.extraMats)) m.emissiveIntensity = name === 'night' ? 0.7 : name === 'evening' ? 0.3 : 0.08;
    const mc = { day: 0xffffff, evening: 0xe8b89a, night: 0x1c2232 }[name] ?? 0xffffff;
    this.terrain.mountMat.color.setHex(mc);
  }

  update(t) {
    this.lights.update(t);
    this.flags.update(t);
    this.fountains.update(t);
  }
}
