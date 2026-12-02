// R9 (artist 3 Dec): the forged BUCKET, empty + full, in the approved icon family (family.mjs). Replaces the forge's jar placeholder
// (shared/data/forge.json icon shape 'jar'). Wooden staves, two copper hoops, a rope-grip handle; full = a blue water surface with a ripple.
// Run from the repo root:  node art-src/ui-icons/r9-bucket.mjs   -> client/src/assets/sprites/icons/bucket.png + bucket_full.png
// Old PNGs (if any) go to art-src/ui-icons/old/r9/. Sheet is made by art-src/ui-icons/r9-sheet.mjs.
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inPoly, inLine, or, and, render, toPng, recentre, WOOD, WOOD_DK, TAN } from './family.mjs';

const ITEMS = 'client/src/assets/sprites/icons';
const OLD = 'art-src/ui-icons/old/r9';
const COPPER = [3, 1, 0];
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));

// body: a tapered tub, wider at the lip
const body = inPoly([[5.5, 11], [26.5, 11], [23.5, 28], [8.5, 28]]);
const base = inEllipse(16, 28, 7.6, 2.4);
const tub = or(body, base);
const hoop = (y0, y1) => and(tub, inRect(0, y0, 31, y1));
const inner = inEllipse(16, 12, 8.8, 3.5);

function bucket(full) {
  const parts = [
    // the handle: a thin rope arc from lip side to lip side, behind the bucket
    { m: or(inLine(6, 11, 7.5, 5, 1.8), inLine(7.5, 5, 11, 2.2, 1.8), inLine(11, 2.2, 21, 2.2, 1.8), inLine(21, 2.2, 24.5, 5, 1.8), inLine(24.5, 5, 26, 11, 1.8)), ramp: TAN, loW: 1 },
    { m: tub, ramp: WOOD, loW: 2 },
    { m: hoop(18, 21), ramp: COPPER, loW: 1 },
    { m: hoop(25, 27), ramp: COPPER, loW: 1 },
    // the lip: a pale wooden ring around the opening
    { m: inEllipse(16, 11.6, 10.8, 5), ramp: [2, 3, 4], shade: 'flat' },
    { m: inner, ramp: full ? [18, 17, 16] : [5, 6, 25], shade: 'flat', edge: 4 },
  ];
  return render(parts, (set) => {
    // stave seams, skipped where a hoop is
    for (const x of [11, 16, 21]) { for (let y = 22; y <= 24; y++) set(x, y, 5); set(x, 28, 5); }
    for (let y = 22; y <= 24; y++) set(8, y, 2);
    dots(set, 2, [[10, 28]]);
    dots(set, 11, [[9, 19], [9, 26]]);
    const put = (pts, c) => pts.forEach(([x, y]) => { if (inner(x, y)) set(x, y, c); });
    if (full) {
      put([[11, 11], [12, 10], [13, 10], [14, 10], [19, 12], [20, 12], [21, 13]], 18);
      put([[12, 11], [13, 11], [17, 11], [18, 11], [11, 12]], 19);
      put([[14, 14], [15, 14], [16, 14], [17, 14], [12, 13], [20, 13]], 16);
    } else {
      put([[12, 11], [13, 11], [14, 11], [19, 13], [20, 13], [15, 14], [16, 14]], 6);
    }
  });
}

fs.mkdirSync(OLD, { recursive: true });
for (const [name, full] of [['bucket', false], ['bucket_full', true]]) {
  const f = path.join(ITEMS, `${name}.png`);
  if (fs.existsSync(f) && !fs.existsSync(path.join(OLD, `${name}.png`))) fs.copyFileSync(f, path.join(OLD, `${name}.png`));
  fs.writeFileSync(f, PNG.sync.write(toPng(recentre(bucket(full)))));
  console.log('wrote', f);
}
