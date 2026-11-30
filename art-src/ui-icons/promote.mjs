// PROMOTE the approved style-lock family to the live HUD / tool / slot icons (owner 30 Nov: stylelock sheet APPROVED, ONE icon family).
// node art-src/ui-icons/promote.mjs [outDir]   (default client/src/assets/ui/icons; repo root)
// 1. the LOCK drafts (stylelock.mjs ICONS) go to every live name of the same job (LOCK_MAP);
// 2. REDO icons (EXTRA) are drawn here with the same painter (family.mjs: 2 px #181425 outline, ramps, light top-left);
// 3. the old live PNG of every name is first copied to art-src/ui-icons/old/r2/ (never overwritten);
// 4. a before/after sheet goes to docs/art-sheets/ui-icons-family.png.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { PNG } from 'pngjs';
import { ICONS as LOCK } from './stylelock.mjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, and, render, toPng, recentre, WOOD_DK, WOOD, CREAM, RED, STEEL, GOLD, GREEN, BREAD } from './family.mjs';

const DIR = process.argv[2] ?? 'client/src/assets/ui/icons';
const OLD = 'art-src/ui-icons/old/r2';

// live name -> lock draft
export const LOCK_MAP = {
  worlds: 'globe', build: 'hammer', hammer: 'hammer', bag: 'backpack', gem: 'gem', gems: 'gem', quest: 'scroll', settings: 'cog', gear: 'cog',
  pickaxe: 'pickaxe', sword: 'sword', potion: 'potion', level: 'star', food: 'bread',
};

const BLUE = [18, 17, 16], DSTEEL = [20, 21, 22], STONE = [21, 22, 23], YEL = [11, 10, 9];
const W = 19;
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));

function face(kind) {
  return render([{ m: inEllipse(16, 16, 13.5, 13.5), ramp: GOLD, shade: 'sphere', c: [16, 16, 13, 13] }], (set) => {
    const eye = (x, y, h = 3) => { for (let k = 0; k < h; k++) { set(x, y + k, 25); set(x + 1, y + k, 25); } };
    eye(10, 11); eye(20, 11);
    if (kind === 'smile') { for (let x = 10; x <= 21; x++) set(x, x < 12 || x > 19 ? 19 : 21, 25); for (let x = 12; x <= 19; x++) set(x, 21, 25); }
    if (kind === 'big') { for (let y = 18; y <= 23; y++) for (let x = 10; x <= 21; x++) if (((x - 15.5) / 6) ** 2 + ((y - 18) / 5.5) ** 2 <= 1) set(x, y, y > 21 ? 8 : 25); for (let x = 12; x <= 19; x++) set(x, 19, 19); }
    if (kind === 'frown') { for (let x = 11; x <= 20; x++) set(x, 22 + (x < 13 || x > 18 ? 1 : 0), 25); for (let x = 13; x <= 18; x++) set(x, 21, 25); }
    if (kind === 'shrug') { for (let x = 11; x <= 20; x++) set(x, 21, 25); for (let x = 8; x <= 13; x++) set(x, 8, 25); for (let x = 18; x <= 23; x++) set(x, 7, 25); }
  });
}

