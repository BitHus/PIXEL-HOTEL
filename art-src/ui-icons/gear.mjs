// GEAR + TOOL item icons and the last open Table A ui icons, in the approved icon family (family.mjs: one bold object, 2 px #181425 outline,
// Endesga 32, light top-left). Drawn by code, nothing is scaled. Run from the repo root:  node art-src/ui-icons/gear.mjs
// Old PNGs go to art-src/ui-icons/old/r3/{items,ui}/ (never overwritten). Sheet: docs/art-sheets/ui-icons-gear.png.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, and, not, render, toPng, recentre, WOOD_DK, WOOD, CREAM, RED, STEEL, GOLD, TAN } from './family.mjs';

const ITEMS = 'client/src/assets/sprites/icons';
const UI = 'client/src/assets/ui/icons';
const OLD = 'art-src/ui-icons/old/r3';

const COPPER = [3, 1, 0], IRON = [20, 21, 22], MITHRIL = [19, 18, 17], DIRON = [21, 22, 23], LEATHER = [3, 4, 5], BLUE = [18, 17, 16], WHITE = 19;
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));

// diagonal frame for long tools: a = along the tool (bottom-left -> top-right), b = across (positive = down-right)
const R = Math.SQRT1_2;
const frame = (ox, oy) => (a, b) => [ox + a * R + b * R, oy - a * R + b * R];
const poly = (f, pts) => inPoly(pts.map(([a, b]) => f(a, b)));
const seg = (f, a0, b0, a1, b1, w) => inLine(...f(a0, b0), ...f(a1, b1), w);
const disc = (f, a, b, r) => inEllipse(...f(a, b), r, r);
const ball = (cx, cy, r, ramp) => ({ m: inEllipse(cx, cy, r, r), ramp, shade: 'sphere', c: [cx, cy, r, r] });

