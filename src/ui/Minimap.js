// Minikarta: ýollar, barlag zolaklary, synag ugry, indiki barlag nokady we ulag.
// Kartada öňe (+Z) ýokarda; +X çep tarapda (ýokardan seredilende).
import { segments, nodes, zones, crosswalks, W, HALF, LANE, S, pointOn } from '../world/layout.js';
import { ZONE_COLORS } from '../world/World.js';

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.size = canvas.clientWidth || 220;
    canvas.width = canvas.height = this.size * this.dpr;
    this.ctx = canvas.getContext('2d');
    this.scale = this.size / (2 * (S + 40));
    this.bg = this.drawStatic();
  }

  toC(x, z) {
    const c = this.size / 2;
    return [c - x * this.scale, c - z * this.scale];
  }

  line(ctx, a, b, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...this.toC(a.x, a.z));
    ctx.lineTo(...this.toC(b.x, b.z));
    ctx.stroke();
  }

  drawStatic() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = this.size * this.dpr;
    const ctx = cv.getContext('2d');
    ctx.scale(this.dpr, this.dpr);
    ctx.lineCap = 'butt';
    for (const seg of segments) {
      this.line(ctx, pointOn(seg.ds, -HALF), pointOn(seg.ds, seg.ds.length + HALF), W * this.scale + 1, '#5a6270');
    }
    for (const n of nodes) {
      const [x, y] = this.toC(n.x + HALF, n.z + HALF);
      ctx.fillStyle = '#5a6270';
      ctx.fillRect(x, y, W * this.scale, W * this.scale);
    }
    for (const z of zones) {
      const lat = z.type === 'no_overtaking' ? 0 : LANE;
      this.line(ctx, pointOn(z.ds, z.s0, lat), pointOn(z.ds, z.s1, lat), z.type === 'no_overtaking' ? 1.6 : 2, ZONE_COLORS[z.type]);
    }
    for (const cw of crosswalks) {
      this.line(ctx, pointOn(cw.ds, cw.s, -HALF), pointOn(cw.ds, cw.s, HALF), 3, '#ffffff');
    }
    return cv;
  }

  draw(car, exam, t) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.bg, 0, 0);
    ctx.scale(this.dpr, this.dpr);

    if (exam?.isExam) {
      const pts = exam.route.polyline;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(80, 230, 140, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(...this.toC(car.x, car.z));
      for (let i = exam.cp + 1; i < pts.length; i++) ctx.lineTo(...this.toC(pts[i].x, pts[i].z));
      ctx.stroke();
      ctx.setLineDash([]);
      const c = exam.nextCheckpoint;
      if (c) {
        const [x, y] = this.toC(c.x, c.z);
        ctx.fillStyle = c.kind === 'finish' ? '#ffd400' : '#50e68c';
        ctx.beginPath();
        ctx.arc(x, y, 4 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ulag — ugruna görä öwrülen üçburçluk
    const [x, y] = this.toC(car.x, car.z);
    const fx = -Math.sin(car.heading), fy = -Math.cos(car.heading);
    const rx = -fy, ry = fx;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0b1220';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + fx * 8, y + fy * 8);
    ctx.lineTo(x - fx * 5 + rx * 5, y - fy * 5 + ry * 5);
    ctx.lineTo(x - fx * 5 - rx * 5, y - fy * 5 - ry * 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}
