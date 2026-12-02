// ROUND 5 icons (owner 2 Dec: "the gems and other icons suck"; audit of what the 3D game shows at phone size, docs/ICON-AUDIT.md section 0).
// node art-src/ui-icons/r5.mjs [--live]   (repo root)
// Drawn with the ONE family painter (family.mjs: 2 px #181425 outline, Endesga ramps [hi, base, lo], light top-left, no AA), centred by the visible box.
// Output: art-src/ui-icons/r5/<name>.png (drafts). --live copies UI names to client/src/assets/ui/icons and ITEM names to
// client/src/assets/sprites/icons (old live PNGs first to art-src/ui-icons/old/r5/ and old/r5/items/, never overwritten).
import fs from 'fs';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, and, not, render, toPng, recentre, WOOD_DK, WOOD, CREAM, RED, STEEL, GOLD, GREEN, TAN } from './family.mjs';

const IRON = [20, 21, 22], DIRON = [21, 22, 23], GLOW = [11, 10, 9], BRASS = [11, 10, 1], GLASSB = [19, 18, 17];
const PURPLE = [28, 27, 6], ROSE = [29, 28, 27], ONION = [3, 1, 0], POTATO = [3, 4, 5], BURLAP = [30, 31, 4], LEAF = [12, 13, 14];
const W = 19, INK = 25;
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));
const line = (set, c, x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) set(Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1)), c); };

