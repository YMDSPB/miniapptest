// Картинка персонажа для /me: радар характеристик, нарисованный вручную и закодированный в PNG.
// Без зависимостей: растеризация многоугольников со сглаживанием через суперсэмплинг, PNG через zlib.
'use strict';
const zlib = require('zlib');

const W = 720, H = 720, SS = 2;             // итоговый размер и суперсэмплинг
const w = W * SS, h = H * SS;

function canvas() { return { r: new Float32Array(w * h), g: new Float32Array(w * h), b: new Float32Array(w * h) }; }

// заливка многоугольника (even-odd), цвет [r,g,b] 0..255, прозрачность a
function fill(cv, pts, col, a) {
  const P = pts.map(([x, y]) => [x * SS, y * SS]);
  let y0 = Infinity, y1 = -Infinity;
  for (const [, y] of P) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(h - 1, Math.ceil(y1));
  const xs = [];
  for (let y = y0; y <= y1; y++) {
    const cy = y + 0.5; xs.length = 0;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > cy) !== (yj > cy)) xs.push(xi + (cy - yi) / (yj - yi) * (xj - xi));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a0 = Math.max(0, Math.ceil(xs[k] - 0.5)), a1 = Math.min(w - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = a0; x <= a1; x++) {
        const o = y * w + x;
        cv.r[o] += (col[0] - cv.r[o]) * a; cv.g[o] += (col[1] - cv.g[o]) * a; cv.b[o] += (col[2] - cv.b[o]) * a;
      }
    }
  }
}
function line(cv, x1, y1, x2, y2, width, col, a) {
  const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l * width / 2, ny = dx / l * width / 2;
  fill(cv, [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]], col, a);
}
function circle(cv, cx, cy, r, col, a) {
  const pts = []; for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
  fill(cv, pts, col, a);
}
function stroke(cv, pts, width, col, a) {
  for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; line(cv, x1, y1, x2, y2, width, col, a); circle(cv, x1, y1, width / 2, col, a); }
}
function glow(cv, cx, cy, rad, col, amax) {
  const X0 = Math.max(0, Math.floor((cx - rad) * SS)), X1 = Math.min(w - 1, Math.ceil((cx + rad) * SS));
  const Y0 = Math.max(0, Math.floor((cy - rad) * SS)), Y1 = Math.min(h - 1, Math.ceil((cy + rad) * SS));
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const d = Math.hypot(x / SS - cx, y / SS - cy) / rad; if (d >= 1) continue;
    const a = amax * Math.pow(1 - d, 2.2), o = y * w + x;
    cv.r[o] += (col[0] - cv.r[o]) * a; cv.g[o] += (col[1] - cv.g[o]) * a; cv.b[o] += (col[2] - cv.b[o]) * a;
  }
}

// «LVL» из геометрии: L и V — простые фигуры, шрифт не нужен
function wordmark(cv, x, y, s, col) {
  const L = ox => { fill(cv, [[ox, y], [ox + 6 * s, y], [ox + 6 * s, y + 40 * s], [ox, y + 40 * s]], col, 1);
                    fill(cv, [[ox, y + 34 * s], [ox + 24 * s, y + 34 * s], [ox + 24 * s, y + 40 * s], [ox, y + 40 * s]], col, 1); };
  const V = ox => { fill(cv, [[ox, y], [ox + 7 * s, y], [ox + 17.5 * s, y + 33 * s], [ox + 14 * s, y + 40 * s]], col, 1);
                    fill(cv, [[ox + 35 * s, y], [ox + 28 * s, y], [ox + 17.5 * s, y + 33 * s], [ox + 21 * s, y + 40 * s]], col, 1);
                    fill(cv, [[ox + 14 * s, y + 40 * s], [ox + 17.5 * s, y + 33 * s], [ox + 21 * s, y + 40 * s]], col, 1); };
  L(x); V(x + 28 * s); L(x + 66 * s);
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encode(cv) {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) { const o = (y * SS + sy) * w + x * SS + sx; r += cv.r[o]; g += cv.g[o]; b += cv.b[o]; }
      const n = SS * SS, p = y * (W * 3 + 1) + 1 + x * 3;
      raw[p] = Math.round(r / n); raw[p + 1] = Math.round(g / n); raw[p + 2] = Math.round(b / n);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 7 })), chunk('IEND', Buffer.alloc(0))]);
}

// vals — 7 значений 0..1
function radarPng(vals) {
  const cv = canvas(), N = vals.length, C = [360, 392], R = 250;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)]; };
  const WHITE = [245, 245, 247], GRID = [72, 72, 76];
  glow(cv, C[0], C[1], 330, [50, 215, 75], 0.16);
  for (const f of [0.25, 0.5, 0.75, 1]) stroke(cv, [...Array(N)].map((_, i) => pt(i, R * f)), 1.6, GRID, 1);
  for (let i = 0; i < N; i++) { const [x, y] = pt(i, R); line(cv, C[0], C[1], x, y, 1.6, GRID, 1); }
  const poly = vals.map((v, i) => pt(i, R * Math.max(0.03, Math.min(1, v))));
  fill(cv, poly, WHITE, 0.12);
  stroke(cv, poly, 4, WHITE, 1);
  for (const [x, y] of poly) circle(cv, x, y, 7, WHITE, 1);
  wordmark(cv, 44, 40, 0.9, WHITE);
  return encode(cv);
}

module.exports = { radarPng };
