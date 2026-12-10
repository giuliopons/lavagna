// Geometria del tratto: curve tra i punti medi. Stesso codice dal vivo e in ridisegno.

import { hlBlend, inkColor } from './state.js';

/* Rettangoli ruotati: testi e immagini ruotano di r radianti attorno all'angolo in alto a sinistra (x, y) */
export function boxBB(x, y, w, h, r, pad) {
  if (!r) return [x - pad, y - pad, x + w + pad, y + h + pad];
  const c = Math.cos(r), s = Math.sin(r), b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [u, v] of [[-pad, -pad], [w + pad, -pad], [w + pad, h + pad], [-pad, h + pad]]) {
    const px = x + u * c - v * s, py = y + u * s + v * c;
    b[0] = Math.min(b[0], px); b[1] = Math.min(b[1], py);
    b[2] = Math.max(b[2], px); b[3] = Math.max(b[3], py);
  }
  return b;
}

// Un punto del foglio nelle coordinate del rettangolo non ruotato
export function toLocal(op, x, y) {
  const dx = x - op.x, dy = y - op.y;
  if (!op.r) return [dx, dy];
  const c = Math.cos(op.r), s = Math.sin(op.r);
  return [dx * c + dy * s, -dx * s + dy * c];
}

// Rettangolo di un tratto o di una forma dai suoi punti, con lo stesso margine usato quando nascono
export function ptsBB(op) {
  const a = op.p, b = [Infinity, Infinity, -Infinity, -Infinity];
  const shape = op.k === 'sh', fixed = shape ? (op.sc ? op.sw / 2 : 0) + 1 : 0;
  for (let i = 0; i < a.length; i += 3) {
    const r = shape ? fixed : a[i + 2] / 2 + 2;
    b[0] = Math.min(b[0], a[i] - r); b[1] = Math.min(b[1], a[i + 1] - r);
    b[2] = Math.max(b[2], a[i] + r); b[3] = Math.max(b[3], a[i + 1] + r);
  }
  return b;
}

/* Forme importate da PDF: contorni esatti, terne x, y, segno (1 inizio, 2 chiusura) */
const shapePaths = new WeakMap();

export function shapePath(op) {
  let path = shapePaths.get(op);
  if (path) return path;
  path = new Path2D();
  const a = op.p;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i + 2] === 1) path.moveTo(a[i], a[i + 1]);
    else path.lineTo(a[i], a[i + 1]);
    if (a[i + 2] === 2) path.closePath();
  }
  shapePaths.set(op, path);
  return path;
}

const CAPS = ['butt', 'round', 'square'], JOINS = ['miter', 'round', 'bevel'];

export function drawShape(ctx, op) {
  const path = shapePath(op);
  ctx.save();
  if (op.a != null) ctx.globalAlpha = op.a;
  if (op.mul) ctx.globalCompositeOperation = hlBlend();
  if (op.c) { ctx.fillStyle = inkColor(op.c); ctx.fill(path, op.fr || 'nonzero'); }
  if (op.sc) {
    ctx.strokeStyle = inkColor(op.sc);
    ctx.lineWidth = op.sw;
    ctx.lineCap = CAPS[op.lc || 0];
    ctx.lineJoin = JOINS[op.lj || 0];
    ctx.stroke(path);
  }
  ctx.restore();
}

export function styleCtx(ctx, op) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ctx.fillStyle = op.k === 'er' ? '#000' : inkColor(op.c);
}

export function drawDot(ctx, a) {
  ctx.beginPath();
  ctx.arc(a[0], a[1], a[2] / 2, 0, 6.2832);
  ctx.fill();
}