// ---------------- UI (client/src/assets/ui/icons) ----------------
export const UI = {
  // LANTERN (top bar 'Lantern eye'): an iron hanging lantern, peaked cap, glowing glass cage with two bars, a flame inside
  lantern: () => render([
    { m: and(inEllipse(16, 4.5, 3.6, 3), not(inEllipse(16, 4.5, 1.1, 0.8))), ramp: IRON, shade: 'flat' },
    { m: inPoly([[8.5, 11], [16, 5.5], [23.5, 11]]), ramp: DIRON, loW: 1 },
    { m: inRound(7, 10, 24, 12, 1), ramp: DIRON, loW: 1 },
    { m: inRect(9, 13, 22, 23), ramp: GLOW, shade: 'sphere', c: [15.5, 17, 7, 6] },
    { m: inRect(7, 24, 24, 26), ramp: DIRON, loW: 1 },
    { m: or(inRect(10, 27, 12, 28), inRect(19, 27, 21, 28)), ramp: DIRON, shade: 'flat' },
  ], (set) => {
    for (let y = 13; y <= 23; y++) { set(8, y, 23); set(23, y, 23); set(12, y, 23); set(19, y, 23); } // cage posts + bars
    // flame: white core, butter halo
    dots(set, 11, [[15, 15], [16, 15], [14, 16], [15, 16], [16, 16], [17, 16], [14, 17], [17, 17], [14, 18], [17, 18], [14, 19], [17, 19], [15, 20], [16, 20]]);
    dots(set, W, [[15, 16], [16, 17], [15, 17], [16, 18], [15, 18], [16, 19], [15, 19]]);
    dots(set, 9, [[15, 21], [16, 21]]);
    dots(set, 20, [[10, 13], [10, 14]]); // glass glint top-left
    dots(set, 20, [[16, 7], [15, 8]]);
  }),

  // GLASS (Lantern Glass: tap a thing to see what it is): a brass magnifying glass, light glass lens, wood handle
  glass: () => render([
    { m: inLine(19.5, 19.5, 27, 27, 5.4), ramp: WOOD, loW: 1 },
    { m: inLine(18, 18, 20.5, 20.5, 5.8), ramp: BRASS, loW: 1 },
    { m: and(inEllipse(13, 13, 10.5, 10.5), not(inEllipse(13, 13, 7.2, 7.2))), ramp: BRASS, shade: 'sphere', c: [13, 13, 10.5, 10.5] },
    { m: inEllipse(13, 13, 7.2, 7.2), ramp: GLASSB, shade: 'sphere', c: [13, 13, 7.2, 7.2], edge: 9 },
  ], (set) => { dots(set, W, [[9, 9], [10, 8], [11, 8], [9, 10], [8, 11]]); dots(set, W, [[16, 17]]); }),

  // JOURNAL (Book tile, Book): a fat red tome seen a little from the side: page block on the right and bottom, gold corners and clasp
  journal: () => render([
    { m: inRect(9, 25, 27, 27), ramp: CREAM, shade: 'flat' },
    { m: inRect(24, 6, 27, 26), ramp: CREAM, shade: 'flat' },
    { m: inRound(4, 3, 24, 25, 2), ramp: RED, loW: 2 },
    { m: inRect(4, 3, 7, 25), ramp: [7, 7, 6], shade: 'flat', edge: null },
    { m: inRound(11, 8, 20, 15, 1), ramp: GOLD, loW: 1 },
    { m: inRound(21, 12, 26, 17, 1), ramp: GOLD, shade: 'flat' },
  ], (set) => {
    for (let y = 8; y <= 23; y += 3) for (let x = 25; x <= 26; x++) set(x, y, 3); // page lines
    for (let x = 10; x <= 25; x += 3) set(x, 26, 3);
    dots(set, W, [[9, 5], [10, 5], [9, 6]]);
    dots(set, 5, [[13, 11], [14, 11], [15, 11], [16, 11], [17, 11], [13, 12], [17, 12]]);
    dots(set, 0, [[5, 6], [5, 10], [5, 14], [5, 18], [5, 22]]);
  }),

  // PICKAXE (punch toggle, mine): a fat crescent iron head, thick wood handle with a leather wrap
  pickaxe: () => render([
    { m: inLine(6, 27, 19, 14, 5), ramp: WOOD, loW: 1 },
    { m: inLine(7, 26, 10, 23, 5.6), ramp: [4, 5, 5], loW: 1 },
    { m: or(inLine(3.5, 15, 9, 8.5, 3.4), inLine(9, 8.5, 17, 5.5, 4.6), inLine(17, 5.5, 24.5, 8.5, 4.6), inLine(24.5, 8.5, 28.5, 16, 3.4)), ramp: IRON, loW: 1 },
  ], (set) => { dots(set, W, [[6, 11], [7, 10], [11, 6], [12, 6], [13, 5]]); }),

  // BUILD / HAMMER: a big claw hammer: a block steel head with a striking face and split claw, wood handle with a grip band
  build: () => mallet(),
  hammer: () => clawHammer(),

  // SWORD: a broad steel blade with a fuller, a wide gold guard, leather grip, gold pommel
  sword: () => render([
    { m: or(inLine(12, 20, 24.5, 7.5, 6.2), inPoly([[22.3, 5.3], [26.7, 9.7], [28.6, 3.4]])), ramp: IRON, loW: 1 },
    { m: inLine(12, 20, 6, 26, 4.2), ramp: [5, 6, 6], loW: 1 },
    { m: inLine(7.5, 15.5, 16.5, 24.5, 4.6), ramp: GOLD, loW: 1 },
    { m: inEllipse(6, 26, 3, 3), ramp: GOLD, shade: 'sphere', c: [6, 26, 3, 3] },
  ], (set) => {
    line(set, 22, 15, 18, 25, 8); // fuller groove
    line(set, W, 14, 16, 24, 6);
    dots(set, W, [[8, 15], [9, 15], [5, 24]]);
  }),

  // AXE: a bearded half-moon iron head on a thick wood haft
  axe: () => render([
    { m: inLine(6, 28.5, 18, 8, 4.8), ramp: WOOD, loW: 1 },
    { m: inPoly([[12, 5], [19, 6.5], [24.5, 2], [30, 8.5], [30, 18], [24.5, 24], [20.5, 16], [12.5, 15]]), ramp: IRON, loW: 2 },
    { m: inRound(12, 5, 17, 15, 1), ramp: DIRON, loW: 1 },
  ], (set) => { line(set, W, 25, 3, 28, 7); line(set, 20, 29, 10, 29, 17); dots(set, W, [[13, 6], [14, 6]]); }),

  // ROD: a fishing rod with a thick tapering cane, a brass reel, the line and a big red-and-white float
  rod: () => render([
    { m: or(inLine(5, 28, 15, 15, 5), inLine(15, 15, 24, 4, 3.6)), ramp: WOOD, loW: 1 },
    { m: inLine(5, 28, 8.5, 24, 5.8), ramp: [4, 5, 5], loW: 1 },
    { m: inEllipse(12.5, 22.5, 4, 4), ramp: BRASS, shade: 'sphere', c: [12.5, 22.5, 4, 4] },
    { m: inRect(24, 6, 25, 14), ramp: [2, 2, 3], shade: 'flat' },
    { m: inEllipse(24.5, 18.5, 4.6, 4.6), ramp: RED, shade: 'sphere', c: [24.5, 18.5, 4.6, 4.6] },
    { m: and(inEllipse(24.5, 18.5, 4.6, 4.6), (x, y) => y >= 19), ramp: [19, 20, 21], shade: 'flat', edge: null },
  ], (set) => {
    dots(set, 25, [[12, 22], [13, 23]]);
    dots(set, W, [[22, 16], [21, 17]]);
  }),

  // QUEST: a big unrolled scroll with two wooden rolls, ink lines and a red wax seal
  quest: () => render([
    { m: inRect(6, 6, 25, 25), ramp: CREAM, loW: 1 },
    { m: inRound(3, 2, 28, 8, 3), ramp: TAN, loW: 1 },
    { m: inRound(3, 23, 28, 29, 3), ramp: TAN, loW: 1 },
    { m: or(inRound(1, 3, 4, 7, 1), inRound(27, 3, 30, 7, 1), inRound(1, 24, 4, 28, 1), inRound(27, 24, 30, 28, 1)), ramp: WOOD, shade: 'flat' },
    { m: inEllipse(21, 19, 4.6, 4.6), ramp: RED, shade: 'sphere', c: [21, 19, 4.6, 4.6] },
  ], (set) => {
    for (const [y, x1] of [[11, 23], [14, 23], [17, 16], [20, 14]]) for (let x = 9; x <= x1; x++) set(x, y, 4);
    dots(set, 7, [[21, 19], [20, 19], [21, 20]]);
    dots(set, W, [[6, 4], [7, 4], [8, 4]]);
  }),

  // BOARD (commission board tile): a wooden notice board on two legs with three pinned notes
  board: () => render([
    { m: inLine(16, 1.5, 16, 4, 2), ramp: [2, 3, 4], shade: 'flat' },
    { m: inRound(2, 4, 29, 28, 2), ramp: WOOD, loW: 2 },
    { m: inRect(5, 7, 26, 25), ramp: WOOD_DK, shade: 'flat', edge: null },
    { m: inRect(6, 8, 14, 16), ramp: CREAM, loW: 1 },
    { m: inRect(17, 8, 25, 13), ramp: CREAM, loW: 1 },
    { m: inRect(16, 15, 24, 23), ramp: [11, 10, 9], loW: 1 },
    { m: inRect(7, 18, 13, 24), ramp: CREAM, loW: 1 },
  ], (set) => {
    dots(set, 8, [[10, 9], [21, 9], [20, 16], [10, 19]]); // pins
    for (const y of [12, 14]) for (let x = 8; x <= 12; x++) set(x, y, 4);
    for (let x = 19; x <= 23; x++) set(x, 11, 4);
    for (const y of [21, 22]) for (let x = 9; x <= 11; x++) set(x, y, 4);
    dots(set, W, [[4, 5], [5, 5]]);
  }),
};

