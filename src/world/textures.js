// Prosedur teksturalar (canvas): asfalt, pyýada ýodasy, ot, çäge, Aşgabadyň ak mermer
// fasadlary (gije ýanýan penjireler bilen), türkmen halysy, Türkmenistanyň baýdagy,
// altyn nagyş, bildiriş tagtalary we ş.m.
import * as THREE from 'three';

/** Gaýtalanýan tötänleýin sanlar (her gezek şol bir şäher) */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function canvas(w, h = w) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d')];
}

function tex(cv, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(cv);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** Pikselleriň reňkini ownuk "dänejik" bilen üýtgetmek */
function grain(ctx, w, h, amount, rand, mono = true) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += mono ? n : (rand() - 0.5) * amount;
    d[i + 2] += mono ? n : (rand() - 0.5) * amount;
  }
  ctx.putImageData(img, 0, 0);
}

function blotches(ctx, w, h, n, colors, rMin, rMax, rand, alpha = 0.08) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w, y = rand() * h, r = rMin + rand() * (rMax - rMin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = colors[Math.floor(rand() * colors.length)];
    g.addColorStop(0, `rgba(${c},${alpha})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();
    }
  }
}

const cache = new Map();
function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

// ---------------- Ýer üsti ----------------
/** Asfalt: 1 tekstura = 8 m */
export const asphaltTexture = () => cached('asphalt', () => {
  const [cv, c] = canvas(512);
  const r = rng(11);
  c.fillStyle = '#4a4d52';
  c.fillRect(0, 0, 512, 512);
  blotches(c, 512, 512, 60, ['20,20,24', '90,92,96'], 20, 90, r, 0.12);
  grain(c, 512, 512, 34, r);
  // ownuk daşjagazlar
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(150,150,150,0.35)' : 'rgba(20,20,20,0.35)';
    c.fillRect(r() * 512, r() * 512, 1.2, 1.2);
  }
  return tex(cv);
});

/** Pyýada ýodasynyň plitalary: 1 tekstura = 4 m */
export const pavingTexture = () => cached('paving', () => {
  const [cv, c] = canvas(512);
  const r = rng(5);
  c.fillStyle = '#c9c3b8';
  c.fillRect(0, 0, 512, 512);
  const n = 8, s = 512 / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = 190 + Math.floor(r() * 26);
      const warm = (i + j) % 4 === 0 ? 8 : 0;
      c.fillStyle = `rgb(${v + warm},${v - 4},${v - 12 - warm})`;
      c.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    }
  }
  // nagyşly zolak (ýodanyň ortasynda)
  c.fillStyle = 'rgba(150,120,90,0.35)';
  c.fillRect(0, 3 * s + 1, 512, 2);
  c.fillRect(0, 5 * s - 3, 512, 2);
  grain(c, 512, 512, 14, r);
  return tex(cv);
});

/** Ot meýdany: 1 tekstura = 10 m */
export const grassTexture = () => cached('grass', () => {
  const [cv, c] = canvas(512);
  const r = rng(7);
  c.fillStyle = '#4f7d2f';
  c.fillRect(0, 0, 512, 512);
  blotches(c, 512, 512, 90, ['70,120,40', '40,80,25', '110,140,60'], 10, 70, r, 0.25);
  for (let i = 0; i < 9000; i++) {
    const g = 90 + Math.floor(r() * 80);
    c.strokeStyle = `rgba(${g * 0.5},${g},${g * 0.35},0.5)`;
    const x = r() * 512, y = r() * 512;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 3);
    c.stroke();
  }
  return tex(cv);
});

/** Çöl çägesi tolkunjyklar bilen: 1 tekstura = 16 m */
export const sandTexture = () => cached('sand', () => {
  const [cv, c] = canvas(512);
  const r = rng(3);
  c.fillStyle = '#d8b783';
  c.fillRect(0, 0, 512, 512);
  blotches(c, 512, 512, 70, ['230,200,150', '190,150,100', '205,170,120'], 30, 120, r, 0.22);
  c.lineWidth = 1.4;
  for (let k = 0; k < 70; k++) {
    const y0 = r() * 512;
    c.strokeStyle = `rgba(160,120,75,${0.12 + r() * 0.12})`;
    c.beginPath();
    for (let x = -10; x <= 522; x += 8) {
      const y = y0 + Math.sin(x * 0.05 + k) * 4 + Math.sin(x * 0.013 + k * 2) * 8;
      if (x < 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  }
  grain(c, 512, 512, 18, r);
  return tex(cv);
});

/** Ýol gyrasyndaky çagyl */
export const gravelTexture = () => cached('gravel', () => {
  const [cv, c] = canvas(256);
  const r = rng(13);
  c.fillStyle = '#a89a83';
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 120 + Math.floor(r() * 100);
    c.fillStyle = `rgb(${v},${v - 8},${v - 20})`;
    c.fillRect(r() * 256, r() * 256, 1 + r() * 2.5, 1 + r() * 2);
  }
  return tex(cv);
});

// ---------------- Fasadlar ----------------
// Her fasad teksturasy 8 penjire × 8 gat; UV metr / (8 × ädim) bilen berilýär.
export const FACADE_CELLS = 8;
export const FACADES = {
  resi: { bay: 3.4, floor: 3.2 },     // ak mermer, ýaşyl-gök aýnalar (ýaşaýyş jaýy)
  office: { bay: 2.6, floor: 3.8 },   // ak mermer, uzyn penjireler, altyn zolaklar
  glass: { bay: 2.0, floor: 3.6 },    // gök aýna diwar
  house: { bay: 4.0, floor: 3.0 },    // hususy jaý (sary-ak suwag)
  ministry: { bay: 4.2, floor: 5.0 }, // ýaýly uzyn penjireler
  shop: { bay: 5.0, floor: 4.5 },     // söwda merkezi (aşaky gat — witrinalar)
};

function marbleBase(c, w, h, r, base = '#eef0ee') {
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  blotches(c, w, h, 40, ['210,214,214', '250,250,248'], 20, 80, r, 0.35);
  // mermeriň damarlary
  c.lineWidth = 0.8;
  for (let i = 0; i < 26; i++) {
    c.strokeStyle = `rgba(150,155,160,${0.08 + r() * 0.12})`;
    c.beginPath();
    let x = r() * w, y = r() * h;
    c.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.3) * 40;
      y += (r() - 0.5) * 30;
      c.lineTo(x, y);
    }
    c.stroke();
  }
}

function glassGrad(c, x, y, w, h, top, bottom) {
  const g = c.createLinearGradient(x, y, x + w * 0.4, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
}

/** Fasad: {map, emissiveMap} — gije ýanýan penjireler emissiveMap-da */
export function facadeTexture(kind) {
  return cached(`facade-${kind}`, () => {
    const S = 512, n = FACADE_CELLS, cw = S / n, ch = S / n;
    const [cv, c] = canvas(S);
    const [ev, e] = canvas(S);
    const r = rng(kind.length * 977 + 3);
    e.fillStyle = '#000';
    e.fillRect(0, 0, S, S);
    const lit = (x, y, w, h, p = 0.38, warm = true) => {
      if (r() > p) return;
      const k = 0.55 + r() * 0.45;
      e.fillStyle = warm ? `rgb(${255 * k},${205 * k},${130 * k})` : `rgb(${190 * k},${215 * k},${255 * k})`;
      e.fillRect(x, y, w, h);
    };

    if (kind === 'resi') {
      marbleBase(c, S, S, r);
      for (let j = 0; j < n; j++) {
        c.fillStyle = 'rgba(170,175,178,0.55)';
        c.fillRect(0, j * ch + ch - 5, S, 3);
        for (let i = 0; i < n; i++) {
          const x = i * cw + cw * 0.2, y = j * ch + ch * 0.2, w = cw * 0.6, h = ch * 0.56;
          c.fillStyle = '#f9f9f7';
          c.fillRect(x - 3, y - 3, w + 6, h + 6);
          glassGrad(c, x, y, w, h, '#4d7c86', '#183a45');
          c.fillStyle = 'rgba(255,255,255,0.18)';
          c.fillRect(x + w * 0.5 - 1, y, 2, h);
          lit(x, y, w, h);
          // balkon panjarasy
          if ((i + j * 3) % 5 === 0) {
            c.fillStyle = 'rgba(210,180,90,0.9)';
            c.fillRect(x - 4, y + h + 1, w + 8, 3);
          }
        }
      }
    } else if (kind === 'office') {
      marbleBase(c, S, S, r);
      for (let j = 0; j < n; j++) {
        c.fillStyle = '#c9a54a';
        c.fillRect(0, j * ch + ch - 4, S, 2);
        for (let i = 0; i < n; i++) {
          const x = i * cw + cw * 0.28, y = j * ch + ch * 0.1, w = cw * 0.44, h = ch * 0.74;
          glassGrad(c, x, y, w, h, '#3d5f78', '#0f2233');
          c.fillStyle = 'rgba(255,255,255,0.12)';
          c.fillRect(x, y + h * 0.35, w, 1.5);
          lit(x, y, w, h, 0.45, r() < 0.5);
        }
      }
    } else if (kind === 'glass') {
      glassGrad(c, 0, 0, S, S, '#6f9fbf', '#1d4563');
      blotches(c, S, S, 20, ['200,230,255', '20,50,80'], 40, 140, r, 0.25);
      c.fillStyle = 'rgba(225,232,238,0.95)';
      for (let i = 0; i <= n; i++) c.fillRect(i * cw - 1.5, 0, 3, S);
      for (let j = 0; j <= n; j++) c.fillRect(0, j * ch - 2, S, 4);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) lit(i * cw + 2, j * ch + 2, cw - 4, ch - 4, 0.42, false);
    } else if (kind === 'house') {
      c.fillStyle = '#eadfc6';
      c.fillRect(0, 0, S, S);
      blotches(c, S, S, 30, ['220,205,175', '245,238,220'], 20, 80, r, 0.4);
      grain(c, S, S, 10, r);
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          if ((i * 7 + j * 3) % 4 === 3) continue;
          const x = i * cw + cw * 0.3, y = j * ch + ch * 0.25, w = cw * 0.4, h = ch * 0.45;
          c.fillStyle = '#7a5a3a';
          c.fillRect(x - 3, y - 3, w + 6, h + 6);
          glassGrad(c, x, y, w, h, '#6d8a95', '#2b3e46');
          c.fillStyle = '#7a5a3a';
          c.fillRect(x + w / 2 - 1.5, y, 3, h);
          lit(x, y, w, h, 0.5);
        }
      }
    } else if (kind === 'ministry') {
      marbleBase(c, S, S, r, '#f3f3f0');
      for (let j = 0; j < n; j++) {
        c.fillStyle = 'rgba(200,165,80,0.9)';
        c.fillRect(0, j * ch + ch - 6, S, 3);
        for (let i = 0; i < n; i++) {
          const x = i * cw + cw * 0.27, y = j * ch + ch * 0.22, w = cw * 0.46, h = ch * 0.62;
          c.fillStyle = '#122535';
          c.beginPath();
          c.moveTo(x, y + h);
          c.lineTo(x, y + w / 2);
          c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
          c.lineTo(x + w, y + h);
          c.closePath();
          c.fill();
          c.strokeStyle = '#d4b25a';
          c.lineWidth = 2;
          c.stroke();
          lit(x + 2, y + w / 2, w - 4, h - w / 2 - 2, 0.5);
          // pilýastralar
          c.fillStyle = 'rgba(205,208,205,0.8)';
          c.fillRect(i * cw + 2, j * ch, 4, ch);
        }
      }
    } else if (kind === 'shop') {
      marbleBase(c, S, S, r);
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const x = i * cw + 4, y = j * ch + ch * 0.12, w = cw - 8, h = ch * 0.8;
          glassGrad(c, x, y, w, h, '#2e4c5c', '#0b1820');
          lit(x, y, w, h, 0.7);
        }
        c.fillStyle = '#c9a54a';
        c.fillRect(0, j * ch + 1, S, 3);
      }
    }
    const map = tex(cv);
    const emissiveMap = tex(ev);
    return { map, emissiveMap };
  });
}

/** Ak mermer (penjiresiz) */
export const marbleTexture = () => cached('marble', () => {
  const [cv, c] = canvas(512);
  marbleBase(c, 512, 512, rng(17), '#f2f2ef');
  return tex(cv);
});

/** Altyn nagyşly zolak (karnizler üçin): 1 tekstura = 4 m */
export const ornamentTexture = () => cached('ornament', () => {
  const [cv, c] = canvas(256, 64);
  c.fillStyle = '#f1efe8';
  c.fillRect(0, 0, 256, 64);
  c.strokeStyle = '#b8902f';
  c.fillStyle = '#c9a03c';
  c.lineWidth = 3;
  c.fillRect(0, 2, 256, 5);
  c.fillRect(0, 57, 256, 5);
  for (let k = 0; k < 4; k++) {
    const cx = 32 + k * 64;
    c.beginPath();
    c.moveTo(cx - 22, 32); c.lineTo(cx, 12); c.lineTo(cx + 22, 32); c.lineTo(cx, 52); c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(cx - 10, 32); c.lineTo(cx, 22); c.lineTo(cx + 10, 32); c.lineTo(cx, 42); c.closePath();
    c.fill();
    c.beginPath();
    c.arc(cx + 32, 32, 6, 0, Math.PI * 2);
    c.fill();
  }
  return tex(cv);
});

// ---------------- Türkmen halysy ----------------
/** Teke göli bilen haly (gyzyl esas) */
export function carpetTexture(variant = 0) {
  return cached(`carpet-${variant}`, () => {
    const W = 256, H = 384;
    const [cv, c] = canvas(W, H);
    const pal = [
      { bg: '#8e1b1b', a: '#1d2540', b: '#f1e6d0', d: '#d9822b' },
      { bg: '#7a1420', a: '#24324f', b: '#efe3c8', d: '#2f6b4f' },
      { bg: '#962a1e', a: '#2a1c18', b: '#f4ead6', d: '#c59a3a' },
    ][variant % 3];
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, W, H);
    // gyralar
    c.strokeStyle = pal.a;
    c.lineWidth = 14;
    c.strokeRect(10, 10, W - 20, H - 20);
    c.strokeStyle = pal.b;
    c.lineWidth = 3;
    c.strokeRect(22, 22, W - 44, H - 44);
    for (let y = 30; y < H - 30; y += 14) {
      c.fillStyle = pal.d;
      c.fillRect(13, y, 8, 6);
      c.fillRect(W - 21, y, 8, 6);
    }
    // gölleriň hatarlary
    const gol = (x, y, rx, ry) => {
      c.fillStyle = pal.a;
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
        c.lineTo(x + Math.cos(ang) * rx, y + Math.sin(ang) * ry);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = pal.b;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = pal.bg;
      c.fillRect(x - rx * 0.5, y - 1.5, rx, 3);
      c.fillRect(x - 1.5, y - ry * 0.5, 3, ry);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        c.fillStyle = sx * sy > 0 ? pal.d : pal.b;
        c.beginPath();
        c.arc(x + sx * rx * 0.45, y + sy * ry * 0.45, rx * 0.16, 0, Math.PI * 2);
        c.fill();
      }
    };
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        gol(58 + col * 70, 62 + row * 65, 26, 22);
      }
      if (row < 4) for (let col = 0; col < 2; col++) {
        const x = 93 + col * 70, y = 94 + row * 65;
        c.fillStyle = pal.b;
        c.beginPath();
        c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.closePath();
        c.fill();
      }
    }
    grain(c, W, H, 16, rng(variant + 41), false);
    return tex(cv, { repeat: false });
  });
}

// ---------------- Türkmenistanyň Döwlet baýdagy ----------------
export const flagTexture = () => cached('flag', () => {
  const W = 512, H = 341;
  const [cv, c] = canvas(W, H);
  c.fillStyle = '#1d8f4e';
  c.fillRect(0, 0, W, H);
  // gyzyl zolak we bäş haly göli
  const x0 = W * 0.12, sw = W * 0.135;
  c.fillStyle = '#c8202f';
  c.fillRect(x0, 0, sw, H);
  const cx = x0 + sw / 2;
  for (let k = 0; k < 5; k++) {
    const y = H * 0.1 + k * H * 0.155;
    const rx = sw * 0.42, ry = H * 0.065;
    c.fillStyle = '#f4e8d4';
    c.beginPath();
    for (let a = 0; a < 8; a++) {
      const t = (a / 8) * Math.PI * 2 + Math.PI / 8;
      c.lineTo(cx + Math.cos(t) * rx, y + Math.sin(t) * ry);
    }
    c.closePath();
    c.fill();
    c.fillStyle = '#e48b2a';
    c.beginPath();
    for (let a = 0; a < 8; a++) {
      const t = (a / 8) * Math.PI * 2 + Math.PI / 8;
      c.lineTo(cx + Math.cos(t) * rx * 0.68, y + Math.sin(t) * ry * 0.68);
    }
    c.closePath();
    c.fill();
    c.fillStyle = '#1d1d2b';
    c.fillRect(cx - rx * 0.35, y - 2, rx * 0.7, 4);
    c.fillRect(cx - 2, y - ry * 0.4, 4, ry * 0.8);
  }
  // zeýtun şahalary
  c.strokeStyle = '#f2ecd8';
  c.lineWidth = 2.5;
  for (const s of [-1, 1]) {
    c.beginPath();
    c.arc(cx + s * 2, H * 0.9, sw * 0.55, s < 0 ? -0.1 : Math.PI - 1.2, s < 0 ? 1.2 : Math.PI + 0.1);
    c.stroke();
  }
  // ýarym aý we bäş ýyldyz
  const mx = x0 + sw + W * 0.09, my = H * 0.2;
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(mx, my, H * 0.11, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#1d8f4e';
  c.beginPath();
  c.arc(mx + H * 0.045, my - H * 0.01, H * 0.095, 0, Math.PI * 2);
  c.fill();
  const star = (x, y, R) => {
    c.fillStyle = '#ffffff';
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 ? R * 0.42 : R;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  };
  const sx = mx + H * 0.13;
  [[0, -0.1], [0.07, -0.035], [0.075, 0.05], [0.02, 0.115], [-0.045, 0.14]].forEach(([dx, dy]) => star(sx + dx * H, my + dy * H, H * 0.028));
  return tex(cv, { repeat: false });
});

// ---------------- Ýazgyly tagtalar ----------------
/** Bina ýazgylary (altyn harplar) */
export function labelTexture(text, { bg = 'rgba(0,0,0,0)', fg = '#d8b04a', w = 1024, h = 128, font = 'bold 76px Georgia, serif' } = {}) {
  return cached(`label-${text}-${bg}-${fg}-${w}`, () => {
    const [cv, c] = canvas(w, h);
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = fg;
    c.font = font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 4, w - 30);
    return tex(cv, { repeat: false });
  });
}

/** Ýol howpsuzlygy barada bildiriş tagtalary */
export const BILLBOARDS = [
  { text: ['Howpsuzlyk kemerini', 'dakynyň!'], bg: '#0f6a48', fg: '#ffffff', icon: 'belt' },
  { text: ['Tizligi çäklendiriň —', 'ömrüňizi goraň!'], bg: '#b3261e', fg: '#ffffff', icon: 'speed' },
  { text: ['Pyýada geçelgesinde', 'pyýada ýol beriň!'], bg: '#1d4a9a', fg: '#ffffff', icon: 'ped' },
  { text: ['Rul başynda', 'telefon ulanmaň!'], bg: '#f2c230', fg: '#1a1a1a', icon: 'phone' },
  { text: ['Ýol düzgünleri —', 'siziň howpsuzlygyňyz'], bg: '#ffffff', fg: '#0f6a48', icon: 'flag' },
];

export function billboardTexture(idx) {
  return cached(`billboard-${idx}`, () => {
    const b = BILLBOARDS[idx % BILLBOARDS.length];
    const [cv, c] = canvas(1024, 512);
    c.fillStyle = b.bg;
    c.fillRect(0, 0, 1024, 512);
    // türkmen nagyşly gyra
    c.fillStyle = 'rgba(201,160,60,0.95)';
    c.fillRect(0, 0, 1024, 26);
    c.fillRect(0, 486, 1024, 26);
    for (let x = 16; x < 1024; x += 48) {
      c.fillStyle = b.bg;
      c.beginPath();
      c.moveTo(x, 13); c.lineTo(x + 10, 3); c.lineTo(x + 20, 13); c.lineTo(x + 10, 23); c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(x, 499); c.lineTo(x + 10, 489); c.lineTo(x + 20, 499); c.lineTo(x + 10, 509); c.closePath();
      c.fill();
    }
    // nyşan
    c.save();
    c.translate(190, 256);
    c.fillStyle = b.fg;
    c.strokeStyle = b.fg;
    c.lineWidth = 16;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, 130, 0, Math.PI * 2);
    c.stroke();
    if (b.icon === 'belt') {
      c.beginPath(); c.arc(0, -55, 28, 0, Math.PI * 2); c.fill();
      c.fillRect(-40, -20, 80, 100);
      c.strokeStyle = b.bg; c.lineWidth = 14;
      c.beginPath(); c.moveTo(-40, -20); c.lineTo(40, 80); c.stroke();
    } else if (b.icon === 'speed') {
      c.font = 'bold 120px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('60', 0, 8);
    } else if (b.icon === 'ped') {
      c.beginPath(); c.arc(0, -70, 22, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(0, -40); c.lineTo(-8, 30); c.lineTo(-45, 95); c.moveTo(-8, 30); c.lineTo(35, 95);
      c.moveTo(-40, 0); c.lineTo(0, -35); c.lineTo(40, 5); c.stroke();
    } else if (b.icon === 'phone') {
      c.fillRect(-38, -75, 76, 150);
      c.strokeStyle = '#b3261e'; c.lineWidth = 20;
      c.beginPath(); c.moveTo(-92, -92); c.lineTo(92, 92); c.stroke();
    } else {
      c.fillStyle = '#1d8f4e'; c.fillRect(-100, -66, 200, 132);
      c.fillStyle = '#c8202f'; c.fillRect(-76, -66, 28, 132);
    }
    c.restore();
    c.fillStyle = b.fg;
    c.font = 'bold 70px Arial, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    b.text.forEach((line, i) => c.fillText(line, 370, 200 + i * 105, 630));
    return tex(cv, { repeat: false });
  });
}

// ---------------- Beýlekiler ----------------
/** Çyranyň ýagtylyk tegmili (gije ýoluň üstünde) */
export const glowTexture = () => cached('glow', () => {
  const [cv, c] = canvas(128);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return tex(cv, { repeat: false });
});

/** Ýasama gedir: sary-gara zolaklar */
export const bumpTexture = () => cached('bump', () => {
  const [cv, c] = canvas(256, 32);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#1b1b1b' : '#f2c230';
    c.fillRect(i * 32, 0, 32, 32);
  }
  return tex(cv);
});

/** Ýol işleri üçin gyzyl-ak zolakly päsgelçilik */
export const barrierTexture = () => cached('barrier', () => {
  const [cv, c] = canvas(256, 64);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 256, 64);
  c.fillStyle = '#d32020';
  for (let x = -64; x < 256; x += 48) {
    c.beginPath();
    c.moveTo(x, 64); c.lineTo(x + 24, 64); c.lineTo(x + 88, 0); c.lineTo(x + 64, 0); c.closePath();
    c.fill();
  }
  return tex(cv);
});

/** Ýoldaky okly bellikler (atlas): S, L, R, SL, SR, LR, SLR */
export const ARROW_KINDS = ['S', 'L', 'R', 'SL', 'SR', 'LR', 'SLR'];
export const arrowAtlas = () => cached('arrows', () => {
  const cw = 128, chh = 320;
  const [cv, c] = canvas(cw * ARROW_KINDS.length, chh);
  c.fillStyle = '#ffffff';
  const shaft = (x) => c.fillRect(x - 7, 150, 14, 165);
  const up = (x) => {
    c.fillRect(x - 7, 40, 14, 130);
    c.beginPath(); c.moveTo(x - 28, 60); c.lineTo(x, 5); c.lineTo(x + 28, 60); c.closePath(); c.fill();
  };
  const side = (x, s) => {
    c.beginPath();
    c.moveTo(x - 7, 175); c.quadraticCurveTo(x - 7, 120, x + s * 30, 118); c.lineTo(x + s * 30, 132);
    c.quadraticCurveTo(x + 7, 134, x + 7, 175); c.closePath();
    if (s < 0) {
      c.beginPath();
      c.moveTo(x + 7, 175); c.quadraticCurveTo(x + 7, 120, x - 30, 118); c.lineTo(x - 30, 132);
      c.quadraticCurveTo(x - 7, 134, x - 7, 175); c.closePath();
    }
    c.fill();
    c.beginPath();
    c.moveTo(x + s * 28, 96); c.lineTo(x + s * 62, 125); c.lineTo(x + s * 28, 154); c.closePath();
    c.fill();
  };
  ARROW_KINDS.forEach((k, i) => {
    const x = i * cw + cw / 2;
    shaft(x);
    if (k.includes('S')) up(x);
    if (k.includes('L')) side(x, -1);
    if (k.includes('R')) side(x, 1);
  });
  const t = tex(cv, { repeat: false });
  return { texture: t, cells: ARROW_KINDS.length };
});
