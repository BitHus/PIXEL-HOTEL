// R11 SEEDS (artist 3 Dec): ONE seed family in code for the 75 seed/sapling items that still drew the code 'seed' egg (0 PixelLab).
// The silhouette tells the CATEGORY, the colours come from the item data, a small gem pip bottom-right shows the RANK (rare and up):
//   block     = tall egg with a little cube on its belly        drink    = round seed with a drop on it and a leaf tip
//   furniture = acorn (cap in the 2nd colour)                    clothing = wide bean with a stitched seam and a button
//   crop/material = speckled egg                                 sapling  = two leaves on a stem in a soil clod
// The 13 crop seeds keep their R5 burlap sacks. Data: art-src/ui-icons/r11-seeds.json (npx tsx art-src/ui-icons/r11-seeds-data.ts).
// node art-src/ui-icons/r11-seeds.mjs [outDir]   (default: client/src/assets/sprites/icons)
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
const { inEllipse, inPoly, inRect, inLine, or, render, toPng, recentre } = await import('./family.mjs');

const OUTDIR = process.argv[2] ?? 'client/src/assets/sprites/icons';
const NAMES = ['rust', 'clay', 'cream', 'sand', 'oak', 'walnut', 'outline', 'crimson', 'red', 'orange', 'gold', 'butter', 'lime', 'green', 'forest', 'pine',
  'navy', 'sky', 'cyan', 'white', 'silver', 'steel', 'slate', 'dusk', 'night', 'ink', 'magenta', 'plum', 'orchid', 'rose', 'skin', 'tan'];
// [light, base, shadow] per palette index (Endesga 32 hue ramps; ink/night lifted so a black seed still reads on the dark slot)
const RAMP = [[1, 0, 7], [3, 1, 0], [19, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6], [5, 6, 25], [8, 7, 6], [29, 8, 7], [10, 9, 0], [11, 10, 9], [19, 11, 10],
  [11, 12, 13], [12, 13, 14], [12, 14, 15], [13, 15, 24], [17, 16, 23], [18, 17, 16], [19, 18, 17], [19, 19, 20], [19, 20, 21], [20, 21, 22], [21, 22, 23],
  [21, 23, 24], [21, 23, 24], [21, 23, 24], [29, 26, 7], [28, 27, 24], [29, 28, 27], [30, 29, 28], [2, 30, 31], [30, 31, 5]];
const ramp = (name) => RAMP[NAMES.indexOf(name)] ?? RAMP[4];
// rank pip colours (RANK_COLORS hues: rare navy/sky, ultra rare plum/orchid, legendary gold)
const PIP = { rare: [18, 17, 16], ultra_rare: [29, 28, 27], legendary: [19, 11, 10] };

const inRotEllipse = (cx, cy, rx, ry, a) => (x, y) => { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a); return (u / rx) ** 2 + (v / ry) ** 2 <= 1; };
const fill = (set, m, c) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (m(x, y)) set(x, y, c); };
// a mask filled with a 3-tone bevel (light top-left rim, shadow bottom-right rim)
const bevel = (set, m, r) => {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (!m(x, y)) continue;
    set(x, y, !m(x - 1, y) || !m(x, y - 1) ? r[0] : !m(x + 1, y) || !m(x, y + 1) ? r[2] : r[1]);
  }
};