function mallet() {
  // a carpenter's MALLET: a pale wooden barrel head with two iron bands, perpendicular to a wood handle with a grip wrap
  const C = [19.5, 11.5], u = [0.7071, 0.7071], v = [0.7071, -0.7071];
  const P = (a, b) => [C[0] + a * u[0] + b * v[0], C[1] + a * u[1] + b * v[1]];
  const head = inPoly([P(-10.5, -5.5), P(10.5, -5.5), P(10.5, 5.5), P(-10.5, 5.5)]);
  const band = (a0, a1) => inPoly([P(a0, -5.6), P(a1, -5.6), P(a1, 5.6), P(a0, 5.6)]);
  return render([
    { m: inLine(5, 27, 18, 14, 5), ramp: WOOD, loW: 1 },
    { m: inLine(5.5, 26.5, 9, 23, 5.8), ramp: [4, 5, 5], loW: 1 },
    { m: head, ramp: [2, 3, 4], loW: 2 },
    { m: and(head, or(band(-7.5, -5), band(5, 7.5))), ramp: IRON, shade: 'flat', edge: null },
  ], (set) => dots(set, W, [[11, 7], [12, 6], [13, 5]]));
}

function clawHammer() {
  // an iron CLAW HAMMER (smithing): a flat striking face up-left, a split claw down-right, wood handle
  const C = [19.5, 11.5], u = [0.7071, 0.7071], v = [0.7071, -0.7071];
  const P = (a, b) => [C[0] + a * u[0] + b * v[0], C[1] + a * u[1] + b * v[1]];
  return render([
    { m: inLine(5, 27, 18, 14, 4.8), ramp: WOOD, loW: 1 },
    { m: inLine(5.5, 26.5, 9, 23, 5.6), ramp: [4, 5, 5], loW: 1 },
    { m: and(or(inPoly([P(-10, -4.8), P(-5.5, -4.8), P(-5.5, 4.8), P(-10, 4.8)]), inPoly([P(-6, -3.4), P(5, -3.4), P(5, 3.4), P(-6, 3.4)]),
      inPoly([P(5, -3.4), P(12.5, -4.2), P(12.5, 4.2), P(5, 3.4)])), not(inPoly([P(7, 0), P(13.5, -2.4), P(13.5, 2.4)]))), ramp: IRON, loW: 2 },
  ], (set) => dots(set, W, [[11, 6], [12, 5], [13, 6]]));
}

