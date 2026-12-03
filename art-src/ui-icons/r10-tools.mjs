// R10 (GP3-5, 3 Dec): the missing TOOL icons in the approved icon family (family.mjs): copper + iron pickaxe, copper + iron axe, the wide hoe
// (items, client/src/assets/sprites/icons) and the camera for the photo-mode Menu tile (client/src/assets/ui/icons/camera.png).
// Same shapes as the steel pickaxe / axe of gear.mjs (a smaller, plainer head: one metal ramp, no gold rivet on copper), so a tier reads as the same tool in another metal.
// Run from the repo root:  node art-src/ui-icons/r10-tools.mjs   (old PNGs, if any, go to art-src/ui-icons/old/r10/)
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, render, toPng, recentre, WOOD, GOLD, STEEL, GLASS } from './family.mjs';

const ITEMS = 'client/src/assets/sprites/icons';
const UI = 'client/src/assets/ui/icons';
const OLD = 'art-src/ui-icons/old/r10';
const COPPER = [3, 1, 0], IRON = [20, 21, 22], DIRON = [21, 22, 23], WHITE = 19, RED = [29, 8, 7];

const R = Math.SQRT1_2;
const frame = (ox, oy) => (a, b) => [ox + a * R + b * R, oy - a * R + b * R];
const poly = (f, pts) => inPoly(pts.map(([a, b]) => f(a, b)));
const seg = (f, a0, b0, a1, b1, w) => inLine(...f(a0, b0), ...f(a1, b1), w);
const disc = (f, a, b, r) => inEllipse(...f(a, b), r, r);

function pickaxe(metal, rivet) {
  const f = frame(4, 28);
  return render([
    { m: seg(f, 2, 0, 27, 0, 4.4), ramp: WOOD, loW: 1 },
    { m: seg(f, 2, 0, 9, 0, 5), ramp: RED, loW: 1 },
    // a shorter, blunter curved head than the steel one
    { m: poly(f, [[15, -14], [22.5, -11], [27.5, -6.5], [30, 0], [27.5, 6.5], [22.5, 11], [15, 14], [19.5, 9], [23.5, 4], [24.5, 0], [23.5, -4], [19.5, -9]]), ramp: metal, loW: 2 },
    ...(rivet ? [{ m: disc(f, 26, 0, 2.2), ramp: GOLD, shade: 'flat' }] : [{ m: disc(f, 25.5, 0, 2.2), ramp: DIRON, shade: 'flat' }]),
  ], (set) => { for (const a of [4, 7]) for (let b = -1.5; b <= 1.5; b += 0.7) set(...f(a, b).map(Math.floor), 7); });
}

function axe(metal, socket) {
  const f = frame(5, 27);
  return render([
    { m: seg(f, 1, 0, 30, 0, 4.4), ramp: WOOD, loW: 1 },
    { m: seg(f, 1, 0, 8, 0, 5), ramp: RED, loW: 1 },
    // a smaller fan blade, no back spike
    { m: poly(f, [[25, 0], [24, -3], [26, -7.5], [23.5, -11], [19, -12.5], [14.5, -11], [12, -7.5], [17, -4], [17, 0]]), ramp: metal, loW: 3 },
    { m: seg(f, 19.5, 0, 26, 0, 5.2), ramp: socket, loW: 1 },
  ], (set) => {
    const edge = [[24, -8.5], [22.5, -10.4], [19, -11.6], [15.5, -10.6], [13.6, -8.2]];
    for (let i = 0; i < edge.length - 1; i++) for (let t = 0; t <= 1; t += 0.1) set(...f(edge[i][0] + (edge[i + 1][0] - edge[i][0]) * t, edge[i][1] + (edge[i + 1][1] - edge[i][1]) * t).map(Math.floor), WHITE);
    for (const a of [3, 6]) for (let b = -1.5; b <= 1.5; b += 0.7) set(...f(a, b).map(Math.floor), 7);
  });
}

// WIDE HOE: a long handle and a broad flat blade across its end, so it reads as "a row" (three notches on the cutting edge).
function wideHoe() {
  const f = frame(4, 28);
  return render([
    { m: seg(f, 2, 0, 24, 0, 4.2), ramp: WOOD, loW: 1 },
    { m: seg(f, 2, 0, 9, 0, 4.8), ramp: RED, loW: 1 },
    // the blade: wide across the swing, bent a little toward the handle
    { m: poly(f, [[21, -10], [31, -10], [33, -7], [33, 7], [31, 10], [21, 10], [19, 6], [19, -6]]), ramp: COPPER, loW: 3 },
    { m: seg(f, 17, 0, 24, 0, 5), ramp: DIRON, loW: 1 },
  ], (set) => {
    for (const b of [-7, 0, 7]) for (let t = 0; t <= 1.5; t += 0.5) set(...f(32, b + t - 0.7).map(Math.floor), WHITE);
  });
}

// CAMERA (photo mode tile): a chunky body, a top bump with a gold shutter, a big glass lens, a red dot.
function camera() {
  return render([
    { m: inRound(3, 9, 28, 26, 3), ramp: [20, 21, 22], loW: 2 },
    { m: inRound(9, 5, 17, 10, 1.5), ramp: [20, 21, 22], loW: 1 },
    { m: inRect(21, 6, 25, 9), ramp: GOLD, shade: 'flat' },
    { m: inEllipse(15.5, 17.5, 7.2, 7.2), ramp: [22, 23, 24], shade: 'flat' },
    { m: inEllipse(15.5, 17.5, 5, 5), ramp: GLASS, shade: 'sphere', c: [15.5, 17.5, 5, 5] },
    { m: inEllipse(24.5, 13, 1.4, 1.4), ramp: RED, shade: 'flat' },
  ], (set) => { for (const [x, y] of [[13, 15], [14, 14], [13, 16]]) set(x, y, WHITE); });
}

const targets = [
  [ITEMS, 'copper_pickaxe', () => pickaxe(COPPER, false)],
  [ITEMS, 'iron_pickaxe', () => pickaxe(IRON, false)],
  [ITEMS, 'copper_axe', () => axe(COPPER, DIRON)],
  [ITEMS, 'iron_axe', () => axe(IRON, DIRON)],
  [ITEMS, 'wide_hoe', wideHoe],
  [UI, 'camera', camera],
];
fs.mkdirSync(OLD, { recursive: true });
for (const [dir, name, fn] of targets) {
  const f = path.join(dir, `${name}.png`);
  if (fs.existsSync(f) && !fs.existsSync(path.join(OLD, `${name}.png`))) fs.copyFileSync(f, path.join(OLD, `${name}.png`));
  fs.writeFileSync(f, PNG.sync.write(toPng(recentre(fn()))));
  console.log('wrote', f);
}
void STEEL;
