// STYLE-LOCK draft (docs/PLAN-HUD-TUTORIAL-REDO.md part B, owner 30 Nov: THE GAME MUST BE UNIFORM).
// 12 reference icons in ONE family: 32 x 32, ONE object each, about 80% of the canvas, a 2 px dark outline (colour #181425),
// Endesga 32 only, ramps [highlight, base, shadow], light from the top-left (lit top/left rim, shadow bottom/right rim), no line thinner than 2 px.
// Run from the repo root:  node art-src/ui-icons/stylelock.mjs
// Writes the draft PNGs to art-src/ui-icons/stylelock/<name>.png and the owner sheet docs/art-sheets/ui-icons-stylelock.png
// (old = the live icon of the same job, new = the draft; each at 4x, then 1x on the dark 52 px HUD disc). NOTHING in client/src/assets is touched.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { PNG } from 'pngjs';

const src = fs.readFileSync('shared/src/palette.ts', 'utf8');
const PAL = [...src.matchAll(/'#([0-9a-fA-F]{6})'/g)].map((m) => m[1].toLowerCase());
const S = 32;
const OUT = 25; // #181425

// ---------- masks (pixel centre tests) ----------
const inEllipse = (cx, cy, rx, ry) => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
const inRect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const inRound = (x0, y0, x1, y1, r) => (x, y) => {
  if (!inRect(x0, y0, x1, y1)(x, y)) return false;
  const cx = Math.min(Math.max(x + 0.5, x0 + r), x1 + 1 - r);
  const cy = Math.min(Math.max(y + 0.5, y0 + r), y1 + 1 - r);
  return (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.01;
};
const inPoly = (pts) => (x, y) => {
  const px = x + 0.5, py = y + 0.5;
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const inLine = (x0, y0, x1, y1, w) => (x, y) => {
  const px = x + 0.5, py = y + 0.5, dx = x1 - x0, dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)));
  return (px - x0 - t * dx) ** 2 + (py - y0 - t * dy) ** 2 <= (w / 2) ** 2;
};
const or = (...fs) => (x, y) => fs.some((f) => f(x, y));
const and = (...fs) => (x, y) => fs.every((f) => f(x, y));
const not = (f) => (x, y) => !f(x, y);
const star = (cx, cy, R, r, n = 5) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n, rr = i % 2 ? r : R;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return inPoly(pts);
};

