// MIDWINTER LIGHTS icons (3 Dec): lantern string, stamp, pine bough, Pinewarm cider. Same family painter as r7-drinks.mjs.
// node art-src/ui-icons/midwinter.mjs [--live]   (repo root). Output art-src/ui-icons/midwinter/<id>.png; --live copies to client/src/assets/sprites/icons.
import fs from 'fs';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, render, toPng, recentre, WOOD_DK, WOOD, CREAM, GOLD, RED, GREEN } from './family.mjs';

const W = 19, DK_GREEN = [13, 14, 15], ORANGE = [10, 9, 1], BERRY = [29, 8, 7], GLASS = [19, 20, 21];
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));

// three lanterns hanging from a sagging cord: red, gold, green; each a cap, a glowing glass box and a foot
function lanternString() {
  const lamp = (cx, top, body) => [
    { m: inRound(cx - 1, top - 3, cx + 1, top, 1), ramp: WOOD_DK, loW: 1 },
    { m: inRound(cx - 4, top, cx + 4, top + 2, 1), ramp: WOOD_DK, loW: 1 },
    { m: inRound(cx - 3, top + 2, cx + 3, top + 10, 2), ramp: body, loW: 1 },
    { m: inRound(cx - 2, top + 10, cx + 2, top + 12, 1), ramp: WOOD_DK, loW: 1 },
  ];
  return render([
    { m: or(inLine(1, 8, 9, 13, 2), inLine(9, 13, 16, 14, 2), inLine(16, 14, 23, 13, 2), inLine(23, 13, 30, 8, 2)), ramp: WOOD, shade: 'flat' },
    ...lamp(5, 10, RED), ...lamp(16, 15, GOLD), ...lamp(27, 10, GREEN),
  ], (set) => {
    for (const [cx, top] of [[5, 10], [16, 15], [27, 10]]) { dots(set, W, [[cx - 1, top + 4], [cx - 1, top + 5]]); dots(set, 3, [[cx + 1, top + 7], [cx, top + 8]]); }
  });
}

// the stamp: a round wax seal, red, with a gold lantern pressed in and a ribbon tail
function stamp() {
  return render([
    { m: inPoly([[9, 22], [14, 22], [11, 31], [8, 28]]), ramp: [28, 27, 6], loW: 1 },
    { m: inPoly([[18, 22], [23, 22], [24, 28], [21, 31]]), ramp: [28, 27, 6], loW: 1 },
    { m: or(inEllipse(16, 14, 12.5, 12), inEllipse(16, 14, 11, 13)), ramp: RED, loW: 2 },
    { m: inEllipse(16, 14, 8.5, 8.5), ramp: [8, 7, 6], loW: 1, edge: 7 },
    { m: inRound(13, 9, 19, 11, 1), ramp: GOLD, loW: 1, edge: null },
    { m: inRound(12, 11, 20, 19, 2), ramp: GOLD, loW: 1, edge: null },
    { m: inRect(15, 12, 16, 17), ramp: CREAM, shade: 'flat', edge: null },
  ], (set) => { dots(set, W, [[8, 8], [9, 7], [10, 6]]); });
}

// pine bough: a diagonal woody stem with needle fans, two red berries, a pinch of snow
function pineBough() {
  const fan = (x0, y0, x1, y1) => inLine(x0, y0, x1, y1, 3.6);
  return render([
    { m: inLine(4, 28, 27, 5, 2.6), ramp: WOOD, loW: 1 },
    { m: or(fan(8, 24, 4, 14), fan(8, 24, 18, 27), fan(13, 19, 9, 9), fan(13, 19, 23, 23), fan(19, 13, 16, 4), fan(19, 13, 29, 17)), ramp: GREEN, loW: 1 },
    { m: or(fan(11, 21, 8, 14), fan(17, 15, 14, 8), fan(24, 9, 25, 3)), ramp: DK_GREEN, loW: 1 },
    { m: inEllipse(11, 26, 2.2, 2.2), ramp: BERRY, shade: 'sphere', c: [11, 26, 2.2, 2.2] },
    { m: inEllipse(22, 20, 2.2, 2.2), ramp: BERRY, shade: 'sphere', c: [22, 20, 2.2, 2.2] },
  ], (set) => { dots(set, W, [[5, 16], [6, 15], [12, 12], [13, 11], [18, 6], [19, 5], [26, 18]]); });
}

// Pinewarm cider: a squat glass beaker of warm orange cider, a cinnamon stick, a pine sprig
function cider() {
  return render([
    { m: inPoly([[6, 12], [24, 12], [22, 28], [8, 28]]), ramp: GLASS, loW: 1 },
    { m: inPoly([[8, 15], [22, 15], [20.5, 26], [9.5, 26]]), ramp: ORANGE, loW: 2, edge: null },
    { m: inLine(20, 4, 14, 20, 3), ramp: WOOD, loW: 1 },
    { m: or(inEllipse(10, 9, 4.5, 3), inEllipse(15, 7, 4.5, 3), inEllipse(6, 12, 3, 2.5)), ramp: GREEN, loW: 1 },
    { m: inEllipse(11, 12, 2, 2), ramp: BERRY, shade: 'sphere', c: [11, 12, 2, 2] },
  ], (set) => { dots(set, W, [[9, 17], [9, 18], [9, 19]]); dots(set, 9, [[18, 22], [14, 24], [16, 19]]); });
}

const ICONS = { midwinter_lantern_string: lanternString, midwinter_stamp_2026: stamp, pine_bough: pineBough, pinewarm_cider: cider };
const live = process.argv.includes('--live');
fs.mkdirSync('art-src/ui-icons/midwinter', { recursive: true });
for (const [id, fn] of Object.entries(ICONS)) {
  const buf = PNG.sync.write(toPng(recentre(fn())));
  fs.writeFileSync(`art-src/ui-icons/midwinter/${id}.png`, buf);
  if (live) fs.writeFileSync(`client/src/assets/sprites/icons/${id}.png`, buf);
}
console.log(live ? 'live' : 'drafts', Object.keys(ICONS).length);
