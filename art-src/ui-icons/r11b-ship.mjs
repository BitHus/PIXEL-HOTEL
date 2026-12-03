// R11b SHIP (artist 3 Dec): the critic's OPEN list of R11 + the last code-shape items, put live in client/src/assets/sprites/icons.
//  1. PixelLab sheet art-src/pixellab/icons-r11b/s6.png (6 generations, 4x4), sliced with GAP=1 node tools/pixellab-icon-slice.mjs into out/,
//     lifted into the family by r11-lift.mjs: call_bell (a real desk bell), renown_swing_sign (fills the box), t_shirt + hoodie (light, contrast
//     vs the dark slot), mudfin, doublet (plum + gold like its data), wine_rack + claw_cabinet (calmer), key, iron_ore (recoloured to iron grey),
//     bone_dust, glass_bottle, coin, midwinter_ticket (the sheet's pink gem is not used: gem = the R4 brilliant recoloured, below).
//  2. The 8 dyes: the PixelLab red vial with its liquid recoloured per dye (code).
//  3. The 75 seeds/saplings: node art-src/ui-icons/r11-seeds.mjs (code, run separately).
// node art-src/ui-icons/r11b-ship.mjs [outDir]   (repo root; default live; old PNGs go to art-src/ui-icons/old/r11b/ once)
import fs from 'fs';
import path from 'path';
import { lift } from './r11-lift.mjs';
import { readPx, writePx } from './outline.mjs';

const OUTDIR = process.argv[2] ?? 'client/src/assets/sprites/icons';
const SRC = 'art-src/pixellab/icons-r11b/out', OLD = 'art-src/ui-icons/old/r11b';
export const IDS = ['call_bell', 'renown_swing_sign', 't_shirt', 'hoodie', 'mudfin', 'doublet', 'wine_rack', 'claw_cabinet', 'key', 'iron_ore',
  'bone_dust', 'glass_bottle', 'midwinter_ticket']; // the sheet's coin is not shipped: 'coin' is no item id (gold.png is the coin)
// palette index remaps applied BEFORE the lift
const REMAP = {
  iron_ore: { 3: 21, 4: 22, 5: 23, 6: 24, 21: 20, 22: 21, 27: 23 }, // brown rock -> iron grey
};
// dye liquid: the vial's red ramp (rose/red -> light, crimson -> base, rust -> shadow) swapped per dye
const DYES = { red_dye: [8, 7, 0], orange_dye: [10, 9, 0], yellow_dye: [19, 11, 10], green_dye: [12, 13, 14], blue_dye: [18, 17, 16],
  purple_dye: [28, 27, 24], white_dye: [19, 19, 2], black_dye: [20, 22, 24] };
export const DYE_IDS = Object.keys(DYES);

// fromY: only rows at or below it change (the vial cork keeps its own colours)
const remap = (img, m, fromY = 0) => ({ ...img, px: img.px.map((c, i) => (c in m && ((i / img.w) | 0) >= fromY ? m[c] : c)) });
const live = OUTDIR.startsWith('client');
fs.mkdirSync(OUTDIR, { recursive: true });
// post-lift touches (the outline stays)
const POST = {
  iron_ore: (r) => {
    // three chunky silver-iron nuggets + a few rust specks, only on interior pixels (never on the outline)
    const px = r.px.slice(), w = r.w, at = (x, y) => px[y * w + x];
    const inner = (x, y) => [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => { const c = at(x + dx, y + dy); return c >= 0 && c !== 25 && c !== 24; }));
    for (const [cx, cy] of [[12, 13], [18, 17], [13, 20]]) {
      for (const [dx, dy, c] of [[0, 0, 19], [1, 0, 20], [2, 0, 20], [0, 1, 20], [1, 1, 20], [2, 1, 21], [1, 2, 21], [3, 1, 22]]) if (inner(cx + dx, cy + dy)) px[(cy + dy) * w + cx + dx] = c;
    }
    // critic 2nd pass: rust flecks big enough to read (iron, not stone): 2 px rust + a clay lit pixel
    for (const [x, y] of [[16, 10], [20, 13], [9, 17], [17, 22], [21, 19]]) if (inner(x, y) && inner(x + 1, y)) { px[y * w + x] = 1; px[y * w + x + 1] = 0; if (inner(x, y + 1)) px[(y + 1) * w + x] = 0; }
    return { ...r, px };
  },
};
const put = (id, img) => {
  const f = path.join(OUTDIR, `${id}.png`);
  if (live && fs.existsSync(f)) { fs.mkdirSync(OLD, { recursive: true }); if (!fs.existsSync(`${OLD}/${id}.png`)) fs.copyFileSync(f, `${OLD}/${id}.png`); }
  writePx(f, (POST[id] ?? ((r) => r))(lift(img)));
};
for (const id of IDS) put(id, remap(readPx(`${SRC}/${id}.png`), REMAP[id] ?? {}));
const vial = readPx(`${SRC}/red_dye.png`);
const vialTop = (vial.px.findIndex((c) => c >= 0) / vial.w) | 0;
for (const [id, [l, b, d]] of Object.entries(DYES)) put(id, remap(vial, { 29: l, 8: l, 7: b, 0: d }, vialTop + 7));
// the gem MATERIAL (orchid/rose in its data): the R4 HUD brilliant (ui/icons/gem.png, already family art) in a pink ramp
const gemSrc = remap(readPx('client/src/assets/ui/icons/gem.png'), { 18: 29, 17: 28, 16: 27 });
{ const f = path.join(OUTDIR, 'gem.png'); if (live && fs.existsSync(f) && !fs.existsSync(`${OLD}/gem.png`)) fs.copyFileSync(f, `${OLD}/gem.png`); writePx(f, gemSrc); }
console.log(`r11b: gem + ${IDS.length} icons + ${DYE_IDS.length} dyes -> ${OUTDIR}`);