// ---------- painter (same rules as draw-icons.mjs, so the family matches the HUD set) ----------
// part: { m: mask, ramp: [hi, base, lo], shade: 'bevel'|'sphere'|'flat', c: [cx,cy,rx,ry] (sphere), edge: idx|null, loW }
function render(parts, details = () => {}) {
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

// ---------- the family: ramps [hi, base, lo] (Endesga 32 indices) ----------
const WOOD_DK = [4, 5, 6], WOOD = [3, 4, 5], CREAM = [19, 2, 3], RED = [29, 8, 7], STEEL = [19, 20, 22], GOLD = [11, 10, 9];
const GEM = [18, 17, 16], GREEN = [12, 13, 14], GLASS = [19, 20, 21], BREAD = [10, 3, 4], TAN = [2, 3, 4];

const gemTop = 4, gemW = 24, gemH = 23, gcx = 16;

const ICONS = {
  // GLOBE: the Worlds button idea, a cleaner closed silhouette: blue ball, two fat green continents, one bright highlight, small wood foot
  globe: () => {
    const ball = inEllipse(16, 14.5, 12, 12);
    return render([
      { m: inRound(9, 26, 22, 28, 1), ramp: WOOD_DK, loW: 1 },
      { m: ball, ramp: GEM, shade: 'sphere', c: [16, 14.5, 12, 12] },
      { m: and(ball, inPoly([[7, 9], [14, 5], [18, 9], [15, 13], [17, 18], [12, 21], [8, 16]])), ramp: GREEN, loW: 1, edge: 14 },
      { m: and(ball, inPoly([[20, 12], [27, 11], [27, 18], [23, 23], [19, 19]])), ramp: GREEN, loW: 1, edge: 14 },
    ], (set) => { for (const [x, y] of [[9, 6], [10, 5], [11, 5], [8, 7], [9, 7]]) set(x, y, 19); });
  },

  // HAMMER: ONE big diagonal hammer, steel head, wood handle
  hammer: () => {
    const C = [19.5, 12.5], u = [0.7071, 0.7071], v = [0.7071, -0.7071];
    const corner = (a, b) => [C[0] + a * u[0] + b * v[0], C[1] + a * u[1] + b * v[1]];
    return render([
      { m: inLine(5.5, 27.5, 19, 13, 4.8), ramp: WOOD, loW: 1 },
      { m: inPoly([corner(-9, -4.3), corner(9, -4.3), corner(9, 4.3), corner(-9, 4.3)]), ramp: STEEL },
    ], (set) => { set(16, 7, 19); set(17, 6, 19); set(15, 8, 19); });
  },

  // PICKAXE: wood handle, a fat curved steel head over the top
  pickaxe: () => render([
    { m: inLine(5.5, 26.5, 21, 11, 4.6), ramp: WOOD, loW: 1 },
    { m: or(inLine(7, 14, 13, 7.5, 5), inLine(13, 7.5, 21, 7, 5.4), inLine(21, 7, 26.5, 12, 5), inLine(26.5, 12, 27.5, 19.5, 4.4)), ramp: STEEL, loW: 1 },
  ], (set) => { set(10, 11, 19); set(11, 10, 19); set(15, 8, 19); set(16, 8, 19); }),

  // SWORD: steel blade, gold guard and pommel, wood grip, diagonal
  sword: () => render([
    { m: inLine(10.5, 21.5, 23.5, 8.5, 5), ramp: STEEL, loW: 1 },
    { m: inPoly([[21.6, 6.4], [25.6, 10.4], [28.5, 3.5]]), ramp: STEEL, shade: 'flat' },
    { m: inLine(7, 17, 14, 24, 3.6), ramp: GOLD, loW: 1 },
    { m: inLine(10, 22.5, 7, 25.5, 3.8), ramp: WOOD_DK, loW: 1 },
    { m: inEllipse(6, 27, 2.6, 2.6), ramp: GOLD, shade: 'flat' },
  ], (set) => { for (const [x, y] of [[13, 17], [14, 16], [15, 15], [16, 14]]) set(x, y, 19); }),

  // BACKPACK: the Bag: rounded body, flap, two side pockets, a gold buckle, a carry loop
  backpack: () => render([
    { m: inRound(11, 3, 20, 9, 3), ramp: WOOD_DK, loW: 1 },
    { m: inRound(7, 7, 24, 28, 5), ramp: WOOD, loW: 2 },
    { m: inRound(3, 17, 8, 27, 2), ramp: WOOD_DK, loW: 1 },
    { m: inRound(23, 17, 28, 27, 2), ramp: WOOD_DK, loW: 1 },
    { m: inRound(9, 9, 22, 17, 3), ramp: [3, 3, 4], loW: 1 },
    { m: inRound(14, 15, 17, 20, 1), ramp: GOLD, shade: 'flat' },
  ]),

  // GEM: a fat faceted blue gem (crown, table and pavilion)
  gem: () => render([
    { m: inPoly([[gcx - 8, gemTop], [gcx + 8, gemTop], [gcx + 12, gemTop + 7], [gcx, gemTop + gemH], [gcx - 12, gemTop + 7]]), ramp: GEM, shade: 'flat' },
    { m: inPoly([[gcx - 8, gemTop], [gcx + 8, gemTop], [gcx + 5, gemTop + 7], [gcx - 5, gemTop + 7]]), ramp: [19, 18, 17], shade: 'flat', edge: 16 },
    { m: inPoly([[gcx - 12, gemTop + 7], [gcx - 5, gemTop + 7], [gcx, gemTop + gemH]]), ramp: [18, 17, 16], shade: 'flat', edge: 16 },
  ], (set) => { for (const [x, y] of [[11, 6], [12, 6], [11, 7], [10, 9], [9, 10]]) set(x, y, 19); }),

  // POTION: a round red flask, glass neck, cork
  potion: () => render([
    { m: inRound(12, 3, 19, 8, 2), ramp: WOOD, loW: 1 },
    { m: inRound(12, 7, 19, 14, 1), ramp: GLASS, shade: 'flat' },
    { m: inEllipse(16, 20, 11, 9.5), ramp: RED, shade: 'sphere', c: [16, 20, 11, 9.5] },
  ], (set) => { for (const [x, y] of [[9, 17], [10, 16], [10, 17], [9, 18]]) set(x, y, 19); set(14, 9, 19); set(14, 10, 19); }),

  // BREAD: one fat loaf, three cuts
  bread: () => render([
    { m: inEllipse(16, 17, 13.5, 9.5), ramp: BREAD, shade: 'sphere', c: [16, 17, 13.5, 9.5] },
  ], (set) => {
    for (const x of [8, 14, 20]) for (let k = 0; k < 4; k++) { set(x + k, 10 + k + 1, 5); set(x + k, 10 + k + 2, 5); }
    for (const x of [9, 15, 21]) set(x, 10, 2);
  }),

  // KEY: a gold ring head with a hole, a straight shaft with two teeth
  key: () => render([
    { m: or(inLine(15, 15, 25, 25, 4.6), inLine(22, 22, 18.5, 25.5, 3.4), inLine(25.5, 25.5, 22, 29, 3.4)), ramp: GOLD, loW: 1 },
    { m: and(inEllipse(11, 11, 8, 8), not(inEllipse(11, 11, 3, 3))), ramp: GOLD, shade: 'sphere', c: [11, 11, 8, 8] },
  ], (set) => { set(6, 6, 19); set(7, 5, 19); set(5, 7, 19); }),

  // SCROLL: a parchment sheet between two rolled ends, three text lines, a red seal
  scroll: () => render([
    { m: inRect(8, 7, 23, 24), ramp: CREAM, loW: 1 },
    { m: inRound(4, 3, 27, 9, 3), ramp: TAN, loW: 1 },
    { m: inRound(4, 22, 27, 28, 3), ramp: TAN, loW: 1 },
    { m: inEllipse(16, 20, 3.4, 3.4), ramp: RED, shade: 'sphere', c: [16, 20, 3.4, 3.4] },
  ], (set) => { for (const y of [11, 14]) for (let x = 11; x < 21; x++) set(x, y, 4); for (let x = 11; x < 17; x++) set(x, 17, 4); }),

  // STAR: a fat five-point gold star
  star: () => render([
    { m: star(16, 17, 13.8, 6.4), ramp: GOLD, shade: 'sphere', c: [16, 17, 13, 13] },
  ], (set) => { set(14, 9, 19); set(15, 8, 19); set(14, 10, 19); }),

  // COG: a steel gear, eight teeth, a round hole
  cog: () => {
    const teeth = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      teeth.push(inLine(16, 16, 16 + Math.cos(a) * 9.4, 16 + Math.sin(a) * 9.4, 5.4));
    }
    return render([
      { m: and(or(inEllipse(16, 16, 8.6, 8.6), ...teeth), not(inEllipse(16, 16, 3.6, 3.6))), ramp: STEEL, shade: 'sphere', c: [16, 16, 18, 18] },
    ], (set) => { set(9, 9, 19); set(10, 8, 19); set(8, 10, 19); });
  },
};