export const GEAR = {
  // short, broad leaf blade; plain copper guard and pommel
  copper_sword: () => {
    const f = frame(4, 28);
    return render([
      { m: poly(f, [[11, -2.8], [18, -2.5], [25, -4.2], [29, -3.2], [33, 0], [29, 3.2], [25, 4.2], [18, 2.5], [11, 2.8]]), ramp: COPPER },
      { m: seg(f, 3, 0, 11, 0, 3.8), ramp: [22, 23, 24], loW: 1 },
      { m: seg(f, 11, -5.4, 11, 5.4, 4), ramp: LEATHER, loW: 1 },
      { m: disc(f, 2.6, 0, 2.9), ramp: LEATHER, shade: 'flat' },
    ], (set) => { for (let a = 15; a <= 28; a++) set(...f(a, 0).map(Math.floor), 0); dots(set, 2, [[17, 12], [18, 11], [19, 11], [20, 10], [21, 9], [22, 8]]); dots(set, WHITE, [[23, 7], [24, 6]]); });
  },
  // long straight blade with a dark fuller, straight iron cross guard, red wrapped grip
  iron_sword: () => {
    const f = frame(4, 28);
    return render([
      { m: poly(f, [[12, -3.1], [29, -3.1], [34, 0], [29, 3.1], [12, 3.1]]), ramp: STEEL, loW: 1 },
      { m: seg(f, 4, 0, 12, 0, 3.8), ramp: RED, loW: 1 },
      { m: seg(f, 12, -7, 12, 7, 3.6), ramp: DIRON, loW: 1 },
      { m: disc(f, 3, 0, 3), ramp: DIRON, shade: 'flat' },
    ], (set) => { for (let a = 16; a <= 29; a += 0.7) set(...f(a, 0.3).map(Math.floor), 21); });
  },
  // wide cyan blade with a notched root, gold wing guard curling to the blade, ruby in the guard
  mithril_sword: () => {
    const f = frame(4, 28);
    return render([
      { m: poly(f, [[12, -4.4], [16, -2.8], [27, -4.2], [34, 0], [27, 4.2], [16, 2.8], [12, 4.4]]), ramp: MITHRIL, loW: 2 },
      { m: seg(f, 4, 0, 12, 0, 3.8), ramp: [17, 16, 23], loW: 1 },
      { m: or(seg(f, 11, -5, 11, 5, 3.8), seg(f, 11, -5, 15, -7.6, 3.2), seg(f, 11, 5, 15, 7.6, 3.2)), ramp: GOLD, loW: 1 },
      { m: disc(f, 2.8, 0, 3), ramp: GOLD, shade: 'flat' },
      { m: disc(f, 11.2, 0, 2.2), ramp: RED, shade: 'flat' },
    ], (set) => { for (let a = 17; a <= 29; a += 0.7) set(...f(a, 0).map(Math.floor), WHITE); dots(set, WHITE, [[12, 19]]); });
  },

  // laced leather jerkin: broad shoulder straps, belt with a gold buckle, flared hem
  leather_armor: () => render([
    { m: inPoly([[6, 4], [12, 3], [16, 8], [20, 3], [26, 4], [28, 11], [24, 13], [24, 21], [26, 29], [6, 29], [8, 21], [8, 13], [4, 11]]), ramp: LEATHER, loW: 2 },
    { m: inRect(8, 20, 23, 23), ramp: WOOD_DK, loW: 1 },
    { m: inRect(14, 19, 18, 24), ramp: GOLD, loW: 1 },
  ], (set) => {
    for (let y = 9; y <= 18; y++) set(16, y, 5);
    for (const y of [10, 13, 16]) dots(set, 2, [[14, y], [15, y + 1], [18, y], [17, y + 1]]);
    for (let x = 9; x <= 11; x++) { set(x, 7, 2); set(31 - x, 7, 5); }
    dots(set, 25, [[16, 21], [16, 22]]);
  }),
  // plate cuirass: two round pauldrons, centre ridge, rivets, dark belt and two tassets
  iron_armor: () => render([
    { m: or(inRect(9, 22, 15, 29), inRect(17, 22, 23, 29)), ramp: DIRON, loW: 1 },
    { m: inPoly([[9, 4], [13, 3], [16, 6], [19, 3], [23, 4], [24, 14], [22, 23], [10, 23], [8, 14]]), ramp: STEEL, loW: 2 },
    { m: inRect(9, 21, 22, 23), ramp: WOOD_DK, shade: 'flat' },
    ball(8, 10, 4.7, IRON),
    ball(24, 10, 4.7, DIRON),
  ], (set) => {
    for (let y = 9; y <= 19; y++) { set(15, y, WHITE); set(16, y, 22); }
    dots(set, 23, [[11, 9], [20, 9], [11, 18], [20, 18]]);
    dots(set, WHITE, [[5, 7], [6, 7], [5, 8]]);
    dots(set, 10, [[15, 22], [16, 22]]);
  }),
  // elven mithril plate: upswept pointed pauldrons, gold collar and hem, red gem on the chest
  mithril_armor: () => render([
    { m: inPoly([[9, 22], [23, 22], [26, 29], [19, 27], [16, 30], [13, 27], [6, 29]]), ramp: MITHRIL, loW: 1 },
    { m: inPoly([[9, 5], [13, 4], [16, 8], [19, 4], [23, 5], [24, 14], [21, 23], [11, 23], [8, 14]]), ramp: MITHRIL, loW: 2 },
    { m: inRect(10, 21, 21, 23), ramp: GOLD, loW: 1 },
    { m: inPoly([[3, 4], [7, 7], [11, 6], [11, 13], [6, 15], [3, 11]]), ramp: MITHRIL, loW: 2 },
    { m: inPoly([[29, 4], [25, 7], [21, 6], [21, 13], [26, 15], [29, 11]]), ramp: [18, 17, 16], loW: 2 },
    { m: inPoly([[16, 10], [20, 14], [16, 19], [12, 14]]), ramp: GOLD, shade: 'flat' },
  ], (set) => {
    dots(set, 8, [[15, 13], [16, 13], [15, 14], [16, 14], [15, 15], [16, 15]]);
    dots(set, 29, [[15, 13]]);
    for (let x = 3; x <= 9; x++) { set(x, 12, 10); set(31 - x, 12, 9); }
  }),

  // ONE fat curved steel head with two points (longer and sharper than the HUD pick), a gold rivet, red leather wrap at the grip
  steel_pickaxe: () => {
    const f = frame(4, 28);
    return render([
      { m: seg(f, 2, 0, 27, 0, 4.4), ramp: WOOD, loW: 1 },
      { m: seg(f, 2, 0, 9, 0, 5), ramp: [29, 8, 7], loW: 1 },
      { m: poly(f, [[15, -15], [22.5, -11.5], [28, -6.5], [31, 0], [28, 6.5], [22.5, 11.5], [15, 15], [19.5, 9], [23.5, 4], [24.5, 0], [23.5, -4], [19.5, -9]]), ramp: STEEL, loW: 2 },
      { m: disc(f, 27, 0, 2.4), ramp: GOLD, shade: 'flat' },
    ], (set) => { for (const a of [4, 7]) for (let b = -1.5; b <= 1.5; b += 0.7) set(...f(a, b).map(Math.floor), 7); });
  },
  // broad axe: one big fan blade with a bright edge, a back spike, a short dark socket with a gold rivet
  steel_axe: () => {
    const f = frame(5, 27);
    return render([
      { m: seg(f, 1, 0, 30, 0, 4.4), ramp: WOOD, loW: 1 },
      { m: seg(f, 1, 0, 8, 0, 5), ramp: [29, 8, 7], loW: 1 },
      { m: poly(f, [[26, 0], [24.5, -3.5], [27.5, -8], [25, -12], [20, -14], [14.5, -12.5], [11, -8], [17, -4], [17, 0]]), ramp: STEEL, loW: 3 },
      { m: poly(f, [[20, 1], [23, 8.5], [26, 1]]), ramp: DIRON, shade: 'flat' },
      { m: seg(f, 19.5, 0, 26, 0, 5.6), ramp: DIRON, loW: 1 },
      { m: disc(f, 23, 0, 1.8), ramp: GOLD, shade: 'flat' },
    ], (set) => {
      const edge = [[25.2, -9], [23.5, -11.2], [20, -12.4], [16, -11.4], [13.6, -8.6]];
      for (let i = 0; i < edge.length - 1; i++) for (let t = 0; t <= 1; t += 0.1) set(...f(edge[i][0] + (edge[i + 1][0] - edge[i][0]) * t, edge[i][1] + (edge[i + 1][1] - edge[i][1]) * t).map(Math.floor), WHITE);
      for (const a of [3, 6]) for (let b = -1.5; b <= 1.5; b += 0.7) set(...f(a, b).map(Math.floor), 7);
    });
  },

  copper_reel_rod: () => rodIcon({ pole: COPPER, grip: LEATHER, reel: GOLD }),
  mithril_rod: () => rodIcon({ pole: MITHRIL, grip: [17, 16, 23], reel: STEEL }),
};

