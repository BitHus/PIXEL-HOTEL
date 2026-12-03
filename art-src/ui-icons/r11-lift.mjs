// R11 LIFT (artist 3 Dec): bring existing painterly item PNGs (client/src/assets/sprites/icons, PixelLab ICONS-1/2 era, 1 px dark outline)
// into the approved family look WITHOUT redrawing: (1) snap to Endesga 32, (2) every outer outline pixel (an opaque pixel that touches
// transparency and is dark: ink, night, plum-dark, deep brown) becomes INK, (3) a missing outline gets one INK ring, (4) the R8 'lit'
// softener (outline.mjs) turns it into the 1 px selective outline, (5) whole-pixel recentre by the visible box. Never scales.
// node art-src/ui-icons/r11-lift.mjs <outDir> id1 id2 ...        -> <outDir>/<id>.png (drafts)
// node art-src/ui-icons/r11-lift.mjs --live id1 id2 ...          -> overwrites the live PNG (old copy to art-src/ui-icons/old/r11/ once)
import fs from 'fs';
import { readPx, softenPx, writePx } from './outline.mjs';

const IT = 'client/src/assets/sprites/icons', OLD = 'art-src/ui-icons/old/r11';
const INK = 25;
// dark Endesga indices that count as an outline colour when they sit on the silhouette edge
const DARK = new Set([0, 6, 15, 16, 23, 24, 25, 27]);
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function lift({ px, w, h }) {
  const at = (p, x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : p[y * w + x]);
  let out = px.slice();
  // (2) dark edge pixels -> ink
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(px, x, y);
    if (c >= 0 && DARK.has(c) && N8.some(([dx, dy]) => at(px, x + dx, y + dy) === -1)) out[y * w + x] = INK;
  }
  // (3) an edge pixel that is NOT ink (a light fill touching transparency) gets an ink pixel outside it
  const add = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (at(out, x, y) !== -1) continue;
    if (N4.some(([dx, dy]) => { const c = at(out, x + dx, y + dy); return c >= 0 && c !== INK; })) add.push(y * w + x);
  }
  for (const i of add) out[i] = INK;
  out = softenPx(out, w, h, 'lit');
  // (5) recentre by the visible box
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  out.forEach((c, i) => { if (c < 0) return; const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  const dx = Math.round(w / 2 - (x0 + x1 + 1) / 2), dy = Math.round(h / 2 - (y0 + y1 + 1) / 2);
  const res = new Array(w * h).fill(-1);
  out.forEach((c, i) => { if (c < 0) return; const X = (i % w) + dx, Y = ((i / w) | 0) + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) res[Y * w + X] = c; });
  return { px: res, w, h, box: [x1 - x0 + 1, y1 - y0 + 1] };
}

const isMain = process.argv[1] && process.argv[1].endsWith('r11-lift.mjs');
if (isMain) {
  const [dest, ...ids] = process.argv.slice(2);
  const live = dest === '--live';
  if (!live) fs.mkdirSync(dest, { recursive: true });
  for (const id of ids) {
    const file = `${IT}/${id}.png`, old = `${OLD}/${id}.png`;
    if (!fs.existsSync(file)) { console.log('MISSING', id); continue; }
    const r = lift(readPx(fs.existsSync(old) ? old : file)); // always from the pre-R11 original
    if (live) { fs.mkdirSync(OLD, { recursive: true }); if (!fs.existsSync(old)) fs.copyFileSync(file, old); writePx(file, r); }
    else writePx(`${dest}/${id}.png`, r);
    console.log(id, r.box.join('x'));
  }
}