export const EXTRA = {
  axe: () => render([
    { m: inLine(5.5, 26.5, 20, 12, 4.6), ramp: WOOD, loW: 1 },
    { m: inPoly([[15, 7], [20, 3.5], [27, 3.5], [29, 11], [26, 19], [21, 16], [21, 11]]), ramp: STEEL },
  ], (set) => dots(set, W, [[20, 6], [21, 5], [22, 5], [19, 7]])),

  rod: () => render([
    { m: inLine(5.5, 27, 22, 6, 3.6), ramp: WOOD, loW: 1 },
    { m: inLine(22, 6, 27, 14, 2), ramp: STEEL, shade: 'flat' },
    { m: inEllipse(26.5, 22.5, 3.6, 3.6), ramp: RED, shade: 'sphere', c: [26.5, 22.5, 3.6, 3.6] },
    { m: inEllipse(10.5, 19.5, 4.2, 4.2), ramp: GOLD, shade: 'sphere', c: [10.5, 19.5, 4.2, 4.2] },
  ], (set) => dots(set, W, [[26, 21], [10, 18]])),

  armor: () => render([
    { m: inPoly([[4, 5], [16, 2.5], [28, 5], [28, 16], [16, 29.5], [4, 16]]), ramp: STEEL },
    { m: inPoly([[8, 8], [16, 6], [24, 8], [24, 15], [16, 25], [8, 15]]), ramp: RED, loW: 1 },
    { m: inEllipse(16, 14, 3.6, 3.6), ramp: GOLD, shade: 'sphere', c: [16, 14, 3.6, 3.6] },
  ], (set) => dots(set, W, [[7, 6], [8, 5]])),

  catalog: () => render([
    { m: or(inLine(7, 17, 7, 28, 3), inLine(25, 17, 25, 28, 3)), ramp: WOOD_DK, shade: 'flat', edge: null },
    { m: inRound(5, 22, 26, 28, 1), ramp: WOOD, loW: 1 },
    { m: inRound(3, 4, 28, 17, 2), ramp: (x) => (Math.floor((x - 3) / 5) % 2 ? CREAM : RED), loW: 1 },
  ], (set) => dots(set, W, [[5, 6], [6, 6]])),

  skills: () => render([
    { m: inRect(14, 17, 17, 28), ramp: WOOD, loW: 1 },
    { m: or(inEllipse(16, 9.5, 8, 7), inEllipse(9, 14, 6.5, 6), inEllipse(23, 14, 6.5, 6)), ramp: GREEN, shade: 'sphere', c: [16, 12, 14, 11] },
  ], (set) => dots(set, 12, [[11, 6], [12, 5], [10, 8]])),

  dungeon: () => render([
    { m: or(inRect(3, 12, 28, 29), inEllipse(16, 12.5, 12.5, 9.5)), ramp: STONE, loW: 2 },
    { m: or(inRect(9, 15, 22, 29), inEllipse(15.5, 15.5, 6.5, 6.5)), ramp: [24, 24, 25], shade: 'flat' },
    { m: inRound(13, 2, 18, 7, 1), ramp: STEEL, shade: 'flat' },
  ], (set) => { for (let x = 9; x < 23; x++) { set(x, 27, 23); set(x, 28, 23); } dots(set, 10, [[15, 21], [16, 21]]); }),

  house: () => render([
    { m: inRect(6, 14, 25, 29), ramp: CREAM, loW: 1 },
    { m: inPoly([[2, 15], [16, 2], [30, 15]]), ramp: RED },
    { m: inRound(13, 20, 19, 29, 2), ramp: WOOD_DK, loW: 1 },
    { m: inRect(8, 17, 11, 20), ramp: BLUE, shade: 'flat' },
  ], (set) => dots(set, 10, [[18, 25]])),

  workshop: () => render([
    { m: inPoly([[2, 8], [7, 8], [7, 14], [2, 11]]), ramp: DSTEEL, shade: 'flat' },
    { m: inRound(6, 6, 28, 14, 2), ramp: DSTEEL, loW: 1 },
    { m: inRect(10, 14, 22, 22), ramp: DSTEEL, loW: 1 },
    { m: inRound(7, 21, 25, 29, 2), ramp: DSTEEL, loW: 1 },
  ], (set) => dots(set, W, [[10, 8], [11, 8], [12, 8]])),

  hair: () => render([
    { m: or(inEllipse(16, 15, 12, 11), inRound(4, 14, 9, 28, 3), inRound(22, 14, 27, 28, 3)), ramp: [4, 5, 6], shade: 'sphere', c: [16, 15, 14, 14] },
    { m: inEllipse(16, 22, 6, 6), ramp: [30, 31, 4], shade: 'flat', edge: 6 },
  ], (set) => dots(set, 3, [[10, 7], [11, 6], [12, 6], [9, 8]])),

  hat: () => render([
    { m: inEllipse(16, 22, 14, 5), ramp: WOOD_DK },
    { m: inPoly([[8, 22], [11, 7], [16, 3], [21, 7], [24, 22]]), ramp: WOOD, loW: 2 },
    { m: inRect(10, 16, 22, 19), ramp: RED, loW: 1 },
  ], (set) => dots(set, W, [[13, 8], [14, 6]])),

  shirt: () => render([
    { m: inPoly([[11, 4], [21, 4], [29, 10], [26, 17], [23, 14], [23, 28], [9, 28], [9, 14], [6, 17], [3, 10]]), ramp: BLUE, loW: 2 },
    { m: inEllipse(16, 4.5, 3.5, 2.6), ramp: [4, 5, 6], shade: 'flat' },
  ], (set) => { for (let x = 9; x < 23; x++) set(x, 22, 16); dots(set, W, [[7, 9], [6, 10], [11, 8]]); }),

  trousers: () => render([
    { m: inPoly([[8, 3], [24, 3], [26, 29], [18, 29], [16, 13], [14, 29], [6, 29]]), ramp: WOOD_DK, loW: 2 },
    { m: inRect(8, 3, 23, 6), ramp: GOLD, loW: 1 },
  ], (set) => dots(set, 4, [[9, 9], [9, 10]])),

  shoe: () => render([
    { m: inPoly([[7, 4], [17, 4], [17, 17], [28, 21], [28, 28], [5, 28], [5, 8]]), ramp: WOOD, loW: 2 },
    { m: inRect(5, 25, 28, 28), ramp: WOOD_DK, shade: 'flat' },
  ], (set) => dots(set, 2, [[9, 8], [9, 9], [10, 8]])),

  coin: () => render([
    { m: inEllipse(16, 16, 12.5, 12.5), ramp: GOLD, shade: 'sphere', c: [16, 16, 12.5, 12.5] },
    { m: inRound(14, 9, 17, 22, 1), ramp: [10, 10, 9], shade: 'flat', edge: null },
  ], (set) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const r = Math.hypot(x + 0.5 - 16, y + 0.5 - 16); if (r > 8.4 && r <= 9.4) set(x, y, x + y < 31 ? 11 : 9); } dots(set, 19, [[8, 9], [9, 8], [10, 7]]); }),

  coins: () => render([
    { m: inEllipse(10, 21, 8, 6.5), ramp: GOLD, shade: 'sphere', c: [10, 21, 8, 6] },
    { m: inEllipse(22, 21, 8, 6.5), ramp: GOLD, shade: 'sphere', c: [22, 21, 8, 6] },
    { m: inEllipse(16, 11, 8.5, 6.5), ramp: GOLD, shade: 'sphere', c: [16, 11, 8, 6] },
  ], (set) => dots(set, 19, [[11, 7], [12, 6]])),

  more: () => render([
    { m: inRound(3, 4, 28, 9, 2), ramp: CREAM, loW: 1 },
    { m: inRound(3, 13, 28, 18, 2), ramp: CREAM, loW: 1 },
    { m: inRound(3, 22, 28, 27, 2), ramp: CREAM, loW: 1 },
  ]),

  journal: () => render([
    { m: inRound(5, 3, 26, 28, 2), ramp: [29, 8, 7], loW: 2 },
    { m: inRect(8, 3, 10, 28), ramp: [6, 6, 6], shade: 'flat', edge: null },
    { m: inRound(13, 9, 22, 17, 1), ramp: GOLD, loW: 1 },
  ], (set) => dots(set, 29, [[7, 6], [7, 7]])),

  book: () => render([
    { m: inPoly([[2, 7], [15, 9], [15, 27], [2, 25]]), ramp: CREAM, loW: 1 },
    { m: inPoly([[17, 9], [30, 7], [30, 25], [17, 27]]), ramp: CREAM, loW: 1 },
    { m: inRect(15, 9, 16, 27), ramp: RED, shade: 'flat', edge: null },
  ], (set) => { for (const y of [12, 15, 18, 21]) for (let x = 4; x < 13; x++) { set(x, y, 21); set(x + 17, y, 21); } }),

  heart: () => render([
    { m: or(inEllipse(10.5, 11, 7.5, 7.5), inEllipse(21.5, 11, 7.5, 7.5), inPoly([[3, 13], [29, 13], [16, 29]])), ramp: RED, shade: 'sphere', c: [16, 16, 16, 16] },
  ], (set) => dots(set, 19, [[8, 8], [9, 7], [10, 7], [7, 9]])),

  lantern: () => render([
    { m: inLine(16, 6, 16, 3, 2), ramp: DSTEEL, shade: 'flat', edge: null },
    { m: inRound(8, 4, 23, 8, 2), ramp: DSTEEL, loW: 1 },
    { m: inRound(8, 7, 23, 25, 3), ramp: YEL, shade: 'sphere', c: [16, 16, 14, 14] },
    { m: inRound(7, 24, 24, 29, 2), ramp: DSTEEL, loW: 1 },
  ], (set) => dots(set, W, [[12, 13], [12, 14], [13, 12]])),

  fish: () => render([
    { m: inPoly([[22, 16], [30, 7], [30, 25]]), ramp: [10, 9, 0], shade: 'flat' },
    { m: inEllipse(14, 16, 13, 8.5), ramp: [17, 16, 15], shade: 'sphere', c: [14, 16, 13, 8.5] },
  ], (set) => { dots(set, W, [[7, 13], [8, 13]]); dots(set, 25, [[7, 14], [8, 14]]); dots(set, 20, [[12, 10], [13, 9], [14, 9], [15, 9]]); }),

  sprout: () => render([
    { m: inRect(15, 14, 17, 26), ramp: GREEN, shade: 'flat' },
    { m: inEllipse(9, 12, 7.5, 5), ramp: GREEN, shade: 'sphere', c: [9, 12, 8, 5] },
    { m: inEllipse(23, 9, 7.5, 5), ramp: GREEN, shade: 'sphere', c: [23, 9, 8, 5] },
    { m: inEllipse(16, 26, 11, 4), ramp: WOOD_DK, loW: 1 },
  ]),

  pot: () => render([
    { m: inEllipse(16, 18, 13, 10), ramp: DSTEEL, shade: 'sphere', c: [16, 18, 13, 10] },
    { m: inRound(5, 9, 26, 13, 2), ramp: DSTEEL, loW: 1 },
    { m: or(inLine(8, 28, 6, 30, 2), inLine(24, 28, 26, 30, 2)), ramp: DSTEEL, shade: 'flat', edge: null },
  ], (set) => dots(set, 12, [[9, 11], [10, 11], [11, 11], [12, 11]])),

  map: () => render([
    { m: inPoly([[3, 6], [11, 4], [21, 7], [29, 4], [29, 26], [21, 29], [11, 26], [3, 29]]), ramp: CREAM, loW: 1 },
  ], (set) => {
    for (const x of [11, 21]) for (let y = 6; y < 28; y++) set(x, y, 3);
    for (const [x, y] of [[6, 22], [7, 21], [8, 20], [9, 19], [13, 14], [14, 15], [15, 16], [16, 15], [17, 14]]) set(x, y, 8);
    for (const [x, y] of [[23, 11], [24, 12], [25, 13], [25, 11], [23, 13]]) set(x, y, 8);
  }),

  chat: () => render([
    { m: or(inRound(3, 4, 28, 21, 5), inPoly([[8, 19], [8, 28], [16, 20]])), ramp: CREAM, loW: 2 },
  ], (set) => { for (const x of [9, 15, 21]) { set(x, 12, 22); set(x + 1, 12, 22); set(x, 13, 22); set(x + 1, 13, 22); } }),

  look: () => render([
    { m: inLine(5, 27, 14, 18, 3.6), ramp: WOOD_DK, loW: 1 },
    { m: inLine(13, 19, 20, 12, 6.2), ramp: GOLD, loW: 1 },
    { m: inLine(19, 13, 26.5, 5.5, 9), ramp: [10, 9, 0], loW: 1 },
    { m: inLine(26, 6, 28, 4, 5), ramp: STEEL, shade: 'flat' },
  ], (set) => dots(set, W, [[21, 10], [22, 9], [17, 14]])),

  lookaround: () => render([
    { m: inEllipse(16, 16, 14, 9), ramp: CREAM, shade: 'flat', loW: 1 },
    { m: inEllipse(16, 16, 6.4, 6.4), ramp: BLUE, shade: 'sphere', c: [16, 16, 6, 6] },
  ], (set) => { dots(set, 25, [[15, 15], [16, 15], [15, 16], [16, 16]]); dots(set, 19, [[13, 13], [14, 13]]); }),

  refused: () => render([
    { m: inEllipse(16, 16, 13.5, 13.5), ramp: RED, shade: 'sphere', c: [16, 16, 13, 13] },
  ], (set) => { for (let i = -7; i <= 7; i++) for (const o of [0, 1, 2]) { set(16 + i, 9 + o + 7 + i, 19); set(16 + i, 9 + o + 7 - i, 19); } }),

  bricks: () => render([
    { m: inRound(3, 5, 28, 27, 2), ramp: [1, 0, 5], loW: 2 },
  ], (set) => {
    for (const y of [12, 19]) for (let x = 3; x < 29; x++) { set(x, y, 5); set(x, y + 1, 5); }
    for (const [x, y] of [[16, 6], [16, 7], [16, 8], [16, 9], [16, 10], [10, 13], [10, 14], [10, 15], [10, 16], [10, 17], [22, 13], [22, 14], [22, 15], [22, 16], [22, 17], [16, 20], [16, 21], [16, 22], [16, 23], [16, 24], [16, 25]]) set(x, y, 5);
  }),

  stack: () => render([
    { m: inRect(3, 18, 15, 28), ramp: WOOD, loW: 1 },
    { m: inRect(16, 18, 28, 28), ramp: WOOD, loW: 1 },
    { m: inRect(9, 5, 21, 15), ramp: BLUE, loW: 1 },
  ]),

  sort: () => render([
    { m: inPoly([[9, 3], [16, 12], [12, 12], [12, 28], [6, 28], [6, 12], [2, 12]]), ramp: GREEN, shade: 'flat', loW: 1 },
    { m: inPoly([[23, 29], [30, 20], [26, 20], [26, 4], [20, 4], [20, 20], [16, 20]]), ramp: RED, shade: 'flat', loW: 1 },
  ]),

  smile: () => face('smile'), big_smile: () => face('big'), frown: () => face('frown'), shrug: () => face('shrug'),

  wood: () => render([
    { m: inLine(5, 22, 25, 10, 8), ramp: WOOD, loW: 1 },
    { m: inLine(6, 28, 26, 16, 8), ramp: WOOD, loW: 1 },
  ], (set) => dots(set, 3, [[20, 9], [21, 9]])),
};
void BREAD; void and;