function seed({ cat, rank, colors }) {
  const A = ramp(colors[0]), B = ramp(colors[1] ?? colors[0]), C = colors[2] ? ramp(colors[2]) : null;
  const parts = [];
  let details = () => {};
  if (cat === 'block') {
    const body = inEllipse(16, 16.5, 9, 12);
    parts.push({ m: body, ramp: A, shade: 'flat', soft: [17, 17.5, 13, 16] });
    details = (set) => {
      const top = inPoly([[16, 13], [21, 15.5], [16, 18], [11, 15.5]]), l = inPoly([[11, 15.5], [16, 18], [16, 23.5], [11, 21]]), r = inPoly([[16, 18], [21, 15.5], [21, 21], [16, 23.5]]);
      const g = C ?? B;
      fill(set, l, g[0]); fill(set, r, g[1]); fill(set, top, RAMP[g[0]][0] === g[0] ? 19 : RAMP[g[0]][0]);
      // dark seam lines so the cube reads on any body colour
      for (const [x, y] of [[11, 15], [11, 16], [11, 17], [11, 18], [11, 19], [11, 20], [12, 21], [13, 21], [14, 22], [15, 23], [16, 23], [17, 22], [18, 22], [19, 21], [20, 21], [21, 20], [21, 19], [21, 18], [21, 17], [21, 16], [21, 15], [20, 14], [19, 14], [18, 13], [17, 13], [16, 12], [15, 12], [14, 13], [13, 13], [12, 14]]) set(x, y, 25);
      set(10, 9, 19); set(11, 8, 19); set(10, 10, A[0]);
    };
  } else if (cat === 'drink') {
    const body = inEllipse(16, 16.5, 12, 8.5);
    parts.push({ m: body, ramp: A, shade: 'flat', soft: [17, 17.5, 17, 12] });
    details = (set) => {
      const drop = or(inEllipse(16, 19, 3.2, 3.2), inPoly([[16, 11.5], [19, 18], [13, 18]]));
      const ring = (x, y) => !drop(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => drop(x + dx, y + dy));
      fill(set, ring, 25);
      bevel(set, drop, B[1] === A[1] ? [19, 20, 21] : B);
      set(15, 17, 19);
      set(8, 13, 19); set(9, 12, 19);
    };
  } else if (cat === 'furniture') {
    const cap = or(inEllipse(16, 11.5, 11, 5.5), inRect(15, 3, 16, 6));
    const body = inEllipse(16, 19, 8.5, 9.5);
    parts.push({ m: body, ramp: A, shade: 'flat', soft: [17, 20, 12, 13] }, { m: cap, ramp: B, shade: 'bevel', loW: 1 });
    details = (set, get) => {
      for (let y = 7; y < 17; y++) for (let x = 5; x < 28; x++) if (cap(x, y) && get(x, y) === B[1] && (x + y) % 4 === 0) set(x, y, B[2]);
      set(17, 26, A[2]); set(16, 27, A[2]); set(16, 28, A[2]);
      set(11, 17, 19); set(11, 18, A[0]);
    };
  } else if (cat === 'clothing') {
    const body = (x, y) => inRotEllipse(16, 16, 13, 7.5, -0.75)(x, y) && !inEllipse(22.8, 22.8, 3.2, 3.2)(x, y);
    parts.push({ m: body, ramp: A, shade: 'flat', soft: [17, 17, 15, 15] });
    details = (set) => {
      // one stitched seam along the bean (top-right to bottom-left), a button at the top end
      let k = 0;
      for (let t = 0; t <= 1.001; t += 1 / 30) { const x = Math.round(22 - t * 13), y = Math.round(10 + t * 12); if (body(x - 1, y) && body(x + 1, y) && body(x, y - 1) && body(x, y + 1)) set(x, y, (k++ >> 1) % 3 === 0 ? (B[1] === A[1] ? A[0] : B[1]) : A[2]); }
      const btn = inEllipse(22.5, 9.5, 2.2, 2.2);
      fill(set, btn, (C ?? B)[0]); set(23, 10, (C ?? B)[2]); set(22, 9, 25);
      set(9, 15, 19); set(10, 14, 19);
    };
  } else if (cat === 'sapling') {
    const soil = inEllipse(16, 26, 10, 4);
    const stem = inLine(16, 24, 16, 13, 2.2);
    const leafL = inPoly([[15.5, 16], [8, 13], [4, 7.5], [10, 7.5], [15.5, 13]]);
    const leafR = inPoly([[16.5, 14], [21, 8], [28, 6], [26, 12], [17, 17]]);
    const bud = inEllipse(16, 10.5, 2.3, 3);
    parts.push({ m: soil, ramp: ramp('walnut'), shade: 'bevel', loW: 1 }, { m: stem, ramp: B, shade: 'flat' },
      { m: leafL, ramp: A, shade: 'bevel', loW: 1 }, { m: leafR, ramp: A, shade: 'bevel', loW: 1 }, { m: bud, ramp: A, shade: 'bevel', loW: 1 });
    details = (set) => {
      for (const [x, y] of [[8, 10], [10, 11], [12, 12], [21, 11], [23, 10], [19, 12]]) set(x, y, A[2]);
      set(11, 26, 3); set(20, 27, 6); set(14, 27, 6);
    };
  } else {
    const body = inEllipse(16, 16.5, 9, 12);
    parts.push({ m: body, ramp: A, shade: 'flat', soft: [17, 17.5, 13, 16] });
    details = (set) => {
      for (const [x, y] of [[13, 12], [18, 14], [14, 18], [19, 20], [16, 23], [12, 22], [20, 10]]) { set(x, y, B[1]); set(x + 1, y, B[2]); }
      set(10, 9, 19); set(11, 8, 19);
    };
  }
  // soft round shading: a small lit cap top-left, a shadow crescent bottom-right (the painter's sphere splits the egg in half)
  const shade = (set, get) => {
    for (const p of parts) if (p.soft) {
      const [cx, cy, rx, ry] = p.soft;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        if (!p.m(x, y) || get(x, y) !== p.ramp[1]) continue;
        const d = (-(x + 0.5 - cx) / rx - (y + 0.5 - cy) / ry) * 0.7071;
        const rim = !p.m(x - 1, y) || !p.m(x, y - 1);
        if (d > 0.78 || (rim && d > 0)) set(x, y, p.ramp[0]); else if (d < -0.42) set(x, y, p.ramp[2]);
      }
    }
  };
  const px = render(parts, (set, get) => { shade(set, get); details(set, get); });
  if (PIP[rank]) {
    // a lit rim ring around the dark pip ring so it stays apart from the seed outline; 25 = ink ring, then a 3-tone diamond
    const [pl, pb, pd] = PIP[rank], cx = 26, cy = 26;
    for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) {
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (x > 31 || y > 31) continue;
      if (d <= 2) px[y * 32 + x] = d === 2 && (x > cx || y > cy) ? pd : (x < cx || y < cy) && d >= 1 ? pl : pb;
      else if (d === 3) px[y * 32 + x] = 25;
    }
  }
  return recentre(px);
}

const list = JSON.parse(fs.readFileSync('art-src/ui-icons/r11-seeds.json', 'utf8'));
fs.mkdirSync(OUTDIR, { recursive: true });
for (const s of list) fs.writeFileSync(path.join(OUTDIR, `${s.id}.png`), PNG.sync.write(toPng(seed(s))));
console.log(`seeds ${list.length} -> ${OUTDIR}`);
export const SEED_IDS = list.map((s) => s.id);
