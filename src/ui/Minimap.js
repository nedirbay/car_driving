// Minikarta: demirgazyk ýokarda, ulag merkezde. Ýollar, kwartallar, binalar, kada zolaklary,
// pyýada geçelgeleri we köçeleriň atlary bir gezek uly kanwasa çekilýär; her kadrda diňe
// görünýän bölegi göçürilýär we üstünden synag ugry, beýleki ulaglar we oýunçy çekilýär.
// Gündogar (−X) sag tarapda.
import { segments, nodes, blocks, pointOn } from '../world/network.js';
import { zones, crosswalks } from '../world/regulation.js';
import { ZONE_COLORS } from '../world/World.js';

const RANGE = 170;                                     // kartanyň radiusy (m)
const BOUNDS = { minX: -480, maxX: 480, minZ: -650, maxZ: 480 };

export class Minimap {
  constructor(canvas, footprints = []) {
    this.canvas = canvas;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.size = canvas.clientWidth || 230;
    canvas.width = canvas.height = Math.round(this.size * this.dpr);
    this.ctx = canvas.getContext('2d');
    this.K = (this.size / 2 / RANGE) * this.dpr;        // enjam pikseli / metr
    this.footprints = footprints;
    this.bg = this.drawStatic();
  }

  // Statik kanwasdaky koordinatlar
  bx(x) { return (BOUNDS.maxX - x) * this.K; }
  bz(z) { return (BOUNDS.maxZ - z) * this.K; }

  drawStatic() {
    const K = this.K;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((BOUNDS.maxX - BOUNDS.minX) * K);
    cv.height = Math.ceil((BOUNDS.maxZ - BOUNDS.minZ) * K);
    const ctx = cv.getContext('2d');
    const P = (x, z) => [this.bx(x), this.bz(z)];
    const line = (a, b, w, color, cap = 'butt') => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineCap = cap;
      ctx.beginPath();
      ctx.moveTo(...P(a.x, a.z));
      ctx.lineTo(...P(b.x, b.z));
      ctx.stroke();
    };

    // çöl we şäheriň ýaşyl guşagy
    ctx.fillStyle = '#3a3426';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#26352a';
    ctx.fillRect(...P(560, 560), 1120 * K, 850 * K);