// ---------- write ----------
const exists = (f) => fs.existsSync(f);
fs.mkdirSync(DIR, { recursive: true });
fs.mkdirSync(OLD, { recursive: true });
const written = [];
const jobs = [];
for (const [name, lock] of Object.entries(LOCK_MAP)) jobs.push([name, LOCK[lock](), 'LOCK']);
for (const [name, fn] of Object.entries(EXTRA)) jobs.push([name, fn(), 'REDO']);
for (const [name, px, kind] of jobs) {
  const f = path.join(DIR, `${name}.png`);
  if (exists(f) && !exists(path.join(OLD, `${name}.png`))) fs.copyFileSync(f, path.join(OLD, `${name}.png`));
  fs.writeFileSync(f, PNG.sync.write(toPng(recentre(px))));
  written.push([name, kind]);
}
// close_x: 31 x 31 art px (client/src/ui/close.css sizes it 31 px): red disc, white X, the family outline
{
  const d = render([{ m: inEllipse(15.5, 15.5, 12, 12), ramp: RED, shade: 'sphere', c: [15.5, 15.5, 12, 12] }], (set) => {
    for (let i = -5; i <= 5; i++) for (const o of [0, 1]) { set(15 + i + o, 15 + i, 19); set(15 + i + o, 15 - i, 19); }
  });
  const big = toPng(d), p = new PNG({ width: 31, height: 31 });
  PNG.bitblt(big, p, 0, 0, 31, 31, 0, 0);
  const f = 'client/src/assets/ui/close_x.png';
  if (!exists(path.join(OLD, 'close_x.png'))) fs.copyFileSync(f, path.join(OLD, 'close_x.png'));
  fs.writeFileSync(f, PNG.sync.write(p));
  written.push(['close_x', 'REDO']);
}
console.log('promoted', written.filter((w) => w[1] === 'LOCK').length, 'lock icons, redrew', written.filter((w) => w[1] === 'REDO').length);