// OLD = the live icon that does the same job today (the sheet compares them; nothing is replaced).
const OLD = {
  globe: 'ui/icons/worlds', hammer: 'ui/icons/build', pickaxe: 'ui/icons/pickaxe', sword: 'ui/icons/sword', backpack: 'ui/icons/bag', gem: 'ui/icons/gem',
  potion: 'ui/icons/potion', bread: 'ui/icons/food', key: 'sprites/icons/key', scroll: 'ui/icons/quest', star: 'ui/icons/level', cog: 'ui/icons/settings',
};

function toPng(px) {
  const png = new PNG({ width: S, height: S });
  px.forEach((c, i) => {
    if (c === -1) return;
    const h = PAL[c];
    png.data[i * 4] = parseInt(h.slice(0, 2), 16); png.data[i * 4 + 1] = parseInt(h.slice(2, 4), 16); png.data[i * 4 + 2] = parseInt(h.slice(4, 6), 16); png.data[i * 4 + 3] = 255;
  });
  return png;
}

const draftDir = 'art-src/ui-icons/stylelock';
fs.mkdirSync(draftDir, { recursive: true });
const names = Object.keys(ICONS);
const news = {};
for (const n of names) {
  news[n] = toPng(ICONS[n]());
  fs.writeFileSync(path.join(draftDir, `${n}.png`), PNG.sync.write(news[n]));
}