// ---------------- ITEMS (client/src/assets/sprites/icons; the 3D page shows them once their ids are in three/core/familyIcons.ts) ----------------
// a burlap seed pouch tied with twine, its open mouth full of seeds in the crop's colours, a little sprout tag
const GLYPH = {
  root: ['.g.g.g.', '..ggg..', '.bbbbb.', 'bllbbbk', '.bbbbk.', '..bbk..', '...k...'],
  tuber: ['.......', '.bbbb..', 'blbbbb.', 'bbbkbbk', '.bbbbbk', '..kkkk.', '.......'],
  bulb: ['...k...', '..bbb..', '.blbbb.', 'blbbbbk', 'bbbbbbk', '.kbbbk.', '..w.w..'],
  cap: ['.bbbbb.', 'bllbbbk', 'bbbbbbk', '.kkkkk.', '..www..', '..www..', '..ww...'],
  leaf: ['....bb.', '...bb..', '..lbb..', '..lbk..', '..www..', '..www..', '...w...'],
  round: ['...g...', '.bbbbb.', 'blbbbbk', 'blbbbbk', 'bbbbbbk', '.kkkkk.', '.......'],
  berry: ['...g...', '.bb.bb.', 'blbkbbk', '.kk.kk.', '..bbb..', '.blbbk.', '..kkk..'],
  pepper: ['..g....', '..gg...', '.bbbb..', 'blbbbk.', '.bbbbk.', '..bbk..', '...k...'],
};
const seedPouch = (seed, body = seed, glyph = 'root') => render([
  { m: or(inEllipse(15, 21, 11, 8.5), inPoly([[10, 14], [20, 14], [17, 11], [13, 11]])), ramp: body, shade: 'sphere', c: [14, 18, 11, 10] },
  { m: inPoly([[8, 5], [22, 5], [18, 11], [12, 11]]), ramp: BURLAP, loW: 1 },
  { m: inEllipse(15, 5.5, 6.5, 2.6), ramp: [3, 4, 5], shade: 'sphere', c: [15, 5, 6.5, 2.6] },
  { m: inRect(11, 11, 19, 12), ramp: [5, 5, 6], shade: 'flat' },
  { m: inRound(10, 16, 20, 26, 2), ramp: [19, 2, 3], loW: 1 },
  { m: or(inEllipse(25.5, 26, 2.6, 2.2), inEllipse(28.2, 22, 2, 2)), ramp: seed, shade: 'sphere', c: [26, 23.5, 3, 3] },
], (set) => {
  dots(set, 5, [[12, 5], [15, 6], [18, 5]]);
  dots(set, 2, [[13, 4], [16, 4]]);
  dots(set, 2, [[7, 18], [6, 19], [6, 20]]);
  dots(set, body[2], [[22, 18], [23, 22], [8, 24], [21, 27]]); // burlap weave
  const col = { b: seed[1], l: seed[0], k: seed[2], g: 13, w: 2 };
  GLYPH[glyph].forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch] !== undefined) set(12 + x, 18 + y, col[ch]); }));
});