// ---------- before / after sheet ----------
const COLS = 10, CW = 100, CH = 2 * 68 + 56 + 14;
const rows = Math.ceil(written.length / COLS);
const SW = COLS * CW, SH = rows * CH + 22;
const img = new PNG({ width: SW, height: SH });
const put = (x, y, r, g, b, a = 1) => { if (x < 0 || y < 0 || x >= SW || y >= SH) return; const o = (y * SW + x) * 4; img.data[o] = Math.round(img.data[o] * (1 - a) + r * a); img.data[o + 1] = Math.round(img.data[o + 1] * (1 - a) + g * a); img.data[o + 2] = Math.round(img.data[o + 2] * (1 - a) + b * a); img.data[o + 3] = 255; };
for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) put(x, y, 0x26, 0x2b, 0x44);
const blit = (p, ox, oy, k) => { for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const o = (y * p.width + x) * 4, a = p.data[o + 3] / 255; if (!a) continue; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) put(ox + x * k + i, oy + y * k + j, p.data[o], p.data[o + 1], p.data[o + 2], a); } };
const disc = (cx, cy, d) => { for (let y = -d / 2 - 4; y < d / 2 + 4; y++) for (let x = -d / 2 - 4; x < d / 2 + 4; x++) put(cx + x, cy + y, 0x73, 0x3e, 0x39); for (let y = -d / 2; y < d / 2; y++) for (let x = -d / 2; x < d / 2; x++) if ((x + 0.5) ** 2 + (y + 0.5) ** 2 <= (d / 2) ** 2) put(cx + x, cy + y, 24, 20, 37, 0.85); };
const labels = [];
written.forEach(([name], i) => {
  const x0 = (i % COLS) * CW, y0 = 22 + Math.floor(i / COLS) * CH;
  const nf = name === 'close_x' ? 'client/src/assets/ui/close_x.png' : path.join(DIR, `${name}.png`);
  const nw = PNG.sync.read(fs.readFileSync(nf)), od = exists(path.join(OLD, `${name}.png`)) ? PNG.sync.read(fs.readFileSync(path.join(OLD, `${name}.png`))) : new PNG({ width: 32, height: 32 });
  labels.push([name, x0 + 4, y0 + 8]);
  blit(od, x0 + 2, y0 + 12, 2); blit(nw, x0 + 2, y0 + 12 + 66, 2);
  blit(od, x0 + 70, y0 + 14, 1); blit(nw, x0 + 70, y0 + 14 + 40, 1);
  disc(x0 + 20, y0 + 12 + 132 + 20, 36); blit(od, x0 + 20 - 16, y0 + 12 + 132 + 20 - 16, 1);
  disc(x0 + 70, y0 + 12 + 132 + 20, 36); blit(nw, x0 + 70 - 16, y0 + 12 + 132 + 20 - 16, 1);
});
const out = 'docs/art-sheets/ui-icons-family.png';
fs.writeFileSync(out, PNG.sync.write(img));
try {
  const args = [out, '-fill', 'white', '-pointsize', '10'];
  for (const [t, x, y] of labels) args.push('-annotate', `+${x}+${y}`, t);
  args.push('-annotate', '+4+12', 'ICON FAMILY PROMOTION  old (top) / new (below) 2x + 1x; bottom row old|new on the HUD disc', out);
  execFileSync('convert', args);
} catch { /* sheet still valid */ }
console.log('sheet', out, SW, 'x', SH);
