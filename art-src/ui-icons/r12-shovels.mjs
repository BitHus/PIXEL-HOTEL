// R12 (WG10, 3 Dec): the forged SHOVELS (copper, iron, steel) in the approved icon family (family.mjs), drawn in code (no PixelLab).
// Same diagonal frame and wood/red-grip handle as the r10 pickaxe and axe, so the three tools read as one set: a D-grip at the bottom end,
// a straight shaft, a spade blade at the top with a pointed tip and a ridge down its middle. Steel gets a gold collar like the steel tools.
// Run from the repo root:  node art-src/ui-icons/r12-shovels.mjs   (old PNGs, if any, go to art-src/ui-icons/old/r12/)
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { inEllipse, inLine, inPoly, render, toPng, recentre, WOOD, GOLD, STEEL } from './family.mjs';

const ITEMS = 'client/src/assets/sprites/icons';
const OLD = 'art-src/ui-icons/old/r12';
const COPPER = [3, 1, 0], IRON = [20, 21, 22], DIRON = [21, 22, 23], WHITE = 19, RED = [29, 8, 7];

const R = Math.SQRT1_2;
const frame = (ox, oy) => (a, b) => [ox + a * R + b * R, oy - a * R + b * R];
const poly = (f, pts) => inPoly(pts.map(([a, b]) => f(a, b)));
const seg = (f, a0, b0, a1, b1, w) => inLine(...f(a0, b0), ...f(a1, b1), w);

function shovel(metal, collar) {
  const f = frame(5, 27);
  return render([
    // D-grip: a short cross bar at the end of the shaft
    { m: seg(f, 1, -3.2, 1, 3.2, 3.2), ramp: RED, loW: 1 },
    { m: seg(f, 1, 0, 20, 0, 4), ramp: WOOD, loW: 1 },
    { m: seg(f, 2, 0, 8, 0, 4.6), ramp: RED, loW: 1 },
    // the spade blade: straight shoulders, sides tapering to a point
    { m: poly(f, [[19, -6.5], [27, -6], [32, -2.5], [34, 0], [32, 2.5], [27, 6], [19, 6.5], [20.5, 0]]), ramp: metal, loW: 3 },
    { m: seg(f, 16.5, 0, 21, 0, 4.4), ramp: collar, loW: 1 },
  ], (set) => {
    // a bright ridge down the blade
    for (let a = 22; a <= 31; a += 0.5) set(...f(a, -0.6).map(Math.floor), WHITE);
  });
}

const targets = [
  ['copper_shovel', () => shovel(COPPER, DIRON)],
  ['iron_shovel', () => shovel(IRON, DIRON)],
  ['steel_shovel', () => shovel(STEEL, GOLD)],
];
fs.mkdirSync(OLD, { recursive: true });
for (const [name, fn] of targets) {
  const f = path.join(ITEMS, `${name}.png`);
  if (fs.existsSync(f) && !fs.existsSync(path.join(OLD, `${name}.png`))) fs.copyFileSync(f, path.join(OLD, `${name}.png`));
  fs.writeFileSync(f, PNG.sync.write(toPng(recentre(fn()))));
  console.log('wrote', f);
}
void inEllipse;