export function drawSeg(ctx, a, i) {
  const j = i * 3;
  const px = a[j - 3], py = a[j - 2], pw = a[j - 1], nx = a[j], ny = a[j + 1], nw = a[j + 2];
  const ex = (px + nx) / 2, ey = (py + ny) / 2, ew = (pw + nw) / 2;
  let sx = px, sy = py, sw = pw;
  if (i > 1) { sx = (a[j - 6] + px) / 2; sy = (a[j - 5] + py) / 2; sw = (a[j - 4] + pw) / 2; }
  if (Math.abs(ew - sw) < .04) {
    ctx.lineWidth = (sw + ew) / 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(px, py, ex, ey);
    ctx.stroke();
    return;
  }
  const len = Math.hypot(px - sx, py - sy) + Math.hypot(ex - px, ey - py);
  const steps = Math.max(2, Math.min(12, Math.ceil(len / 2.5)));
  let lx = sx, ly = sy;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps, m = 1 - t;
    const x = m * m * sx + 2 * m * t * px + t * t * ex;
    const y = m * m * sy + 2 * m * t * py + t * t * ey;
    ctx.lineWidth = sw + (ew - sw) * t;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(x, y);
    ctx.stroke();
    lx = x; ly = y;
  }
}

export function drawTail(ctx, a) {
  const n = a.length / 3 - 1;
  if (n < 1) return;
  const j = n * 3;
  const mx = (a[j - 3] + a[j]) / 2, my = (a[j - 2] + a[j + 1]) / 2;
  ctx.lineWidth = a[j + 2];
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(a[j], a[j + 1]);
  ctx.stroke();
}

/* Linee tratteggiate (k: 'da'): spessore costante, un solo percorso con le stesse curve tra i punti medi
   del tratto normale, così i trattini corrono continui lungo tutta la linea. Con le punte tonde
   il trattino a vista è lungo 2u + w e lo spazio 2u */
const dashPaths = new WeakMap();

export function dashPattern(w) {
  const u = Math.max(w, 2);
  return [2 * u, 2 * u + w];
}

function buildDashPath(a) {
  const path = new Path2D(), n = a.length / 3;
  path.moveTo(a[0], a[1]);
  for (let i = 1; i < n; i++) {
    const j = i * 3, ex = (a[j - 3] + a[j]) / 2, ey = (a[j - 2] + a[j + 1]) / 2;
    if (i === 1) path.lineTo(ex, ey);
    else path.quadraticCurveTo(a[j - 3], a[j - 2], ex, ey);
  }
  if (n > 1) path.lineTo(a[a.length - 3], a[a.length - 2]);
  return path;
}

// cache: true per gli oggetti del foglio, che non cambiano; il tratto in corso si ricostruisce ogni volta
export function drawDashed(ctx, op, offset = 0, cache = true) {
  const a = op.p, w = a[2];
  styleCtx(ctx, op);
  if (a.length === 3) { drawDot(ctx, a); return; }
  let path = cache ? dashPaths.get(op) : null;
  if (!path) { path = buildDashPath(a); if (cache) dashPaths.set(op, path); }
  ctx.lineWidth = w;
  ctx.setLineDash(dashPattern(w));
  ctx.lineDashOffset = offset;
  ctx.stroke(path);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
}

export function drawStroke(ctx, op, clipBB) {
  if (op.k === 'da') { drawDashed(ctx, op); return; }
  styleCtx(ctx, op);
  const a = op.p, n = a.length / 3;
  drawDot(ctx, a);
  for (let i = 1; i < n; i++) {
    if (clipBB) {
      const j = i * 3, r = Math.max(a[j + 2], a[j - 1]) / 2 + 2;
      const x0 = a[j - 3], y0 = a[j - 2], x1 = a[j], y1 = a[j + 1];
      // il segmento può arrivare fino al punto medio precedente: margine di un passo
      const px = i > 1 ? a[j - 6] : x0, py = i > 1 ? a[j - 5] : y0;
      const l = Math.min(x0, x1, px) - r, h = Math.max(x0, x1, px) + r;
      const t = Math.min(y0, y1, py) - r, b = Math.max(y0, y1, py) + r;
      if (l > clipBB[2] || h < clipBB[0] || t > clipBB[3] || b < clipBB[1]) continue;
    }
    drawSeg(ctx, a, i);
  }
  drawTail(ctx, a);
}
