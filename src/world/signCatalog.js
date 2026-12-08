// Türkmenistanda hereket edýän ýol belgileriniň doly katalogy ("Ýol hereketi we howpsuzlygy"
// boýunça belgileniş: 1 — duýduryjy, 2 — ileri tutulmak, 3 — gadagan ediji, 4 — buýrujy,
// 5 — maglumat-görkeziji, 6 — hyzmat, 7 — goşmaça maglumat tagtajyklary).
// Her belgi Canvas arkaly çekilýär (daşky surat faýly gerek däl).

export const SIGN_GROUPS = ['1', '2', '3', '4', '5', '6', '7'];

const RED = '#d71920', BLUE = '#1c58c4', YEL = '#ffd200', BLK = '#111', WH = '#fff';
const ORANGE = '#f28c00', GREY = '#8a8f96';

// ---------------------------------------------------------------------------------
// Çekiş kömekçileri
// ---------------------------------------------------------------------------------
function path(c, pts, close = false) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}
function fpoly(c, pts, col) { path(c, pts, true); c.fillStyle = col; c.fill(); }
function spoly(c, pts, w, col, close = false) {
  path(c, pts, close);
  c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
function dot(c, x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
function ringS(c, x, y, r, w, col) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
function rrect(c, x, y, w, h, r, col) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = col; c.fill(); }
function rrectS(c, x, y, w, h, r, lw, col) { c.beginPath(); c.roundRect(x, y, w, h, r); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); }
function txt(c, s, x, y, size, col, { weight = 'bold', align = 'center', maxW } = {}) {
  c.fillStyle = col;
  c.font = `${weight} ${size}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (maxW) c.fillText(s, x, y + size * 0.05, maxW);
  else c.fillText(s, x, y + size * 0.05);
}
/** Ýerli koordinatlarda (−50..50) piktogramma çekmek */
function at(c, x, y, s, fn) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  fn();
  c.restore();
}
/** Ok: döwük çyzyk + ujunda üçburçluk */
function arrow(c, pts, w, col, head = w * 2.1) {
  const n = pts.length;
  const [x1, y1] = pts[n - 2], [x2, y2] = pts[n - 1];
  const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  const shaft = pts.slice(0, -1).concat([[x2 - ux * head * 0.8, y2 - uy * head * 0.8]]);
  path(c, shaft);
  c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'butt'; c.lineJoin = 'round'; c.stroke();
  const px = -uy, py = ux;
  fpoly(c, [[x2, y2], [x2 - ux * head + px * head * 0.62, y2 - uy * head + py * head * 0.62], [x2 - ux * head - px * head * 0.62, y2 - uy * head - py * head * 0.62]], col);
}
function curve(x0, y0, cx, cy, x1, y1, n = 10) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]);
  }
  return pts;
}
function slash(c, col = RED, w = 22) { spoly(c, [[46, 46], [210, 210]], w, col); }

// ---------------------------------------------------------------------------------
// Esasy görnüşler
// ---------------------------------------------------------------------------------
const C = 128;
function warnFrame(c, down = false) {
  const outer = down ? [[10, 26], [246, 26], [128, 240]] : [[128, 14], [246, 228], [10, 228]];
  const inner = down ? [[46, 47], [210, 47], [128, 194]] : [[128, 52], [210, 207], [46, 207]];
  path(c, outer, true); c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = RED; c.stroke(); c.fillStyle = RED; c.fill();
  fpoly(c, inner, WH);
}
const WC = [128, 156]; // duýduryjy belginiň merkezi
function prohibFrame(c, fill = WH) { dot(c, C, C, 124, RED); dot(c, C, C, 98, fill); }
function mandFrame(c) { dot(c, C, C, 124, WH); dot(c, C, C, 118, BLUE); }
function squareFrame(c, col = BLUE, w = 256, h = 256) { rrect(c, 2, 2, w - 4, h - 4, 20, WH); rrect(c, 9, 9, w - 18, h - 18, 15, col); }
function plateFrame(c, w, h, col = WH, border = BLK) { rrect(c, 2, 2, w - 4, h - 4, 10, border); rrect(c, 8, 8, w - 16, h - 16, 6, col); }
function endStripes(c, r = 104) {
  c.save();
  c.beginPath(); c.arc(C, C, r, 0, Math.PI * 2); c.clip();
  for (let k = -2; k <= 2; k++) spoly(c, [[C - 130 + k * 10, C + 130 + k * 10], [C + 130 + k * 10, C - 130 + k * 10]], 4, BLK);
  c.restore();
}

// ---------------------------------------------------------------------------------
// Piktogrammalar (ýerli koordinatlar −50..50)
// ---------------------------------------------------------------------------------
const PIC = {
  person(c, col = BLK) {
    dot(c, 6, -40, 9, col);
    spoly(c, [[4, -26], [0, 6]], 12, col);
    spoly(c, [[0, 6], [-14, 24], [-20, 46]], 9, col);
    spoly(c, [[0, 6], [12, 24], [18, 46]], 9, col);
    spoly(c, [[3, -22], [-12, -6], [-16, 10]], 8, col);
    spoly(c, [[3, -22], [18, -8], [26, 2]], 8, col);
  },
  child(c, col = BLK) {
    dot(c, 0, -22, 8, col);
    spoly(c, [[0, -10], [0, 14]], 10, col);
    spoly(c, [[0, 14], [-9, 38]], 8, col); spoly(c, [[0, 14], [10, 38]], 8, col);
    spoly(c, [[0, -6], [-12, 8]], 7, col); spoly(c, [[0, -6], [13, 6]], 7, col);
  },
  carSide(c, col = BLK, win = WH) {
    path(c, [[-48, 10], [-48, -4], [-34, -10], [-20, -28], [18, -28], [32, -10], [48, -6], [48, 10]], true);
    c.fillStyle = col; c.fill();
    fpoly(c, [[-16, -23], [-2, -23], [-2, -11], [-26, -11]], win);
    fpoly(c, [[3, -23], [15, -23], [25, -11], [3, -11]], win);
    dot(c, -27, 12, 11, col); dot(c, 27, 12, 11, col);
    dot(c, -27, 12, 4, win); dot(c, 27, 12, 4, win);
  },
  carRear(c, col = BLK, win = WH) {
    fpoly(c, [[-20, -6], [-15, -28], [15, -28], [20, -6]], col);
    rrect(c, -30, -8, 60, 28, 5, col);
    c.fillStyle = col; c.fillRect(-28, 18, 13, 15); c.fillRect(15, 18, 13, 15);
    fpoly(c, [[-11, -23], [11, -23], [14, -11], [-14, -11]], win);
  },
  truck(c, col = BLK, win = WH) {
    c.fillStyle = col;
    c.fillRect(-50, -32, 66, 40);
    path(c, [[18, 8], [18, -24], [36, -24], [48, -6], [48, 8]], true); c.fill();
    fpoly(c, [[24, -19], [34, -19], [41, -8], [24, -8]], win);
    dot(c, -34, 12, 10, col); dot(c, -12, 12, 10, col); dot(c, 32, 12, 10, col);
    dot(c, -34, 12, 4, win); dot(c, -12, 12, 4, win); dot(c, 32, 12, 4, win);
  },
  bus(c, col = BLK, win = WH) {
    rrect(c, -50, -30, 100, 40, 6, col);
    for (let k = 0; k < 5; k++) rrect(c, -44 + k * 17, -24, 13, 14, 2, win);
    rrect(c, 40, -24, 6, 26, 2, win);
    dot(c, -30, 12, 10, col); dot(c, 30, 12, 10, col);
    dot(c, -30, 12, 4, win); dot(c, 30, 12, 4, win);
  },
  motorcycle(c, col = BLK) {
    ringS(c, -30, 18, 15, 7, col); ringS(c, 30, 18, 15, 7, col);
    spoly(c, [[-30, 18], [-8, -2], [16, -2], [30, 18]], 7, col);
    fpoly(c, [[-16, -6], [6, -10], [8, 2], [-12, 4]], col);
    spoly(c, [[16, -2], [22, -22], [30, -24]], 6, col);
    dot(c, -2, -34, 7, col); spoly(c, [[-4, -26], [-8, -6]], 9, col); spoly(c, [[-6, -20], [20, -20]], 6, col);
  },
  bicycle(c, col = BLK) {
    ringS(c, -28, 16, 18, 5, col); ringS(c, 28, 16, 18, 5, col);
    spoly(c, [[-28, 16], [-8, 16], [8, -10], [-14, -10], [-28, 16]], 5, col);
    spoly(c, [[8, -10], [28, 16]], 5, col);
    spoly(c, [[-8, 16], [-16, -18]], 5, col); spoly(c, [[-22, -18], [-10, -18]], 6, col);
    spoly(c, [[8, -10], [4, -22], [14, -24]], 5, col);
  },
  tractor(c, col = BLK) {
    dot(c, -18, 12, 24, col); dot(c, -18, 12, 9, WH); dot(c, 32, 22, 13, col); dot(c, 32, 22, 5, WH);
    c.fillStyle = col; c.fillRect(-10, -6, 48, 18);
    fpoly(c, [[-36, -12], [-36, -44], [-6, -44], [-6, -12]], col);
    fpoly(c, [[-30, -38], [-12, -38], [-12, -18], [-30, -18]], WH);
    spoly(c, [[22, -6], [22, -24]], 5, col);
  },
  horse(c, col = BLK) {
    // at bilen araba
    path(c, [[-6, -4], [30, -6], [38, -20], [46, -30], [50, -22], [42, -14], [40, 0], [34, 6], [-4, 6]], true); c.fillStyle = col; c.fill();
    spoly(c, [[0, 4], [-2, 26]], 6, col); spoly(c, [[8, 4], [10, 26]], 6, col);
    spoly(c, [[26, 4], [24, 26]], 6, col); spoly(c, [[34, 4], [38, 26]], 6, col);
    spoly(c, [[-6, -2], [-14, 12]], 5, col);
    c.fillStyle = col; c.fillRect(-50, -14, 34, 16);
    ringS(c, -33, 16, 12, 5, col);
    spoly(c, [[-16, -6], [-2, -4]], 4, col);
  },
  cow(c, col = BLK) {
    rrect(c, -34, -18, 62, 30, 12, col);
    for (const x of [-28, -18, 14, 24]) spoly(c, [[x, 6], [x, 32]], 7, col);
    path(c, [[22, -16], [36, -24], [50, -18], [50, -4], [38, -2], [28, -6]], true); c.fill();
    spoly(c, [[36, -24], [32, -36]], 4, col); spoly(c, [[44, -22], [46, -34]], 4, col);
    spoly(c, [[-34, -12], [-44, 6]], 4, col);
  },
  camel(c, col = BLK) {
    path(c, [[-38, 0], [-34, -16], [-22, -20], [-12, -38], [0, -22], [10, -18], [22, -18], [28, -26], [32, -42],
      [40, -48], [50, -46], [50, -40], [42, -38], [38, -20], [32, -4], [20, 4], [-30, 6]], true);
    c.fillStyle = col; c.fill();
    for (const [x, d] of [[-28, -4], [-20, 4], [12, -2], [22, 4]]) spoly(c, [[x, 2], [x + d, 22], [x + d, 44]], 6, col);
    spoly(c, [[-38, -2], [-46, 14]], 4, col);
  },
  deer(c, col = BLK) {
    path(c, [[-32, -6], [-26, -18], [16, -18], [24, -30], [34, -40], [44, -36], [38, -28], [30, -10], [22, 4], [-26, 6]], true);
    c.fillStyle = col; c.fill();
    for (const [x, d] of [[-24, -8], [-14, 4], [10, -4], [18, 8]]) spoly(c, [[x, 2], [x + d, 40]], 6, col);
    spoly(c, [[34, -40], [26, -52], [16, -54]], 4, col); spoly(c, [[30, -48], [34, -56]], 4, col);
    spoly(c, [[38, -40], [44, -52], [52, -54]], 4, col);
    spoly(c, [[-32, -6], [-40, -14]], 5, col);
  },
  train(c, col = BLK) {
    c.fillStyle = col;
    c.fillRect(-46, -14, 60, 26); c.fillRect(14, -34, 32, 46);
    c.fillRect(-36, -34, 12, 22);
    fpoly(c, [[-40, -40], [-20, -40], [-24, -34], [-36, -34]], col);
    fpoly(c, [[20, -28], [40, -28], [40, -14], [20, -14]], WH);
    for (const x of [-34, -12, 10, 32]) { dot(c, x, 18, 10, col); dot(c, x, 18, 3.5, WH); }
    fpoly(c, [[-46, 4], [-56, 22], [-46, 22]], col);
  },
  tram(c, col = BLK) {
    rrect(c, -44, -22, 88, 44, 8, col);
    for (let k = 0; k < 4; k++) rrect(c, -36 + k * 19, -14, 14, 14, 2, WH);
    spoly(c, [[-10, -22], [6, -40], [-8, -48]], 4, col); spoly(c, [[-20, -50], [8, -50]], 4, col);
    dot(c, -26, 26, 7, col); dot(c, 26, 26, 7, col);
  },
  plane(c, col = BLK) {
    fpoly(c, [[0, -50], [7, -40], [7, -10], [48, 8], [48, 16], [7, 6], [6, 32], [18, 42], [18, 48], [0, 42],
      [-18, 48], [-18, 42], [-6, 32], [-7, 6], [-48, 16], [-48, 8], [-7, -10], [-7, -40]], col);
  },
  trafficLight(c) {
    rrect(c, -18, -50, 36, 100, 8, BLK);
    dot(c, 0, -30, 11, RED); dot(c, 0, 0, 11, YEL); dot(c, 0, 30, 11, '#13a538');
  },
  worker(c, col = BLK) {
    dot(c, -4, -36, 9, col);
    spoly(c, [[-6, -24], [-16, 4]], 12, col);
    spoly(c, [[-16, 4], [-30, 22], [-34, 44]], 9, col); spoly(c, [[-16, 4], [-4, 24], [2, 44]], 9, col);
    spoly(c, [[-8, -20], [8, -6], [18, 6]], 8, col);
    spoly(c, [[2, -20], [30, 22]], 5, col); fpoly(c, [[24, 18], [40, 26], [34, 36], [20, 28]], col);
    fpoly(c, [[16, 46], [34, 30], [52, 46]], col);
  },
  rocks(c, col = BLK) {
    fpoly(c, [[-50, 48], [-50, -48], [-28, -40], [-10, 48]], col);
    for (const [x, y, r] of [[-2, -30, 8], [10, -8, 7], [22, 18, 9], [6, 32, 6], [34, 40, 8]]) {
      fpoly(c, [[x - r, y], [x - r * 0.4, y - r], [x + r, y - r * 0.6], [x + r * 0.8, y + r * 0.7], [x - r * 0.2, y + r]], col);
    }
  },
  sand(c, col = BLK) {
    path(c, [[-50, 40], [-50, 18], [-30, 0], [-12, 12], [8, -10], [30, 8], [50, -6], [50, 40]], true); c.fillStyle = col; c.fill();
    at(c, 0, -26, 0.5, () => PIC.carSide(c, col));
  },
  windsock(c, col = BLK) {
    spoly(c, [[-38, 48], [-38, -46]], 6, col);
    fpoly(c, [[-38, -44], [40, -30], [40, -12], [-38, -14]], col);
    fpoly(c, [[-8, -39], [6, -37], [6, -19], [-8, -18]], WH);
    fpoly(c, [[20, -34], [32, -32], [32, -15], [20, -16]], WH);
  },
  tunnel(c, col = BLK) {
    c.beginPath(); c.moveTo(-50, 46); c.lineTo(-50, -6); c.arc(0, -6, 50, Math.PI, 0); c.lineTo(50, 46); c.lineTo(30, 46);
    c.lineTo(30, 0); c.arc(0, 0, 30, 0, Math.PI, true); c.lineTo(-30, 46); c.closePath(); c.fillStyle = col; c.fill();
  },
  bridge(c, col = BLK) {
    c.fillStyle = col; c.fillRect(-50, 0, 34, 8); c.fillRect(16, 0, 34, 8);
    fpoly(c, [[-16, 0], [6, -40], [14, -36], [-8, 8]], col);
    for (let k = 0; k < 2; k++) spoly(c, [[-48, 26 + k * 14], [-24, 20 + k * 14], [0, 26 + k * 14], [24, 20 + k * 14], [48, 26 + k * 14]], 5, col);
  },
  embankment(c, col = BLK) {
    c.fillStyle = col; c.fillRect(-50, -6, 50, 8);
    at(c, 14, -4, 0.55, () => { c.rotate(0.55); PIC.carSide(c, col); });
    for (let k = 0; k < 3; k++) spoly(c, [[-48, 22 + k * 12], [-30, 16 + k * 12], [-12, 22 + k * 12], [6, 16 + k * 12], [24, 22 + k * 12], [42, 16 + k * 12]], 4, col);
  },
  horn(c, col = BLK) {
    fpoly(c, [[-40, -8], [-20, -8], [30, -34], [30, 34], [-20, 8], [-40, 8]], col);
    rrect(c, -48, -12, 10, 24, 3, col);
  },
  fuel(c, col = BLK) {
    rrect(c, -30, -40, 40, 86, 6, col);
    fpoly(c, [[-22, -32], [2, -32], [2, -10], [-22, -10]], WH);
    spoly(c, [[10, -24], [28, -14], [28, 24], [20, 30], [14, 22]], 6, col);
  },
  wrench(c, col = BLK) {
    spoly(c, [[-30, 30], [20, -20]], 14, col);
    c.beginPath(); c.arc(26, -26, 18, 0, Math.PI * 2); c.fillStyle = col; c.fill();
    fpoly(c, [[22, -50], [34, -38], [28, -24], [16, -30]], WH);
  },
  phone(c, col = BLK) {
    path(c, [[-38, -24], [-28, -36], [-14, -26], [-20, -12], [-6, 6], [10, 18], [22, 12], [34, 26], [24, 38],
      [6, 34], [-16, 18], [-32, -2]], true);
    c.fillStyle = col; c.fill();
  },
  food(c, col = BLK) {
    spoly(c, [[-18, -44], [-18, 44]], 8, col);
    for (const x of [-28, -18, -8]) spoly(c, [[x, -44], [x, -18]], 4, col);
    spoly(c, [[-28, -18], [-8, -18]], 6, col);
    path(c, [[16, 44], [16, -44], [30, -30], [28, 0], [16, 4]], true); c.fillStyle = col; c.fill();
  },
  tap(c, col = BLK) {
    c.fillStyle = col; c.fillRect(-46, -26, 60, 16); c.fillRect(-2, -26, 16, 34);
    c.fillRect(-14, -40, 24, 8); c.fillRect(-4, -40, 8, 16);
    path(c, [[6, 20], [12, 32], [6, 40], [0, 32]], true); c.fill();
  },
  bed(c, col = BLK) {
    c.fillStyle = col; c.fillRect(-46, -20, 8, 52); c.fillRect(-46, 6, 92, 12); c.fillRect(38, 6, 8, 26);
    dot(c, -26, -4, 9, col); rrect(c, -14, -10, 58, 14, 5, col);
  },
  tent(c, col = BLK) {
    fpoly(c, [[-48, 40], [0, -40], [48, 40]], col);
    fpoly(c, [[-12, 40], [0, 8], [12, 40]], WH);
  },
  rest(c, col = BLK) {
    // agaç we stol
    dot(c, -24, -22, 22, col); c.fillStyle = col; c.fillRect(-28, -4, 8, 46);
    c.fillRect(0, 4, 48, 7); c.fillRect(6, 10, 6, 32); c.fillRect(36, 10, 6, 32); c.fillRect(-2, 26, 52, 5);
  },
  cross(c, col = RED) { c.fillStyle = col; c.fillRect(-12, -40, 24, 80); c.fillRect(-40, -12, 80, 24); },
  swimmer(c, col = BLK) {
    dot(c, -26, -10, 9, col); spoly(c, [[-16, -6], [22, -14]], 10, col); spoly(c, [[-12, -10], [-2, -28], [14, -30]], 7, col);
    for (let k = 0; k < 2; k++) spoly(c, [[-48, 12 + k * 14], [-32, 6 + k * 14], [-16, 12 + k * 14], [0, 6 + k * 14], [16, 12 + k * 14], [32, 6 + k * 14], [48, 12 + k * 14]], 5, col);
  },
  extinguisher(c, col = RED) {
    rrect(c, -14, -26, 28, 72, 10, col);
    c.fillStyle = BLK; c.fillRect(-6, -40, 12, 14);
    spoly(c, [[6, -34], [26, -34], [32, -14]], 6, BLK);
  },
  wheelchair(c, col = BLK) {
    dot(c, -4, -42, 8, col);
    spoly(c, [[-6, -30], [-6, 2], [18, 2], [26, 28], [36, 26]], 9, col);
    spoly(c, [[-6, -16], [14, -16]], 7, col);
    c.beginPath(); c.arc(-8, 18, 24, -0.2, Math.PI * 1.7); c.lineWidth = 7; c.strokeStyle = col; c.stroke();
  },
  house(c, col = BLK) {
    fpoly(c, [[-30, -6], [0, -36], [30, -6]], col);
    c.fillStyle = col; c.fillRect(-24, -8, 48, 40);
    c.fillStyle = WH; c.fillRect(-6, 10, 12, 22);
  },
  motorway(c, col = WH) {
    // köpri üstünden geçýän ýol
    c.fillStyle = col; c.fillRect(-50, -10, 100, 12);
    c.fillRect(-36, 2, 10, 44); c.fillRect(26, 2, 10, 44);
    fpoly(c, [[-14, 46], [-6, 8], [6, 8], [14, 46]], col);
    spoly(c, [[-48, -22], [48, -22]], 5, col);
  },
  bump(c, col = BLK) {
    c.beginPath(); c.moveTo(-50, 30); c.lineTo(-30, 30); c.quadraticCurveTo(0, -30, 30, 30); c.lineTo(50, 30); c.lineTo(50, 40); c.lineTo(-50, 40); c.closePath();
    c.fillStyle = col; c.fill();
  },
};

// Piktogrammany berlen ýerde çekmek
const pic = (c, name, x, y, s, col) => at(c, x, y, s, () => PIC[name](c, col));

function warn(name, s = 0.95, opts = {}) {
  return (c) => { warnFrame(c); pic(c, name, WC[0], WC[1] + (opts.dy || 0), s, opts.col || BLK); };
}
function prohib(name, s = 1.2, opts = {}) {
  return (c) => {
    prohibFrame(c);
    pic(c, name, C, C + (opts.dy || 0), s, BLK);
    if (opts.slash) slash(c);
  };
}
function mand(name, s = 1.2) {
  return (c) => { mandFrame(c); pic(c, name, C, C, s, WH); };
}

// Oklar (mandatory / öwrüm)
function arrowsFor(c, dirs, col, s = 1, x = C, y = C) {
  at(c, x, y, s, () => {
    const W = 16;
    if (dirs.includes('S')) arrow(c, [[0, 70], [0, -70]], W, col, 36);
    const base = dirs.includes('S') ? 20 : -6;
    if (dirs.includes('R')) arrow(c, [[0, 70], ...curve(0, base + 10, 0, base - 26, 30, base - 26), [70, base - 26]], W, col, 36);
    if (dirs.includes('L')) arrow(c, [[0, 70], ...curve(0, base + 10, 0, base - 26, -30, base - 26), [-70, base - 26]], W, col, 36);
    if (dirs.includes('U')) arrow(c, [[30, 70], [30, -20], ...curve(30, -20, 30, -60, 0, -60), ...curve(0, -60, -30, -60, -30, -20), [-30, 30]], W, col, 34);
  });
}

function speedText(c, v, col = BLK) {
  txt(c, String(v), C, C + 2, v >= 100 ? 92 : 112, col);
}

// ---------------------------------------------------------------------------------
// Katalog
// ---------------------------------------------------------------------------------
export const CATALOG = [];
const byId = new Map();
/**
 * def(id, draw, opts): opts.w, opts.h — Canvas ölçegi (adaty 256×256); opts.size — metrdäki ini;
 * opts.name — dil faýlyndaky ady (meňzeş belgiler üçin umumy at)
 */
function def(id, draw, opts = {}) {
  const e = { id, group: id.split('.')[0], draw, w: opts.w ?? 256, h: opts.h ?? 256, name: opts.name ?? id, ...opts };
  CATALOG.push(e);
  byId.set(id, e);
}
export const getSign = (id) => byId.get(id);

// ======================= 1. Duýduryjy belgiler =======================
def('1.1', warn('fence'));
PIC.fence = (c, col = BLK) => {
  c.fillStyle = col;
  for (const x of [-38, -12, 14, 40]) { c.fillRect(x - 5, -34, 10, 72); fpoly(c, [[x - 5, -34], [x, -44], [x + 5, -34]], col); }
  c.fillRect(-48, -20, 96, 10); c.fillRect(-48, 12, 96, 10);
};
def('1.2', warn('train', 0.82));
const xCross = (double) => (c) => {
  c.save(); c.translate(C, C);
  for (const r of [0.75, -0.75]) {
    c.save(); c.rotate(r);
    rrect(c, -122, -20, 244, 40, 4, RED); rrect(c, -116, -13, 232, 26, 3, WH);
    c.restore();
  }
  if (double) { fpoly(c, [[-50, 96], [0, 66], [50, 96], [40, 110], [0, 84], [-40, 110]], RED); }
  c.restore();
};
def('1.3.1', xCross(false));
def('1.3.2', xCross(true));
const approachRail = (n, mirror) => (c) => {
  rrect(c, 2, 2, 60, 252, 6, WH);
  c.save(); c.beginPath(); c.rect(6, 6, 52, 244); c.clip();
  for (let k = 0; k < n; k++) {
    const y = 60 + k * 70;
    fpoly(c, mirror ? [[0, y + 30], [64, y - 10], [64, y + 14], [0, y + 54]] : [[0, y - 10], [64, y + 30], [64, y + 54], [0, y + 14]], RED);
  }
  c.restore();
  rrectS(c, 3, 3, 58, 250, 6, 3, GREY);
};
['1.4.1', '1.4.2', '1.4.3', '1.4.4', '1.4.5', '1.4.6'].forEach((id, i) => def(id, approachRail(3 - (i % 3), i >= 3), { w: 64, h: 256, name: '1.4' }));
def('1.5', warn('tram', 0.85));
def('1.6', (c) => { warnFrame(c); c.fillStyle = BLK; c.fillRect(C - 9, 100, 18, 100); c.fillRect(C - 50, 141, 100, 18); });
def('1.7', (c) => {
  warnFrame(c);
  at(c, WC[0], WC[1] + 4, 0.78, () => {
    for (let k = 0; k < 3; k++) {
      c.save(); c.rotate((k * Math.PI * 2) / 3);
      c.beginPath(); c.arc(0, 0, 36, -0.3, 1.45); c.lineWidth = 12; c.strokeStyle = BLK; c.stroke();
      const a = 1.6;
      fpoly(c, [[Math.cos(a) * 36 - 14, Math.sin(a) * 36 - 10], [Math.cos(a) * 36 + 14, Math.sin(a) * 36 - 10], [Math.cos(a + 0.35) * 36, Math.sin(a + 0.35) * 36 + 8]].map(([x, y]) => [x, y]), BLK);
      c.restore();
    }
  });
});
def('1.8', warn('trafficLight', 0.78));
def('1.9', warn('bridge', 0.8));
def('1.10', warn('embankment', 0.82));
const curveSign = (right, double) => (c) => {
  warnFrame(c);
  at(c, WC[0], WC[1] + 6, 0.9, () => {
    const m = right ? 1 : -1;
    if (!double) arrow(c, [[-18 * m, 46], [-18 * m, 0], ...curve(-18 * m, 0, -18 * m, -30, 20 * m, -30), [34 * m, -30]], 12, BLK, 26);
    else arrow(c, [[-16 * m, 46], [-16 * m, 16], ...curve(-16 * m, 16, -16 * m, -6, 10 * m, -6), ...curve(10 * m, -6, 26 * m, -6, 20 * m, -28), [12 * m, -46]], 11, BLK, 24);
  });
};
def('1.11.1', curveSign(true, false), { name: '1.11' });
def('1.11.2', curveSign(false, false), { name: '1.11' });
def('1.12.1', curveSign(true, true), { name: '1.12' });
def('1.12.2', curveSign(false, true), { name: '1.12' });
const slope = (down) => (c) => {
  warnFrame(c);
  fpoly(c, down ? [[60, 120], [60, 196], [196, 196]] : [[196, 120], [196, 196], [60, 196]], BLK);
  txt(c, '10%', down ? 150 : 106, 140, 34, BLK);
};
def('1.13', slope(true));
def('1.14', slope(false));
def('1.15', (c) => {
  warnFrame(c);
  pic(c, 'carRear', WC[0], WC[1] - 18, 0.75, BLK);
  for (const m of [-1, 1]) spoly(c, curve(C + m * 14, 172, C + m * 40, 182, C + m * 10, 198).map(([x, y]) => [x, y]), 6, BLK);
});
def('1.16.1', (c) => { warnFrame(c); at(c, WC[0], WC[1] + 12, 0.95, () => { c.beginPath(); c.moveTo(-50, 30); c.quadraticCurveTo(-25, -18, 0, 30); c.quadraticCurveTo(25, -18, 50, 30); c.lineTo(50, 40); c.lineTo(-50, 40); c.closePath(); c.fillStyle = BLK; c.fill(); }); });
def('1.16.2', warn('bump', 0.95, { dy: 10 }));
def('1.17', (c) => {
  warnFrame(c); pic(c, 'carSide', WC[0] + 14, WC[1] + 10, 0.62, BLK);
  for (const [x, y] of [[80, 140], [92, 122], [70, 166], [104, 150], [84, 186]]) dot(c, x, y, 6, BLK);
});
const narrow = (left, right) => (c) => {
  warnFrame(c);
  at(c, WC[0], WC[1] + 6, 0.9, () => {
    spoly(c, left ? [[-30, 48], [-30, 14], [-12, -10], [-12, -46]] : [[-24, 48], [-24, -46]], 10, BLK);
    spoly(c, right ? [[30, 48], [30, 14], [12, -10], [12, -46]] : [[24, 48], [24, -46]], 10, BLK);
  });
};
def('1.18.1', narrow(true, true));
def('1.18.2', narrow(false, true));
def('1.18.3', narrow(true, false));
def('1.19', (c) => {
  warnFrame(c);
  at(c, WC[0], WC[1] + 6, 0.85, () => {
    arrow(c, [[-18, 48], [-18, -46]], 12, BLK, 26);
    arrow(c, [[18, -46], [18, 48]], 12, BLK, 26);
  });
});
def('1.20', (c) => {
  warnFrame(c);
  c.fillStyle = BLK; for (let k = 0; k < 4; k++) c.fillRect(70 + k * 32, 188, 18, 10);
  pic(c, 'person', WC[0], WC[1] - 10, 0.78, BLK);
});
def('1.21', (c) => { warnFrame(c); pic(c, 'child', WC[0] - 18, WC[1] + 4, 1.0, BLK); pic(c, 'child', WC[0] + 20, WC[1] + 12, 0.8, BLK); });
def('1.22', warn('bicycle', 0.85));
def('1.23', warn('worker', 0.88));
def('1.24.1', warn('cow', 0.9));
def('1.24.2', warn('camel', 0.9));
def('1.25', warn('deer', 0.88));
def('1.26.1', warn('rocks', 0.82));
def('1.26.2', warn('sand', 0.9));
def('1.27', warn('windsock', 0.85));
def('1.28', warn('plane', 0.8));
def('1.29', warn('tunnel', 0.8));
def('1.30', (c) => { warnFrame(c); rrect(c, C - 10, 100, 20, 66, 6, BLK); dot(c, C, 186, 11, BLK); });
const chevrons = (dir) => (c) => {
  rrect(c, 2, 2, 252, 124, 8, RED);
  const draw = (x0, m) => { for (let k = 0; k < 2; k++) spoly(c, [[x0 + k * 46 * m, 26], [x0 + k * 46 * m + 34 * m, 64], [x0 + k * 46 * m, 102]], 16, WH); };
  if (dir === 'R') draw(70, 1);
  else if (dir === 'L') draw(186, -1);
  else { draw(150, 1); draw(106, -1); }
};
def('1.31.1', chevrons('R'), { w: 256, h: 128, name: '1.31' });
def('1.31.2', chevrons('L'), { w: 256, h: 128, name: '1.31' });
def('1.31.3', chevrons('B'), { w: 256, h: 128, name: '1.31' });
def('1.32', (c) => {
  warnFrame(c);
  at(c, WC[0], WC[1] + 6, 0.9, () => {
    fpoly(c, [[-50, 40], [-50, 4], [10, 4], [30, 40]], BLK);
    c.save(); c.translate(18, -16); c.rotate(0.45); c.scale(0.55, 0.55); PIC.carSide(c, BLK); c.restore();
  });
});
def('1.33', (c) => {
  warnFrame(c);
  for (const [dx, dy] of [[0, -26], [-26, 16], [26, 16]]) pic(c, 'carRear', WC[0] + dx, WC[1] + dy, 0.55, BLK);
});

// ======================= 2. Ileri tutulmak belgileri =======================
def('2.1', (c) => {
  c.save(); c.translate(C, C); c.rotate(Math.PI / 4);
  rrect(c, -88, -88, 176, 176, 8, WH); rrectS(c, -88, -88, 176, 176, 8, 3, GREY); rrect(c, -62, -62, 124, 124, 4, YEL);
  c.restore();
});
def('2.2', (c) => {
  getSign('2.1').draw(c);
  c.save(); c.beginPath(); c.moveTo(C, 6); c.lineTo(250, C); c.lineTo(C, 250); c.lineTo(6, C); c.closePath(); c.clip();
  for (let k = -3; k <= 3; k++) spoly(c, [[30 + k * 14, 226 + k * 14], [226 + k * 14, 30 + k * 14]], 5, BLK);
  c.restore();
});
const junction = (shape) => (c) => {
  warnFrame(c);
  c.fillStyle = BLK; c.fillRect(C - 10, 96, 20, 104);
  const y = 148;
  const side = (m, ang) => {
    const pts = ang === 0 ? [[C, y], [C + m * 52, y]] : ang > 0 ? [[C, y + 10], [C + m * 48, y - 30]] : [[C, y - 10], [C + m * 48, y + 30]];
    spoly(c, pts, 10, BLK);
  };
  if (shape === 'cross') { side(1, 0); side(-1, 0); }
  if (shape === 'R') side(1, 0);
  if (shape === 'L') side(-1, 0);
  if (shape === 'RU') side(1, 1);
  if (shape === 'LU') side(-1, 1);
  if (shape === 'RD') side(1, -1);
  if (shape === 'LD') side(-1, -1);
};
def('2.3.1', junction('cross'));
[['2.3.2', 'R'], ['2.3.3', 'L'], ['2.3.4', 'RU'], ['2.3.5', 'LU'], ['2.3.6', 'RD'], ['2.3.7', 'LD']].forEach(([id, s]) => def(id, junction(s), { name: '2.3.2' }));
def('2.4', (c) => warnFrame(c, true));
def('2.5', (c) => {
  const oct = (r) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [C + r * Math.cos(a), C + r * Math.sin(a)]; });
  fpoly(c, oct(124), WH); fpoly(c, oct(116), RED);
  txt(c, 'STOP', C, C, 74, WH);
});
def('2.6', (c) => {
  prohibFrame(c);
  at(c, C, C, 1, () => { arrow(c, [[-26, 60], [-26, -60]], 18, BLK, 34); arrow(c, [[26, -60], [26, 60]], 18, RED, 34); });
});
def('2.7', (c) => {
  squareFrame(c);
  at(c, C, C, 1, () => { arrow(c, [[-26, 70], [-26, -70]], 18, WH, 36); arrow(c, [[26, -70], [26, 70]], 18, RED, 36); });
});

// ======================= 3. Gadagan ediji belgiler =======================
def('3.1', (c) => { dot(c, C, C, 124, RED); rrect(c, C - 88, C - 20, 176, 40, 3, WH); });
def('3.2', (c) => prohibFrame(c));
def('3.3', (c) => { prohibFrame(c); pic(c, 'carSide', C - 16, C + 18, 0.75, BLK); pic(c, 'motorcycle', C + 24, C - 30, 0.55, BLK); });
def('3.4', (c, p) => { prohibFrame(c); pic(c, 'truck', C, C + 4, 1.25, BLK); if (p?.value) txt(c, `${p.value}t`, C - 14, C - 12, 34, WH); });
def('3.5', prohib('motorcycle', 1.3));
def('3.6', prohib('tractor', 1.25));
def('3.7', (c) => { prohibFrame(c); pic(c, 'carSide', C + 26, C + 6, 0.7, BLK); c.fillStyle = BLK; c.fillRect(C - 76, C - 14, 52, 26); c.fillRect(C - 26, C + 4, 18, 5); dot(c, C - 52, C + 18, 9, BLK); });
def('3.8', prohib('horse', 1.25));
def('3.9', prohib('bicycle', 1.35));
def('3.10', prohib('person', 1.3));
def('3.11', (c, p) => { prohibFrame(c); txt(c, `${p?.value ?? 10}t`, C, C, 92, BLK); });
def('3.12', (c, p) => {
  prohibFrame(c); txt(c, `${p?.value ?? 6}t`, C, C - 30, 70, BLK);
  c.fillStyle = BLK; c.fillRect(C - 60, C + 22, 120, 10); dot(c, C - 34, C + 50, 16, BLK); dot(c, C + 34, C + 50, 16, BLK);
});
def('3.13', (c, p) => {
  prohibFrame(c); txt(c, `${p?.value ?? 3.5}`, C, C, 72, BLK);
  fpoly(c, [[C - 24, 38], [C + 24, 38], [C, 64]], BLK); fpoly(c, [[C - 24, 218], [C + 24, 218], [C, 192]], BLK);
});
def('3.14', (c, p) => {
  prohibFrame(c); txt(c, `${p?.value ?? 2.5}`, C, C, 72, BLK);
  fpoly(c, [[38, C - 24], [38, C + 24], [64, C]], BLK); fpoly(c, [[218, C - 24], [218, C + 24], [192, C]], BLK);
});
def('3.15', (c, p) => {
  prohibFrame(c); pic(c, 'truck', C, C - 20, 0.85, BLK);
  arrow(c, [[C, C + 44], [C + 70, C + 44]], 6, BLK, 16); arrow(c, [[C, C + 44], [C - 70, C + 44]], 6, BLK, 16);
  txt(c, `${p?.value ?? 10}m`, C, C + 76, 30, BLK);
});
def('3.16', (c, p) => {
  prohibFrame(c); pic(c, 'truck', C, C - 30, 0.8, BLK);
  arrow(c, [[C, C + 28], [C + 64, C + 28]], 6, BLK, 16); arrow(c, [[C, C + 28], [C - 64, C + 28]], 6, BLK, 16);
  txt(c, `${p?.value ?? 70}m`, C, C + 64, 36, BLK);
});
const barSign = (word) => (c) => { prohibFrame(c); c.fillStyle = RED; c.fillRect(C - 104, C - 12, 208, 24); txt(c, word, C, C - 50, 34, BLK, { maxW: 170 }); };
def('3.17.1', barSign('GÜMRÜK'));
def('3.17.2', barSign('HOWP'));
def('3.17.3', barSign('BARLAG'));
const noTurn = (dirs) => (c) => { prohibFrame(c); arrowsFor(c, dirs, BLK, 0.82); slash(c); };
def('3.18.1', noTurn('R'));
def('3.18.2', noTurn('L'));
def('3.19', noTurn('U'));
def('3.20', (c) => { prohibFrame(c); pic(c, 'carRear', C - 34, C + 2, 0.95, RED); pic(c, 'carRear', C + 34, C + 2, 0.95, BLK); });
def('3.21', (c) => { dot(c, C, C, 124, GREY); dot(c, C, C, 118, WH); pic(c, 'carRear', C - 34, C + 2, 0.95, GREY); pic(c, 'carRear', C + 34, C + 2, 0.95, GREY); endStripes(c, 118); });
def('3.22', (c) => { prohibFrame(c); pic(c, 'truck', C - 34, C + 4, 0.6, RED); pic(c, 'carRear', C + 38, C + 2, 0.9, BLK); });
def('3.23', (c) => { dot(c, C, C, 124, GREY); dot(c, C, C, 118, WH); pic(c, 'truck', C - 34, C + 4, 0.6, GREY); pic(c, 'carRear', C + 38, C + 2, 0.9, GREY); endStripes(c, 118); });
def('3.24', (c, p) => { prohibFrame(c); speedText(c, p?.value ?? 40); });
def('3.25', (c, p) => { dot(c, C, C, 124, GREY); dot(c, C, C, 118, WH); speedText(c, p?.value ?? 40, GREY); endStripes(c, 118); });
def('3.26', (c) => { prohibFrame(c); pic(c, 'horn', C, C, 1.2, BLK); slash(c); });
def('3.27', (c) => { dot(c, C, C, 124, RED); dot(c, C, C, 100, BLUE); spoly(c, [[58, 58], [198, 198]], 20, RED); spoly(c, [[198, 58], [58, 198]], 20, RED); });
def('3.28', (c) => { dot(c, C, C, 124, RED); dot(c, C, C, 100, BLUE); spoly(c, [[58, 58], [198, 198]], 20, RED); });
def('3.29', (c) => { getSign('3.28').draw(c); c.fillStyle = WH; c.fillRect(C - 30, 76, 14, 56); });
def('3.30', (c) => { getSign('3.28').draw(c); c.fillStyle = WH; c.fillRect(C - 44, 76, 12, 56); c.fillRect(C - 22, 76, 12, 56); });
def('3.31', (c) => { dot(c, C, C, 124, GREY); dot(c, C, C, 118, WH); endStripes(c, 118); });
def('3.32', (c) => { prohibFrame(c); pic(c, 'truck', C, C, 1.2, BLK); rrect(c, C - 30, C - 22, 40, 26, 2, ORANGE); });
def('3.33', (c) => {
  prohibFrame(c); pic(c, 'truck', C, C + 20, 1.0, BLK);
  fpoly(c, [[C - 10, C - 60], [C + 6, C - 36], [C + 18, C - 56], [C + 22, C - 26], [C - 2, C - 14], [C - 24, C - 28]], ORANGE);
});

// ======================= 4. Buýrujy belgiler =======================
const mandArrows = (dirs) => (c) => { mandFrame(c); arrowsFor(c, dirs, WH, 0.95); };
def('4.1.1', mandArrows('S'));
def('4.1.2', mandArrows('R'));
def('4.1.3', mandArrows('L'));
def('4.1.4', mandArrows('SR'));
def('4.1.5', mandArrows('SL'));
def('4.1.6', mandArrows('LR'));
const detour = (dirs) => (c) => {
  mandFrame(c);
  if (dirs.includes('R')) arrow(c, [[C - 50, C - 50], [C + 46, C + 46]], 18, WH, 36);
  if (dirs.includes('L')) arrow(c, [[C + 50, C - 50], [C - 46, C + 46]], 18, WH, 36);
};
def('4.2.1', detour('R'));
def('4.2.2', detour('L'));
def('4.2.3', detour('LR'));
def('4.3', (c) => {
  mandFrame(c);
  for (let k = 0; k < 3; k++) {
    c.save(); c.translate(C, C); c.rotate((k * Math.PI * 2) / 3);
    c.beginPath(); c.arc(0, 0, 62, -0.25, 1.35); c.lineWidth = 20; c.strokeStyle = WH; c.stroke();
    const a = 1.35;
    const x = Math.cos(a) * 62, y = Math.sin(a) * 62;
    const tx = -Math.sin(a), ty = Math.cos(a);
    fpoly(c, [[x + tx * 26, y + ty * 26], [x - ty * 26, y + tx * 26], [x + ty * 26, y - tx * 26]], WH);
    c.restore();
  }
});
def('4.4', mand('carSide', 1.3));
def('4.5.1', mand('bicycle', 1.4));
def('4.5.2', (c) => { mandFrame(c); pic(c, 'bicycle', C, C, 1.4, WH); slash(c); });
def('4.6.1', mand('person', 1.4));
def('4.6.2', (c) => { mandFrame(c); pic(c, 'person', C, C, 1.4, WH); slash(c); });
def('4.7', (c, p) => { mandFrame(c); speedText(c, p?.value ?? 50, WH); });
def('4.8', (c, p) => { mandFrame(c); speedText(c, p?.value ?? 50, WH); slash(c); });
const dangerDir = (dirs) => (c) => { mandFrame(c); arrowsFor(c, dirs, WH, 0.8, C + 10, C + 6); rrect(c, 50, 40, 46, 30, 3, ORANGE); };
def('4.9.1', dangerDir('L'), { name: '4.9' });
def('4.9.2', dangerDir('S'), { name: '4.9' });
def('4.9.3', dangerDir('R'), { name: '4.9' });

// ======================= 5. Maglumat-görkeziji belgiler =======================
const infoPic = (name, s = 1.3, end = false) => (c) => { squareFrame(c); pic(c, name, C, C, s, WH); if (end) slash(c); };
def('5.1', infoPic('motorway', 1.5));
def('5.2', infoPic('motorway', 1.5, true));
def('5.3', infoPic('carSide', 1.5));
def('5.4', infoPic('carSide', 1.5, true));
def('5.5', (c) => { squareFrame(c); at(c, C, C, 1, () => arrow(c, [[0, 92], [0, -92]], 34, WH, 64)); });
def('5.6', (c) => { getSign('5.5').draw(c); slash(c); });
const exitOneWay = (right) => (c) => {
  squareFrame(c, BLUE, 256, 128);
  at(c, C, 64, 1, () => arrow(c, right ? [[-96, 0], [96, 0]] : [[96, 0], [-96, 0]], 26, WH, 50));
};
def('5.7.1', exitOneWay(true), { w: 256, h: 128, name: '5.7' });
def('5.7.2', exitOneWay(false), { w: 256, h: 128, name: '5.7' });
const laneSign = (lanes) => (c) => {
  squareFrame(c);
  const n = lanes.length, w = 216 / n;
  lanes.forEach((d, i) => {
    const x = 20 + w * (i + 0.5);
    if (i > 0) { c.fillStyle = WH; for (let y = 30; y < 230; y += 34) c.fillRect(20 + w * i - 2, y, 4, 18); }
    arrowsFor(c, d, WH, 0.55 * Math.min(1, 3 / n) + 0.05, x, C + 10);
  });
};
def('5.8.1', laneSign(['L', 'S', 'SR']));
def('5.8.2', laneSign(['SL', 'SR']));
const laneBegin = (begin, right) => (c) => {
  squareFrame(c);
  arrow(c, [[96, 220], [96, 40]], 18, WH, 34);
  const x = right ? 170 : 40;
  if (begin) {
    c.fillStyle = WH; c.fillRect(132, 40, 4, 180);
    arrow(c, [[x - (right ? 40 : -40), 220], [x - (right ? 40 : -40), 160], [x, 110], [x, 40]], 18, WH, 34);
  } else {
    arrow(c, [[x, 220], [x, 150], [x - (right ? 50 : -50), 90], [x - (right ? 50 : -50), 40]], 18, WH, 34);
  }
};
def('5.8.3', laneBegin(true, true));
def('5.8.4', laneBegin(true, false));
def('5.8.5', laneBegin(false, true));
def('5.8.6', laneBegin(false, false));
def('5.8.7', (c) => {
  squareFrame(c);
  arrow(c, [[70, 220], [70, 40]], 16, WH, 30); arrow(c, [[128, 220], [128, 40]], 16, WH, 30);
  arrow(c, [[190, 40], [190, 220]], 16, RED, 30); c.fillStyle = WH; c.fillRect(158, 30, 4, 200);
});
def('5.8.8', (c) => {
  squareFrame(c);
  arrow(c, [[70, 220], [70, 40]], 16, WH, 30);
  arrow(c, [[150, 40], [150, 220]], 16, RED, 30); arrow(c, [[200, 40], [200, 220]], 16, RED, 30);
  c.fillStyle = WH; c.fillRect(108, 30, 4, 200);
});
def('5.8.9', (c) => {
  squareFrame(c);
  [['90', 70], ['70', 128], ['50', 186]].forEach(([v, x]) => { dot(c, x, 90, 26, WH); dot(c, x, 90, 21, RED); dot(c, x, 90, 17, WH); txt(c, v, x, 90, 20, BLK); arrow(c, [[x, 220], [x, 130]], 10, WH, 20); });
});
def('5.9', (c) => { squareFrame(c); pic(c, 'bus', C, C - 10, 1.4, WH); c.fillStyle = WH; c.fillRect(30, 200, 196, 8); });
def('5.10.1', (c) => { squareFrame(c); arrow(c, [[80, 220], [80, 40]], 18, WH, 34); c.fillStyle = WH; c.fillRect(124, 30, 4, 200); pic(c, 'bus', 182, 140, 0.6, WH); });
def('5.10.2', (c) => { squareFrame(c, BLUE, 256, 128); arrow(c, [[30, 64], [180, 64]], 14, WH, 28); pic(c, 'bus', 214, 64, 0.38, WH); }, { w: 256, h: 128, name: '5.10.2' });
def('5.10.3', (c) => { squareFrame(c, BLUE, 256, 128); arrow(c, [[226, 64], [76, 64]], 14, WH, 28); pic(c, 'bus', 42, 64, 0.38, WH); }, { w: 256, h: 128, name: '5.10.2' });
def('5.10.4', (c) => { getSign('5.10.1').draw(c); slash(c); });
def('5.11.1', (c) => { squareFrame(c); arrowsFor(c, 'U', WH, 1.0); });
def('5.11.2', (c) => { squareFrame(c); arrowsFor(c, 'U', WH, 0.8, C, C - 18); c.fillStyle = WH; c.fillRect(40, 214, 176, 8); });
def('5.12', (c) => { squareFrame(c); rrect(c, 40, 40, 176, 176, 10, WH); pic(c, 'bus', C, C, 1.4, BLK); });
def('5.13', (c) => { squareFrame(c); rrect(c, 40, 40, 176, 176, 10, WH); pic(c, 'tram', C, C, 1.35, BLK); });
def('5.14', (c) => { squareFrame(c); txt(c, 'TAKSI', C, 90, 52, WH); pic(c, 'carSide', C, 170, 1.1, WH); });
def('5.15', (c) => { squareFrame(c); txt(c, 'P', C, C, 190, WH); });
const crossInfo = (mirror) => (c) => {
  squareFrame(c);
  fpoly(c, [[C, 30], [234, 220], [22, 220]], WH);
  c.save();
  if (mirror) { c.translate(256, 0); c.scale(-1, 1); }
  c.fillStyle = BLK; for (let k = 0; k < 4; k++) c.fillRect(64 + k * 34, 198, 20, 12);
  pic(c, 'person', C, 140, 0.9, BLK);
  c.restore();
};
def('5.16.1', crossInfo(false), { name: '5.16' });
def('5.16.2', crossInfo(true), { name: '5.16' });
const stairs = (up, mirror) => (c) => {
  squareFrame(c);
  c.save(); if (mirror) { c.translate(256, 0); c.scale(-1, 1); }
  const pts = [[30, up ? 220 : 60]];
  for (let k = 0; k < 5; k++) {
    const y = up ? 220 - k * 32 : 60 + k * 32;
    pts.push([30 + k * 36, y], [30 + (k + 1) * 36, y]);
  }
  pts.push([210, 230], [30, 230]);
  fpoly(c, pts, WH);
  pic(c, 'person', up ? 110 : 150, up ? 100 : 100, 0.8, WH);
  c.restore();
};
def('5.17.1', stairs(false, false), { name: '5.17.1' });
def('5.17.2', stairs(false, true), { name: '5.17.1' });
def('5.17.3', stairs(true, false), { name: '5.17.3' });
def('5.17.4', stairs(true, true), { name: '5.17.3' });
def('5.18', (c, p) => { squareFrame(c); txt(c, String(p?.value ?? 60), C, C, 120, WH); });
const deadEnd = (v) => (c) => {
  squareFrame(c);
  c.fillStyle = WH;
  if (v === 1) { c.fillRect(C - 20, 90, 40, 140); c.fillStyle = RED; c.fillRect(C - 56, 60, 112, 34); }
  else {
    c.fillRect(C - 20, 140, 40, 90);
    c.fillRect(v === 2 ? C - 20 : 40, 110, v === 2 ? 196 - (C - 20) : C + 20 - 40, 40);
    c.fillStyle = RED; c.fillRect(v === 2 ? 200 : 26, 86, 30, 88);
  }
};
def('5.19.1', deadEnd(1), { name: '5.19' });
def('5.19.2', deadEnd(2), { name: '5.19' });
def('5.19.3', deadEnd(3), { name: '5.19' });
/** Ugur görkeziji tagta: board = [['up'|'left'|'right', 'Ýer ady'], ...] */
const directionBoard = (defaults) => (c, p) => {
  const rows = p?.board ?? defaults;
  rrect(c, 2, 2, 252, 188, 12, WH); rrect(c, 8, 8, 240, 176, 9, BLUE);
  const h = 176 / rows.length;
  rows.forEach(([dir, name], i) => {
    const y = 8 + h * (i + 0.5);
    const ax = 44;
    if (dir === 'up') arrow(c, [[ax, y + 18], [ax, y - 22]], 9, WH, 18);
    if (dir === 'left') arrow(c, [[ax + 20, y], [ax - 24, y]], 9, WH, 18);
    if (dir === 'right') arrow(c, [[ax - 20, y], [ax + 24, y]], 9, WH, 18);
    txt(c, name, 84, y, Math.min(34, h * 0.5), WH, { align: 'left', maxW: 160 });
  });
};
def('5.20.1', directionBoard([['up', 'Merkez'], ['left', 'Mary'], ['right', 'Türkmenbaşy']]), { w: 256, h: 192 });
def('5.20.2', directionBoard([['left', 'Bazar'], ['right', 'Howa menzili']]), { w: 256, h: 192 });
def('5.20.3', (c) => {
  rrect(c, 2, 2, 252, 188, 12, WH); rrect(c, 8, 8, 240, 176, 9, BLUE);
  arrow(c, [[128, 176], [128, 110], [200, 110], [200, 70], [60, 70], [60, 24]], 12, WH, 22);
  c.fillStyle = WH; c.fillRect(124, 30, 8, 30); fpoly(c, [[110, 50], [146, 50], [128, 34]], RED);
}, { w: 256, h: 192 });
def('5.21.1', (c, p) => {
  fpoly(c, [[4, 10], [210, 10], [252, 64], [210, 118], [4, 118]], WH);
  fpoly(c, [[10, 16], [206, 16], [244, 64], [206, 112], [10, 112]], BLUE);
  txt(c, p?.text ?? 'Mary 360', 110, 64, 40, WH, { maxW: 180 });
}, { w: 256, h: 128 });
const cityName = (bg, fg, end) => (c, p) => {
  rrect(c, 2, 2, 252, 124, 8, fg === BLK ? BLK : WH); rrect(c, 8, 8, 240, 112, 5, bg);
  txt(c, p?.text ?? 'AŞGABAT', C, 64, 44, fg, { maxW: 220 });
  if (end) spoly(c, [[24, 110], [232, 18]], 10, RED);
};
def('5.22', cityName(WH, BLK, false), { w: 256, h: 128 });
def('5.23', cityName(WH, BLK, true), { w: 256, h: 128 });
def('5.24', cityName(BLUE, WH, false), { w: 256, h: 128 });
def('5.25', cityName(BLUE, WH, true), { w: 256, h: 128 });
def('5.27', (c) => {
  rrect(c, 2, 2, 252, 188, 12, WH); rrect(c, 8, 8, 240, 176, 9, BLUE);
  [['Arkadag', '28'], ['Mary', '360'], ['Türkmenabat', '590']].forEach(([n, d], i) => {
    txt(c, n, 24, 44 + i * 56, 32, WH, { align: 'left', maxW: 150 }); txt(c, d, 232, 44 + i * 56, 32, WH, { align: 'right' });
  });
}, { w: 256, h: 192 });
def('5.28', (c, p) => { rrect(c, 2, 2, 124, 156, 8, BLK); rrect(c, 7, 7, 114, 146, 5, WH); txt(c, p?.text ?? '12', 64, 80, 70, BLK); }, { w: 128, h: 160 });
def('5.29.1', (c, p) => { rrect(c, 2, 2, 252, 124, 10, WH); rrect(c, 8, 8, 240, 112, 7, RED); txt(c, p?.text ?? 'M37', C, 64, 72, WH); }, { w: 256, h: 128 });
const truckDir = (dir) => (c) => {
  squareFrame(c, BLUE, 256, 128);
  pic(c, 'truck', 70, 64, 0.8, WH);
  if (dir === 'S') arrow(c, [[180, 108], [180, 20]], 14, WH, 26);
  if (dir === 'L') arrow(c, [[220, 100], [220, 64], [140, 64]], 14, WH, 26);
  if (dir === 'R') arrow(c, [[150, 100], [150, 64], [236, 64]], 14, WH, 26);
};
def('5.30.1', truckDir('L'), { w: 256, h: 128, name: '5.30' });
def('5.30.2', truckDir('S'), { w: 256, h: 128, name: '5.30' });
def('5.30.3', truckDir('R'), { w: 256, h: 128, name: '5.30' });
def('5.31', (c) => {
  rrect(c, 2, 2, 252, 188, 12, BLK); rrect(c, 8, 8, 240, 176, 9, YEL);
  c.fillStyle = BLK; c.fillRect(120, 24, 16, 150);
  c.fillStyle = RED; c.fillRect(104, 70, 48, 14);
  arrow(c, [[128, 176], [128, 120], [70, 120], [70, 40], [118, 40]], 9, BLK, 18);
}, { w: 256, h: 192 });
const detourDir = (dir) => (c) => {
  rrect(c, 2, 2, 252, 124, 10, BLK); rrect(c, 8, 8, 240, 112, 7, YEL);
  txt(c, 'AÝLAW', dir === 'L' ? 160 : 96, 64, 40, BLK);
  if (dir === 'R') arrow(c, [[176, 64], [236, 64]], 14, BLK, 26);
  if (dir === 'L') arrow(c, [[80, 64], [20, 64]], 14, BLK, 26);
  if (dir === 'S') arrow(c, [[216, 108], [216, 20]], 14, BLK, 26);
};
def('5.32.1', detourDir('R'), { w: 256, h: 128, name: '5.32' });
def('5.32.2', detourDir('L'), { w: 256, h: 128, name: '5.32' });
def('5.32.3', detourDir('S'), { w: 256, h: 128, name: '5.32' });
def('5.33', (c) => { squareFrame(c, WH); rrectS(c, 9, 9, 238, 238, 15, 4, BLK); c.fillStyle = BLK; c.fillRect(30, 150, 196, 18); txt(c, 'STOP', C, 100, 64, BLK); });
const laneChange = (right) => (c) => {
  squareFrame(c);
  c.fillStyle = WH; c.fillRect(124, 30, 8, 200);
  const x0 = right ? 80 : 176, x1 = right ? 176 : 80;
  arrow(c, [[x0, 230], [x0, 150], [x1, 100], [x1, 30]], 16, WH, 30);
  c.fillStyle = RED; c.fillRect(118, 100, 20, 40);
};
def('5.34.1', laneChange(true), { name: '5.34' });
def('5.34.2', laneChange(false), { name: '5.34' });
const living = (end) => (c) => {
  rrect(c, 2, 2, 252, 188, 12, WH); rrect(c, 8, 8, 240, 176, 9, BLUE);
  rrect(c, 22, 22, 212, 148, 6, WH);
  pic(c, 'house', 72, 84, 1.0, BLK);
  pic(c, 'child', 140, 110, 0.9, BLK); pic(c, 'person', 184, 104, 0.85, BLK);
  dot(c, 160, 150, 7, BLK);
  pic(c, 'carSide', 76, 146, 0.55, BLK);
  if (end) spoly(c, [[24, 176], [232, 16]], 10, RED);
};
def('5.35', living(false), { w: 256, h: 192 });
def('5.36', living(true), { w: 256, h: 192 });
const reversible = (end, enter) => (c) => {
  squareFrame(c);
  if (enter) { arrow(c, [[60, 128], [196, 128]], 16, WH, 30); arrow(c, [[200, 220], [200, 40]], 14, WH, 28); }
  else { arrow(c, [[90, 220], [90, 40]], 16, WH, 30); arrow(c, [[166, 40], [166, 220]], 16, WH, 30); }
  if (end) slash(c);
};
def('5.37', reversible(false, false));
def('5.38', reversible(true, false));
def('5.39', reversible(false, true));
def('5.40', (c) => { squareFrame(c); fpoly(c, [[C, 30], [234, 220], [22, 220]], WH); pic(c, 'bump', C, 168, 0.95, BLK); });

// ======================= 6. Hyzmat belgileri =======================
const service = (fn) => (c) => {
  rrect(c, 2, 2, 196, 252, 12, WH); rrect(c, 8, 8, 184, 240, 9, BLUE);
  rrect(c, 22, 22, 156, 156, 6, WH);
  fn(c, 100, 100);
};
const svcPic = (name, s = 1.2, col = BLK) => service((c, x, y) => pic(c, name, x, y, s, col));
const SVC = { w: 200, h: 256 };
def('6.1', svcPic('cross', 1.2, RED), SVC);
def('6.2', service((c, x, y) => { pic(c, 'bed', x, y + 14, 1.15, BLK); pic(c, 'cross', x + 34, y - 40, 0.45, RED); }), SVC);
def('6.3', svcPic('fuel', 1.25), SVC);
def('6.4', svcPic('wrench', 1.25), SVC);
def('6.5', service((c, x, y) => { pic(c, 'carSide', x, y + 20, 1.1, BLK); for (const [dx, dy] of [[-30, -40], [0, -52], [30, -40]]) fpoly(c, [[x + dx, y + dy - 12], [x + dx + 7, y + dy + 4], [x + dx - 7, y + dy + 4]], BLK); }), SVC);
def('6.6', svcPic('phone', 1.3), SVC);
def('6.7', svcPic('food', 1.2), SVC);
def('6.8', svcPic('tap', 1.25), SVC);
def('6.9', svcPic('bed', 1.25), SVC);
def('6.10', svcPic('tent', 1.2), SVC);
def('6.11', svcPic('rest', 1.25), SVC);
def('6.12', service((c, x, y) => { txt(c, 'ÝP', x, y - 10, 90, BLK); txt(c, 'polisiýa', x, y + 52, 26, BLK); }), SVC);
def('6.13', service((c, x, y) => { pic(c, 'truck', x, y - 10, 1.1, BLK); txt(c, 'BARLAG', x, y + 50, 28, BLK); }), SVC);
def('6.14', service((c, x, y) => { txt(c, 'POLISIÝA', x, y, 30, BLK, { maxW: 140 }); }), SVC);
def('6.15', svcPic('swimmer', 1.2), SVC);
def('6.16', service((c, x, y) => { txt(c, 'WC', x, y, 80, BLK); }), SVC);
def('6.17', svcPic('extinguisher', 1.3), SVC);

// ======================= 7. Goşmaça maglumat tagtajyklary =======================
const PL = { w: 256, h: 112 };
const plate = (fn) => (c, p) => { plateFrame(c, 256, 112); fn(c, p || {}); };
const plateText = (def0) => plate((c, p) => txt(c, p.text ?? def0, C, 56, 56, BLK, { maxW: 220 }));
def('7.1.1', plateText('150 m'), PL);
def('7.1.2', plate((c, p) => { txt(c, p.text ?? '250 m', 150, 56, 50, BLK); getSign('2.5') && at(c, 52, 56, 0.28, () => { c.translate(-128, -128); getSign('2.5').draw(c); }); }), PL);
def('7.1.3', plate((c, p) => { txt(c, p.text ?? '50 m', 100, 56, 50, BLK); arrow(c, [[170, 56], [236, 56]], 10, BLK, 22); }), PL);
def('7.1.4', plate((c, p) => { txt(c, p.text ?? '50 m', 156, 56, 50, BLK); arrow(c, [[86, 56], [20, 56]], 10, BLK, 22); }), PL);
const zonePlate = (kind) => plate((c, p) => {
  const t = p.text ?? '150 m';
  if (kind === 1) { arrow(c, [[40, 56], [40, 16]], 7, BLK, 16); arrow(c, [[40, 56], [40, 98]], 7, BLK, 16); txt(c, t, 150, 56, 48, BLK); }
  if (kind === 2) { arrow(c, [[40, 96], [40, 18]], 7, BLK, 16); txt(c, t, 150, 56, 48, BLK); }
  if (kind === 3) { arrow(c, [[40, 18], [40, 96]], 7, BLK, 16); txt(c, t, 150, 56, 48, BLK); }
  if (kind === 4) { arrow(c, [[40, 96], [40, 18]], 7, BLK, 16); arrow(c, [[70, 18], [70, 96]], 7, BLK, 16); txt(c, t, 160, 56, 44, BLK); }
  if (kind === 5) { arrow(c, [[C, 56], [30, 56]], 8, BLK, 18); spoly(c, [[226, 30], [226, 82]], 6, BLK); txt(c, t, 160, 28, 24, BLK); }
  if (kind === 6) { arrow(c, [[C, 56], [226, 56]], 8, BLK, 18); spoly(c, [[30, 30], [30, 82]], 6, BLK); txt(c, t, 96, 28, 24, BLK); }
});
[1, 2, 3, 4, 5, 6].forEach((k) => def(`7.2.${k}`, zonePlate(k), { ...PL, name: '7.2' }));
const actionDir = (k) => plate((c) => {
  if (k === 1) { arrow(c, [[60, 96], [60, 40], [200, 40]], 9, BLK, 20); }
  if (k === 2) { arrow(c, [[196, 96], [196, 40], [56, 40]], 9, BLK, 20); }
  if (k === 3) { arrow(c, [[C, 96], [C, 40], [228, 40]], 9, BLK, 20); arrow(c, [[C, 44], [28, 40]], 9, BLK, 20); }
});
[1, 2, 3].forEach((k) => def(`7.3.${k}`, actionDir(k), { ...PL, name: '7.3' }));
const vehPlate = (name, s = 0.85, extra) => plate((c) => { pic(c, name, C, 54, s, BLK); extra?.(c); });
def('7.4.1', vehPlate('truck', 0.9), PL);
def('7.4.2', plate((c) => { c.fillStyle = BLK; c.fillRect(70, 34, 90, 36); spoly(c, [[160, 60], [196, 60]], 6, BLK); dot(c, 115, 78, 12, BLK); }), PL);
def('7.4.3', vehPlate('carSide', 0.95), PL);
def('7.4.4', vehPlate('bus', 0.9), PL);
def('7.4.5', vehPlate('tractor', 0.85), PL);
def('7.4.6', vehPlate('motorcycle', 0.9), PL);
def('7.4.7', vehPlate('bicycle', 0.9), PL);
def('7.4.8', plate((c) => { pic(c, 'truck', 110, 54, 0.85, BLK); rrect(c, 160, 36, 46, 30, 3, ORANGE); spoly(c, [[40, 96], [216, 16]], 6, RED); }), PL);
def('7.5.1', plate((c) => { txt(c, 'Dynç we baýramçylyk günleri', C, 56, 28, BLK, { maxW: 226 }); }), { ...PL, name: '7.5.1' });
def('7.5.2', plate((c) => { txt(c, 'Iş günleri', C, 56, 44, BLK); }), PL);
def('7.5.3', plate((c) => { txt(c, 'Db, Çb, An', C, 56, 46, BLK); }), PL);
def('7.5.4', plate((c, p) => { txt(c, p.text ?? '8.00–18.00', C, 56, 46, BLK); }), { ...PL, name: '7.5.4' });
def('7.5.5', plate((c) => { txt(c, 'Iş günleri 8.30–17.30', C, 56, 34, BLK, { maxW: 226 }); }), { ...PL, name: '7.5.4' });
def('7.5.6', plate((c) => { txt(c, '8.00–17.00', C, 36, 32, BLK); txt(c, 'Şb 9.00–14.00', C, 78, 30, BLK); }), { ...PL, name: '7.5.4' });
def('7.5.7', plate((c) => { txt(c, 'Db–An', C, 36, 32, BLK); txt(c, '9.00–18.00', C, 78, 32, BLK); }), { ...PL, name: '7.5.4' });
// Ulagy duralgada goýmagyň usullary: ýoluň gyrasy (aşakda) we ýanýodasy
const parkPlate = (k) => plate((c) => {
  const curbY = 66;
  c.fillStyle = BLK; c.fillRect(20, curbY, 216, 5);
  const car = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); rrect(c, -24, -10, 48, 20, 4, BLK); c.fillStyle = WH; c.fillRect(-12, -7, 6, 14); c.fillRect(8, -7, 6, 14); c.restore(); };
  const configs = {
    1: [[C, 84, 0]], 2: [[C, 46, 0]], 3: [[C, 66, 0]],
    4: [[100, 86, -0.6], [156, 86, -0.6]], 5: [[96, 86, Math.PI / 2], [156, 86, Math.PI / 2]],
    6: [[100, 68, -0.6], [156, 68, -0.6]], 7: [[96, 64, Math.PI / 2], [156, 64, Math.PI / 2]],
    8: [[100, 40, -0.6], [156, 40, -0.6]], 9: [[96, 36, Math.PI / 2], [156, 36, Math.PI / 2]],
  };
  for (const [x, y, a] of configs[k]) car(x, y, a);
});
for (let k = 1; k <= 9; k++) def(`7.6.${k}`, parkPlate(k), { ...PL, name: '7.6' });
def('7.7', plate((c) => { pic(c, 'carSide', 90, 56, 0.8, BLK); txt(c, 'STOP', 190, 56, 30, BLK); }), PL);
def('7.8', plate((c) => { txt(c, 'Tölegli', C, 56, 50, BLK); }), PL);
def('7.9', plate((c, p) => { ringS(c, 60, 56, 26, 6, BLK); spoly(c, [[60, 56], [60, 38]], 5, BLK); spoly(c, [[60, 56], [74, 62]], 5, BLK); txt(c, p.text ?? '2 sag', 164, 56, 46, BLK); }), PL);
def('7.10', plate((c) => { pic(c, 'carSide', C, 44, 0.8, BLK); c.fillStyle = BLK; c.fillRect(70, 74, 116, 8); c.fillRect(84, 82, 10, 18); c.fillRect(162, 82, 10, 18); }), PL);
def('7.11', plate((c, p) => { pic(c, 'truck', 90, 56, 0.75, BLK); txt(c, p.text ?? '7t', 196, 56, 48, BLK); }), PL);
def('7.12', plate((c) => { for (let k = 0; k < 6; k++) fpoly(c, [[24 + k * 36, 96], [44 + k * 36, 96], [64 + k * 36, 16], [44 + k * 36, 16]], k % 2 ? RED : BLK); }), PL);
def('7.13', plate((c) => { c.fillStyle = BLK; c.fillRect(C - 3, 14, 6, 84); c.fillRect(40, 53, 176, 6); spoly(c, [[C, 98], [C, 56], [216, 56]], 14, BLK); }), PL);
def('7.14', plate((c) => { c.fillStyle = BLK; for (const x of [70, 128, 186]) c.fillRect(x - 2, 14, 4, 84); arrow(c, [[99, 98], [99, 20]], 12, BLK, 24); }), PL);
def('7.15', plate((c) => { pic(c, 'person', 110, 56, 0.85, BLK); spoly(c, [[124, 54], [150, 96]], 4, BLK); dot(c, 190, 56, 18, YEL); dot(c, 190, 56, 6, BLK); }), PL);
def('7.16', plate((c) => { pic(c, 'carSide', 96, 60, 0.75, BLK); for (const [x, y] of [[166, 30], [190, 52], [214, 30], [178, 80], [214, 76]]) fpoly(c, [[x, y - 10], [x + 6, y + 4], [x - 6, y + 4]], BLK); }), PL);
def('7.17', plate((c) => pic(c, 'wheelchair', C, 56, 0.85, BLK)), PL);
def('7.18', plate((c) => { txt(c, 'Kadadan başga', 80, 56, 26, BLK, { maxW: 110 }); pic(c, 'wheelchair', 190, 56, 0.75, BLK); }), PL);
const obstacle = (k) => (c) => {
  rrect(c, 2, 2, 124, 252, 6, BLK);
  c.save(); c.beginPath(); c.rect(6, 6, 116, 244); c.clip();
  for (let i = -4; i < 10; i++) {
    const y = i * 40;
    const pts = k === 3 ? [[0, y], [64, y + 30], [128, y], [128, y + 20], [64, y + 50], [0, y + 20]]
      : k === 1 ? [[0, y], [128, y + 50], [128, y + 70], [0, y + 20]] : [[128, y], [0, y + 50], [0, y + 70], [128, y + 20]];
    fpoly(c, pts, i % 2 ? RED : WH);
  }
  c.restore();
};
[1, 2, 3].forEach((k) => def(`7.18.${k}`, obstacle(k), { w: 128, h: 256, name: '7.18.1' }));

/** Belgini Canvas-a çekmek. p — bahasy, teksti we ş.m. */
export function drawSign(ctx, id, p = {}) {
  const e = byId.get(id);
  if (!e) throw new Error(`Belgi tapylmady: ${id}`);
  ctx.save();
  e.draw(ctx, p);
  ctx.restore();
}