// ONE clear rod: one long diagonal pole is the silhouette; a fat grip, a small reel under it, one 1 px line from the tip to a tiny bobber far from the pole
function rodIcon({ pole, grip, reel }) {
  const px = render([
    { m: inLine(4.5, 27.5, 25.5, 4.5, 3.2), ramp: pole, loW: 1 },
    { m: inLine(4.5, 27.5, 10, 21.5, 4.6), ramp: grip, loW: 1 },
    ball(15, 22.5, 3.3, reel),
    ball(26.5, 22, 2.7, RED),
  ], (set) => dots(set, WHITE, [[25, 21]]));
  // the thin line goes on after the outline pass, so it stays 1 px and never reads as a second pole
  for (let x = 27; x <= 28; x++) if (px[4 * 32 + x] === -1 || px[4 * 32 + x] === 25) px[4 * 32 + x] = 20;
  for (let y = 5; y <= 18; y++) px[y * 32 + 28] = 20;
  px[19 * 32 + 27] = 20;
  return px;
}

export const UIGEAR = {
  // a small drawstring pouch with one coin on it
  purse: () => render([
    { m: inPoly([[9, 4], [16, 7], [23, 4], [21, 12], [11, 12]]), ramp: LEATHER, loW: 1 },
    { m: or(inEllipse(16, 20, 12.5, 9.5), inRect(11, 11, 20, 16)), ramp: LEATHER, shade: 'sphere', c: [16, 20, 13, 11] },
    { m: inRound(9, 10, 22, 13, 1), ramp: GOLD, loW: 1 },
    ball(16, 21, 4.6, GOLD),
  ], (set) => { for (let y = 19; y <= 22; y++) set(16, y, 9); dots(set, WHITE, [[13, 19], [14, 18]]); }),
  // a big open sack heaped with coins
  purseBig: () => render([
    ball(10.5, 9.5, 4.6, GOLD),
    ball(21.5, 9.5, 4.6, GOLD),
    ball(16, 7.5, 4.6, GOLD),
    { m: or(inEllipse(16, 20.5, 13, 8.5), inPoly([[8, 11], [24, 11], [26, 19], [6, 19]])), ramp: LEATHER, shade: 'sphere', c: [16, 20, 15, 12] },
    { m: inRound(6, 10, 25, 14, 2), ramp: TAN, loW: 1 },
    ball(16, 22, 4.8, GOLD),
  ], (set) => { for (let y = 20; y <= 23; y++) set(16, y, 9); dots(set, WHITE, [[13, 5], [14, 4], [8, 8], [13, 20]]); }),
  // the lock scroll with a fat red question mark
  help: () => render([
    { m: inRect(7, 7, 24, 24), ramp: CREAM, loW: 1 },
    { m: inRound(4, 3, 27, 8, 2), ramp: TAN, loW: 1 },
    { m: inRound(4, 23, 27, 28, 2), ramp: TAN, loW: 1 },
  ], (set) => {
    const q = ['..XXXXXX..', '.XXXXXXXX.', 'XXX....XXX', 'XXX....XXX', '.......XXX', '.....XXXX.', '....XXX...', '....XXX...', '..........', '....XXX...', '....XXX...'];
    q.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'X') set(11 + i, 10 + j, j < 2 ? 8 : 7); }));
  }),
  // an ID badge: blue shield with a cream head and shoulders
  account: () => render([
    { m: inPoly([[4, 3], [28, 3], [28, 18], [23, 25], [16, 30], [9, 25], [4, 18]]), ramp: BLUE, loW: 2 },
    { m: and(inEllipse(16, 24, 9, 8), inRect(0, 0, 31, 23)), ramp: CREAM, loW: 1 },
    ball(16, 11, 5.4, [2, 30, 31]),
  ], (set) => dots(set, WHITE, [[7, 6], [8, 5], [9, 5]])),
  // a painter's board with four big paint dots and a thumb hole
  colors: () => render([
    { m: and(inEllipse(16, 16, 13, 12.5), not(or(inEllipse(21.5, 21, 3.6, 3.2), inEllipse(28, 23, 4.5, 4)))), ramp: [3, 4, 5], shade: 'sphere', c: [16, 16, 15, 14] },
    ball(10, 11, 3.6, RED),
    ball(19.5, 9.5, 3.6, GOLD),
    ball(9, 20.5, 3.6, BLUE),
    ball(25, 14.5, 3.4, [12, 13, 14]),
  ], (set) => dots(set, WHITE, [[9, 10], [18, 8]])),
  // a wooden chair in a slight three-quarter view: back posts and rails, a seat TOP (red cushion) with its front and right side, legs
  chair: () => render([
    { m: inRect(23, 18, 25, 26), ramp: [4, 5, 6], shade: 'flat' },
    { m: or(inRect(7, 23, 9, 29), inRect(18, 23, 20, 29)), ramp: WOOD, loW: 1 },
    { m: or(inRect(10, 3, 12, 15), inRect(23, 3, 25, 15)), ramp: WOOD, loW: 1 },
    { m: inRect(10, 3, 25, 6), ramp: WOOD, loW: 1 },
    { m: inRect(12, 9, 23, 11), ramp: WOOD, loW: 1 },
    { m: inPoly([[11, 14], [27, 14], [22, 21], [6, 21]]), ramp: RED, loW: 1 },
    { m: inPoly([[22, 21], [27, 14], [27, 18], [22, 25]]), ramp: WOOD_DK, shade: 'flat' },
    { m: inRect(6, 21, 21, 24), ramp: WOOD, loW: 1 },
  ], (set) => dots(set, 3, [[11, 4], [12, 4], [13, 4]])),
};