export const ITEMS = {
  // POTATO: a lumpy tan tuber with dark eyes
  potato: () => render([
    { m: or(inEllipse(16, 17, 13, 9.5), inEllipse(10, 13, 7, 6.5), inEllipse(22, 20, 7.5, 7)), ramp: POTATO, shade: 'sphere', c: [15, 15, 14, 11] },
  ], (set) => { dots(set, 5, [[9, 13], [17, 12], [21, 19], [13, 20], [24, 15]]); dots(set, 6, [[10, 14], [22, 20]]); dots(set, 2, [[8, 9], [9, 8], [10, 8]]); dots(set, 3, [[7, 11], [8, 10], [11, 8], [12, 9], [9, 10]]); }),

  // TURNIP: a round bulb, purple top fading to cream, a root tail and three green leaves
  turnip: () => render([
    { m: or(inLine(16, 3, 16, 12, 3.4), inLine(10, 4, 14.5, 12, 3.4), inLine(22, 4, 17.5, 12, 3.4)), ramp: LEAF, loW: 1 },
    { m: or(inEllipse(16, 19, 11, 9.5), inPoly([[13, 25], [19, 25], [16, 31]])), ramp: (x, y) => (y < 18 ? PURPLE : [19, 2, 3]), shade: 'sphere', c: [16, 18, 11, 10] },
  ], (set) => { dots(set, W, [[10, 14], [11, 13], [9, 15]]); dots(set, 28, [[8, 18], [24, 18], [23, 19]]); dots(set, 3, [[15, 26], [17, 24]]); }),

  // ONION: a golden-brown teardrop bulb with a dry tip, skin lines and root hairs
  onion: () => render([
    { m: inLine(16, 3, 16, 8, 3), ramp: [2, 3, 4], loW: 1 },
    { m: or(inEllipse(16, 18.5, 11.5, 9.5), inPoly([[9, 13], [23, 13], [16, 6]])), ramp: ONION, shade: 'sphere', c: [16, 17, 12, 11] },
    { m: or(inLine(13, 27, 12, 30, 1.6), inLine(16, 27.5, 16, 30.5, 1.6), inLine(19, 27, 20, 30, 1.6)), ramp: [2, 2, 3], shade: 'flat', edge: null },
  ], (set) => { line(set, 0, 12, 12, 10, 22); line(set, 0, 20, 12, 22, 22); line(set, 0, 16, 11, 16, 25); dots(set, W, [[11, 13], [10, 14]]); }),

  // CLOTH: a bolt of rose cloth: a roll seen from the end with a spiral, the cloth band tied with twine
  cloth: () => render([
    { m: inPoly([[18, 20], [27, 20], [29, 28], [21, 26]]), ramp: [17, 16, 23], loW: 1 },
    { m: inRound(5, 6, 28, 21, 3), ramp: [17, 16, 23], loW: 2 },
    { m: inEllipse(8, 13.5, 5, 7.5), ramp: [18, 18, 17], shade: 'flat' },
    { m: inRect(19, 6, 21, 21), ramp: [3, 4, 5], shade: 'flat' },
  ], (set) => {
    const ring = (rx, ry) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = ((x + 0.5 - 8) / rx) ** 2 + ((y + 0.5 - 13.5) / ry) ** 2; if (d <= 1 && d > 0.55) set(x, y, 16); } };
    ring(3.2, 5.2); dots(set, 16, [[7, 13], [8, 13], [7, 14], [8, 14]]);
    for (const y of [10, 14, 18]) for (let x = 13; x <= 26; x++) if (x < 19 || x > 21) set(x, y, 16);
    line(set, 23, 21, 22, 27, 23);
    dots(set, W, [[13, 7], [14, 7]]);
  }),

  turnip_seed: () => seedPouch(PURPLE, PURPLE, 'root'),
  potato_seed: () => seedPouch([3, 4, 5], [3, 4, 5], 'tuber'),
  carrot_seed: () => seedPouch([9, 1, 0], [9, 1, 0], 'root'),
  pumpkin_seed: () => seedPouch([10, 9, 0], [10, 9, 0], 'round'),
  beet_seed: () => seedPouch([8, 7, 6], [29, 28, 27], 'root'),
  leek_seed: () => seedPouch(LEAF, LEAF, 'leaf'),
  onion_seed: () => seedPouch(ONION, [2, 3, 4], 'bulb'),
  pepper_seed: () => seedPouch([8, 0, 7], [8, 0, 7], 'pepper'),
  berry_seed: () => seedPouch([28, 27, 6], [22, 23, 24], 'berry'),
  brown_cap_seed: () => seedPouch([31, 4, 5], [31, 4, 5], 'cap'),
  sunmelon_seed: () => seedPouch([11, 10, 9], [11, 10, 9], 'round'),
  honey_root_seed: () => seedPouch([10, 9, 1], [30, 31, 5], 'tuber'),
  glowcap_spore: () => seedPouch([18, 17, 16], [18, 17, 16], 'cap'),
};

const live = process.argv.includes('--live');
const OUTDIR = 'art-src/ui-icons/r5';
fs.mkdirSync(OUTDIR, { recursive: true });
const write = (name, px, dst, oldDir) => {
  const buf = PNG.sync.write(toPng(recentre(px)));
  fs.writeFileSync(`${OUTDIR}/${name}.png`, buf);
  if (!live) return;
  fs.mkdirSync(oldDir, { recursive: true });
  const old = `${oldDir}/${name}.png`;
  if (fs.existsSync(dst) && !fs.existsSync(old)) fs.copyFileSync(dst, old);
  fs.writeFileSync(dst, buf);
};
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const [n, fn] of Object.entries(UI)) if (!only.length || only.includes(n)) write(n, fn(), `client/src/assets/ui/icons/${n}.png`, 'art-src/ui-icons/old/r5');
for (const [n, fn] of Object.entries(ITEMS)) if (!only.length || only.includes(n)) write(n, fn(), `client/src/assets/sprites/icons/${n}.png`, 'art-src/ui-icons/old/r5/items');
console.log(live ? 'live' : 'drafts', Object.keys(UI).length + Object.keys(ITEMS).length);
