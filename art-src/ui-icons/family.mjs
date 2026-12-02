// ONE icon family painter (shared by stylelock.mjs and promote.mjs): masks, the 2 px outline painter, ramps, PNG writer, centring.
import fs from 'fs';
import { PNG } from 'pngjs';
import { softenPx } from './outline.mjs';

// R8 (owner 2 Dec): every icon leaves the painter with the soft 'lit' outline (1 px, a darker tone of the colour it borders, deeper
// on the bottom-right); the 2 px ink ring below is drawn first and converted in toPng. OUTLINE_STYLE 'ink2' = the old look.
export const OUTLINE_STYLE = process.env.ICON_OUTLINE ?? 'lit';

const src = fs.readFileSync('shared/src/palette.ts', 'utf8');
export const PAL = [...src.matchAll(/'#([0-9a-fA-F]{6})'/g)].map((m) => m[1].toLowerCase());
export const S = 32;
export const OUT = 25; // #181425

// ---------- masks (pixel centre tests) ----------
export const inEllipse = (cx, cy, rx, ry) => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
export const inRect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
export const inRound = (x0, y0, x1, y1, r) => (x, y) => {
  if (!inRect(x0, y0, x1, y1)(x, y)) return false;
  const cx = Math.min(Math.max(x + 0.5, x0 + r), x1 + 1 - r);
  const cy = Math.min(Math.max(y + 0.5, y0 + r), y1 + 1 - r);
  return (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.01;
};
export const inPoly = (pts) => (x, y) => {
  const px = x + 0.5, py = y + 0.5;
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export const inLine = (x0, y0, x1, y1, w) => (x, y) => {
  const px = x + 0.5, py = y + 0.5, dx = x1 - x0, dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)));
  return (px - x0 - t * dx) ** 2 + (py - y0 - t * dy) ** 2 <= (w / 2) ** 2;
};
export const or = (...fs) => (x, y) => fs.some((f) => f(x, y));
export const and = (...fs) => (x, y) => fs.every((f) => f(x, y));
export const not = (f) => (x, y) => !f(x, y);
export const star = (cx, cy, R, r, n = 5) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r : R;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return inPoly(pts);
};

// ---------- painter (same rules as draw-icons.mjs, so the family matches the HUD set) ----------
// part: { m: mask, ramp: [hi, base, lo], shade: 'bevel'|'sphere'|'flat', c: [cx,cy,rx,ry] (sphere), edge: idx|null, loW }
export function render(parts, details = () => {}) {
  const px = new Array(S * S).fill(-1);
  const union = (x, y) => parts.some((p) => p.m(x, y));
  const inside = (f, x, y) => x >= 0 && y >= 0 && x < S && y < S && f(x, y);
  for (const p of parts) {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (!p.m(x, y)) continue;
      const ramp = typeof p.ramp === 'function' ? p.ramp(x, y) : p.ramp;
      const edge = p.edge ?? OUT;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      if (p.edge !== null && nb.some(([dx, dy]) => !inside(p.m, x + dx, y + dy) && inside(union, x + dx, y + dy))) { px[y * S + x] = edge; continue; }
      let c = ramp[1];
      if (p.shade === 'sphere') {
        const [cx, cy, rx, ry] = p.c;
        const d = (-(x + 0.5 - cx) / rx - (y + 0.5 - cy) / ry) * 0.7071;
        c = d > 0.42 ? ramp[0] : d < -0.3 ? ramp[2] : ramp[1];
      } else if (p.shade !== 'flat') {
        const lo = p.loW ?? 2;
        if (!inside(p.m, x - 1, y) || !inside(p.m, x, y - 1)) c = ramp[0];
        else for (let k = 1; k <= lo; k++) if (!inside(p.m, x + k, y) || !inside(p.m, x, y + k)) c = ramp[2];
      }
      px[y * S + x] = c;
    }
  }
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < S && y < S) px[y * S + x] = c; };
  details(set, (x, y) => px[y * S + x]);
  // 2 px outline: ring 1 is 8-connected, ring 2 is 4-connected (rounder corners)
  const ring = (eight) => {
    const add = [];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (px[y * S + x] !== -1) continue;
      const n4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const nb = eight ? [...n4, [1, 1], [1, -1], [-1, 1], [-1, -1]] : n4;
      if (nb.some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < S && Y < S && px[Y * S + X] !== -1; })) add.push(y * S + x);
    }
    for (const i of add) px[i] = OUT;
  };
  ring(true);
  ring(false);
  return px;
}


export const WOOD_DK = [4, 5, 6], WOOD = [3, 4, 5], CREAM = [19, 2, 3], RED = [29, 8, 7], STEEL = [19, 20, 22], GOLD = [11, 10, 9];
export const GEM = [18, 17, 16], GREEN = [12, 13, 14], GLASS = [19, 20, 21], BREAD = [10, 3, 4], TAN = [2, 3, 4];

// optical centring: shift by whole pixels so the visible bbox centre sits on the canvas centre
export function recentre(px) {
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  px.forEach((c, i) => { if (c < 0) return; const x = i % S, y = Math.floor(i / S); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  if (x1 < 0) return px;
  const dx = Math.round(S / 2 - (x0 + x1 + 1) / 2), dy = Math.round(S / 2 - (y0 + y1 + 1) / 2);
  if (!dx && !dy) return px;
  const out = new Array(S * S).fill(-1);
  px.forEach((c, i) => { if (c >= 0) out[(Math.floor(i / S) + dy) * S + ((i % S) + dx)] = c; });
  return out;
}
export function toPng(px) {
  px = softenPx(px, S, S, OUTLINE_STYLE);
  const png = new PNG({ width: S, height: S });
  px.forEach((c, i) => {
    if (c === -1) return;
    const h = PAL[c];
    png.data[i * 4] = parseInt(h.slice(0, 2), 16); png.data[i * 4 + 1] = parseInt(h.slice(2, 4), 16); png.data[i * 4 + 2] = parseInt(h.slice(4, 6), 16); png.data[i * 4 + 3] = 255;
  });
  return png;
}
