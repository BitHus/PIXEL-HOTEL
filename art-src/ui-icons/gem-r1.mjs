// GEM R1 (artist 3 Dec, owner: the old gem was "echt te lelijk", glossy neon cyan): ONE chunky, rounded, matte currency gem drawn in code.
// A cushion-cut gem seen a little from above (top face + front), 3 tones of the Endesga blue ramp (ocean lit, navy shade, deep night),
// ONE soft pale highlight top-left, 1 px dark outline, no sparkle cross, no cyan. Shapes are 2 px chunky so it still reads at 16 px.
// Writes the currency icons: ui/icons/gem.png + gems.png (HUD pill, prices, toasts, gain popups) and sprites/icons/gems.png (gemIconUrl).
// node art-src/ui-icons/gem-r1.mjs [outDir]   (repo root; default = live paths; the old PNGs go to art-src/ui-icons/old/gem-r1/ once)
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const W = 32;
const LINE = '#181425'; // the family outline
const HI = '#c0cbdc'; // the ONE soft highlight (pale, not white)
const FACET = { table: '#0099db', lit: '#0099db', girdle: '#124e89', dark: '#124e89', deep: '#262b44' };

/** A gem = half-widths per row from the top (crown rows, then the girdle row, then the pavilion to a blunt tip) + its girdle index.
 *  Hand-sized per use (never scaled), so every gem in the pile is the same design: table, girdle, lit left, shaded right, thin deep rim. */
const BIG = { hw: [6, 8, 9.5, 10.5, 11.5, 12, 12, 11.5, 11, 10.5, 9.5, 9, 8, 7, 6, 5, 4, 3, 2], g: 6 };
const MEDIUM = { hw: [5, 6.5, 7.5, 8.5, 9, 9, 8.5, 8, 7, 6, 5, 4, 3, 2], g: 5 };
const SMALL = { hw: [4, 5.5, 6.5, 7, 7, 6.5, 6, 5, 4, 3, 2], g: 4 };

/** Facet map of one gem whose crown top row is y0 and whose centre line sits between pixels cx-1 and cx (null = outside). */
function gemMask(gem, cx, y0) {
  const m = new Array(W * W).fill(null);
  gem.hw.forEach((hw, r) => {
    const y = y0 + r;
    if (y < 0 || y >= W) return;
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) > hw) continue;
      const k = r - gem.g - 1; // pavilion row (0 = first under the girdle)
      let f;
      if (r < gem.g) f = dx > hw * 0.45 + r * 0.6 ? 'dark' : 'table'; // crown: lit table, the right bevel in shade
      else if (r === gem.g) f = dx > -hw * 0.5 ? 'girdle' : 'table'; // the girdle on the lit left side sits one row lower
      else if (k === 0 && dx <= -hw * 0.5) f = 'girdle'; // ... and steps down one row there, so the band wanders
      else if (dx > hw - 1.5 && k < gem.hw.length - gem.g - 3) f = 'deep'; // one thin deep rim along the shaded right edge
      else f = dx < -1 - k * 0.2 && k < (gem.hw.length - gem.g) * 0.55 ? 'lit' : 'dark'; // lit left facet, its lower part turns away
      m[y * W + x] = f;
    }
  });
  return m;
}

/** Paint one gem (with its outline and its one soft highlight) onto px (hex strings / null). */
function paintGem(px, gem, cx, y0) {
  const m = gemMask(gem, cx, y0);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= W ? null : m[y * W + x]);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const f = m[y * W + x];
    if (f) { px[y * W + x] = FACET[f]; continue; }
    if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) px[y * W + x] = LINE;
  }
  // the highlight: a small rounded chip on the table's top-left, inset from the outline
  const big = gem === BIG;
  const hx = Math.round(cx - gem.hw[2] + (big ? 3 : 3)), hy = y0 + (big ? 2 : 1);
  const blob = big ? [[1, 0], [2, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0]];
  for (const [dx, dy] of blob) if (at(hx + dx, hy + dy) === 'table') px[(hy + dy) * W + hx + dx] = HI;
  return px;
}

function toPng(px) {
  const p = new PNG({ width: W, height: W });
  px.forEach((h, i) => {
    if (!h) return;
    p.data[i * 4] = parseInt(h.slice(1, 3), 16); p.data[i * 4 + 1] = parseInt(h.slice(3, 5), 16); p.data[i * 4 + 2] = parseInt(h.slice(5, 7), 16); p.data[i * 4 + 3] = 255;
  });
  return PNG.sync.write(p);
}

export const gemOne = () => paintGem(new Array(W * W).fill(null), BIG, 16, 7);
export function gemPile() {
  const px = new Array(W * W).fill(null);
  paintGem(px, SMALL, 21, 4); // back gem, up right (its dark body shows above the front one)
  paintGem(px, SMALL, 22, 17); // small gem in front right
  paintGem(px, MEDIUM, 12, 10); // main gem front left
  return px;
}

const outDir = process.argv[2];
const targets = outDir
  ? [[path.join(outDir, 'gem.png'), gemOne], [path.join(outDir, 'gems.png'), gemPile]]
  : [['client/src/assets/ui/icons/gem.png', gemOne], ['client/src/assets/ui/icons/gems.png', gemPile], ['client/src/assets/sprites/icons/gems.png', gemOne]];
const OLD = 'art-src/ui-icons/old/gem-r1';
for (const [f, make] of targets) {
  if (!outDir && fs.existsSync(f)) {
    const keep = path.join(OLD, f.replace(/[\\/]/g, '_'));
    if (!fs.existsSync(keep)) { fs.mkdirSync(OLD, { recursive: true }); fs.copyFileSync(f, keep); }
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, toPng(make()));
  console.log('gem-r1 ->', f);
}