    // ýollar
    const ROAD = '#7d838c', RURAL = '#6c6f73';
    for (const seg of segments) {
      const a = nodes.find((n) => n.key === seg.a), b = nodes.find((n) => n.key === seg.b);
      line(a, b, seg.surfHalf * 2 * K, seg.rural ? RURAL : ROAD);
    }
    for (const n of nodes) {
      ctx.fillStyle = n.rural ? RURAL : ROAD;
      if (n.round) {
        ctx.beginPath();
        ctx.arc(...P(n.x, n.z), n.R * K, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(this.bx(n.x + n.hx), this.bz(n.z + n.hz), 2 * n.hx * K, 2 * n.hz * K);
      }
    }

    // kwartallar we binalar
    for (const b of blocks) {
      if (!b.outline) continue;
      ctx.fillStyle = '#34463a';
      ctx.beginPath();
      b.outline.forEach(([x, z], i) => (i ? ctx.lineTo(...P(x, z)) : ctx.moveTo(...P(x, z))));
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#5d6b62';
    for (const f of this.footprints) {
      ctx.fillRect(this.bx(f.maxX), this.bz(f.maxZ), (f.maxX - f.minX) * K, (f.maxZ - f.minZ) * K);
    }

    // orta bölüjiler we aýlawyň adasy
    for (const seg of segments) {
      if (!seg.median || seg.rural) continue;
      const ds = seg.f;
      line(pointOn(ds, 0), pointOn(ds, ds.length), seg.median * K, '#2f6a3e');
    }
    for (const n of nodes.filter((x) => x.round)) {
      ctx.fillStyle = '#2f6a3e';
      ctx.beginPath();
      ctx.arc(...P(n.x, n.z), n.Rin * K, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8b04a';
      ctx.beginPath();
      ctx.arc(...P(n.x, n.z), 3 * K, 0, Math.PI * 2);
      ctx.fill();
    }

    // kada zolaklary
    for (const z of zones) {
      if (z.implicit || !ZONE_COLORS[z.type]) continue;
      const ds = z.ds;
      const inner = ds.median ? ds.median / 2 : 0;
      const lat = z.type === 'no_overtaking' ? 0 : inner + ds.half * 0.45;
      line(pointOn(ds, z.s0, lat), pointOn(ds, z.s1, lat), Math.max(1.5, 2.2 * K), ZONE_COLORS[z.type]);
    }
    // pyýada geçelgeleri
    for (const cw of crosswalks) {
      line(pointOn(cw.ds, cw.s, -cw.half), pointOn(cw.ds, cw.s, cw.half), Math.max(2, 3 * K), '#ffffff');
    }

    // köçeleriň atlary
    const fs = Math.round(10 * this.dpr);
    ctx.font = `600 ${fs}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const seg of segments) {
      const ds = seg.f;
      if (ds.length < 60) continue;
      const m = pointOn(ds, ds.length / 2, seg.surfHalf + 7);
      ctx.save();
      ctx.translate(...P(m.x, m.z));
      if (!seg.horizontal) ctx.rotate(-Math.PI / 2);
      ctx.strokeStyle = 'rgba(8, 14, 12, 0.85)';
      ctx.lineWidth = 3 * this.dpr;
      ctx.strokeText(seg.name, 0, 0);
      ctx.fillStyle = 'rgba(238, 243, 240, 0.8)';
      ctx.fillText(seg.name, 0, 0);
      ctx.restore();
    }
    return cv;
  }

  /** car — oýunçy; exam — sessiýa (ugur üçin); cars — beýleki ulaglar */
  draw(car, exam, t, cars = []) {
    const ctx = this.ctx;
    const W = this.canvas.width, C = W / 2, s = this.K;
    const px = car.x, pz = car.z;
    const toC = (x, z) => [C - (x - px) * s, C - (z - pz) * s];

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#3a3426';
    ctx.fillRect(0, 0, W, W);
    ctx.drawImage(this.bg, Math.round(C - this.bx(px)), Math.round(C - this.bz(pz)));

    // synag ugry (häzirki bölekden marra çenli)
    if (exam?.isExam && exam.state === 'running') {
      // häzirki bölekde ulagyň yzynda galan nokatlar çekilmeýär
      const ds = exam.route.legs[exam.leg];
      const along = (p) => (p.x - ds.start.x) * ds.dir.x + (p.z - ds.start.z) * ds.dir.z;
      const sCar = along(car);
      const pts = exam.route.path.filter((p) => p.leg > exam.leg || (p.leg === exam.leg && along(p) > sCar + 1));
      if (pts.length) {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        // ýakyn manýowrlar açyk, soňkular has solgun
        const near = pts.filter((p) => p.leg <= exam.leg + 1);
        const far = pts.filter((p) => p.leg >= exam.leg + 1);
        const stroke = (list, color, w, from) => {
          if (!list.length) return;
          ctx.strokeStyle = color;
          ctx.lineWidth = w * this.dpr;
          ctx.beginPath();
          ctx.moveTo(...(from ? toC(from.x, from.z) : toC(list[0].x, list[0].z)));
          for (const p of list) ctx.lineTo(...toC(p.x, p.z));
          ctx.stroke();
        };
        stroke(far, 'rgba(40, 220, 130, 0.38)', 3);
        stroke(near, 'rgba(40, 230, 135, 0.95)', 4.5, car);
        const f = exam.route.finish;
        const [fx, fy] = toC(f.x, f.z);
        const r = (5 + Math.sin(t * 5) * 1.2) * this.dpr;
        ctx.fillStyle = '#d8b04a';
        ctx.strokeStyle = '#1a1406';
        ctx.lineWidth = 2 * this.dpr;
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // beýleki ulaglar
    ctx.fillStyle = 'rgba(230, 236, 240, 0.75)';
    const lim = RANGE + 10;
    for (const o of cars) {
      if (Math.abs(o.x - px) > lim || Math.abs(o.z - pz) > lim) continue;
      const [x, y] = toC(o.x, o.z);
      ctx.beginPath();
      ctx.arc(x, y, 2.2 * this.dpr, 0, Math.PI * 2);
      ctx.fill();
    }

    // oýunçy — ugruna görä öwrülen ok
    const d = this.dpr;
    const fx = -Math.sin(car.heading), fy = -Math.cos(car.heading);
    const rx = -fy, ry = fx;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 1.6 * d;
    ctx.beginPath();
    ctx.moveTo(C + fx * 9 * d, C + fy * 9 * d);
    ctx.lineTo(C - fx * 6 * d + rx * 6 * d, C - fy * 6 * d + ry * 6 * d);
    ctx.lineTo(C - fx * 3 * d, C - fy * 3 * d);
    ctx.lineTo(C - fx * 6 * d - rx * 6 * d, C - fy * 6 * d - ry * 6 * d);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