// ---------- write ----------
const written = [];
for (const [dir, tag, set] of [[ITEMS, 'items', GEAR], [UI, 'ui', UIGEAR]]) {
  fs.mkdirSync(path.join(OLD, tag), { recursive: true });
  for (const [name, fn] of Object.entries(set)) {
    const f = path.join(dir, `${name}.png`), o = path.join(OLD, tag, `${name}.png`);
    if (fs.existsSync(f) && !fs.existsSync(o)) fs.copyFileSync(f, o);
    fs.writeFileSync(f, PNG.sync.write(toPng(recentre(fn()))));
    written.push({ name, f, o });
  }
}

// ---------- before / after sheet: per icon old 4x, new 4x, then old|new at 1x on the dark slot ----------
const sheet = 'docs/art-sheets/ui-icons-gear.png';
const tile = (w) => ['(', '-size', '276x212', 'xc:#262b44',
  '(', w.o, '-filter', 'point', '-resize', '400%', ')', '-geometry', '+6+22', '-composite',
  '(', w.f, '-filter', 'point', '-resize', '400%', ')', '-geometry', '+142+22', '-composite',
  '-fill', '#3e2731', '-draw', 'rectangle 40,160 91,204', '-draw', 'rectangle 176,160 227,204',
  w.o, '-geometry', '+50+166', '-composite', w.f, '-geometry', '+186+166', '-composite',
  '-fill', 'white', '-pointsize', '13', '-annotate', '+8+15', `${w.name}   old | new`, ')'];
const rows = [];
for (let i = 0; i < written.length; i += 4) rows.push('(', ...written.slice(i, i + 4).flatMap(tile), '+append', ')');
execFileSync('magick', ['-background', '#181425', ...rows, '-append', sheet]);
console.log('wrote', written.length, 'icons, sheet', sheet);