// ---------- the owner sheet ----------
const COLS = 6, COL = 140, BAND = 18 + 128 + 128 + 70 + 12;
const rows = Math.ceil(names.length / COLS);
const W = COL * COLS, H = BAND * rows + 24;
const img = new PNG({ width: W, height: H });
const put = (x, y, r, g, b, a = 1) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4;
  img.data[o] = Math.round(img.data[o] * (1 - a) + r * a); img.data[o + 1] = Math.round(img.data[o + 1] * (1 - a) + g * a); img.data[o + 2] = Math.round(img.data[o + 2] * (1 - a) + b * a); img.data[o + 3] = 255;
};
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, 0x26, 0x2b, 0x44);
const disc = (cx, cy, d) => {
  for (let y = -d / 2 - 6; y < d / 2 + 6; y++) for (let x = -d / 2 - 6; x < d / 2 + 6; x++) put(cx + x, cy + y, 0x73, 0x3e, 0x39);
  for (let y = -d / 2; y < d / 2; y++) for (let x = -d / 2; x < d / 2; x++) if ((x + 0.5) ** 2 + (y + 0.5) ** 2 <= (d / 2) ** 2) put(cx + x, cy + y, 24, 20, 37, 0.85);
};
const blit = (p, ox, oy, k) => {
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
    const o = (y * p.width + x) * 4, a = p.data[o + 3] / 255;
    if (!a) continue;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) put(ox + x * k + i, oy + y * k + j, p.data[o], p.data[o + 1], p.data[o + 2], a);
  }
};
const labels = [];
names.forEach((n, i) => {
  const oldFile = `client/src/assets/${OLD[n]}.png`;
  const old = fs.existsSync(oldFile) ? PNG.sync.read(fs.readFileSync(oldFile)) : null;
  const x0 = (i % COLS) * COL, y0 = 24 + Math.floor(i / COLS) * BAND;
  labels.push([n, x0 + 6, y0 + 12]);
  if (old) blit(old, x0 + 6, y0 + 18, 4);
  blit(news[n], x0 + 6, y0 + 18 + 128, 4);
  const dy = y0 + 18 + 256 + 35;
  if (old) { disc(x0 + 36, dy, 52); blit(old, x0 + 36 - 16, dy - 16, 1); }
  disc(x0 + 100, dy, 52); blit(news[n], x0 + 100 - 16, dy - 16, 1);
});
const out = 'docs/art-sheets/ui-icons-stylelock.png';
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, PNG.sync.write(img));
// text labels with ImageMagick when it is there (the sheet is still valid without)
try {
  const args = [out, '-fill', 'white', '-pointsize', '12'];
  for (const [t, x, y] of labels) args.push('-annotate', `+${x}+${y}`, t);
  args.push('-annotate', '+6+14', 'STYLE-LOCK DRAFT  old (top) vs new (below)  4x, then 1x on the HUD disc (old left, new right)', out);
  execFileSync('convert', args);
} catch { console.log('no ImageMagick: sheet written without labels'); }
console.log('stylelock', names.length, 'icons ->', draftDir, 'and', out, W, 'x', H);
