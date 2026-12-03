// MIDWINTER TICKET + 5 STALL PIECES icons (artist 3 Dec): family painter (family.mjs), no PixelLab.
// node art-src/ui-icons/midwinter-pieces.mjs [--live]   (repo root). Drafts in art-src/ui-icons/midwinter/, --live copies to client/src/assets/sprites/icons.
import fs from 'fs';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, render, toPng, recentre, WOOD_DK, WOOD, CREAM, GOLD, RED, GREEN } from './family.mjs';

const W = 19, DK_GREEN = [13, 14, 15], BERRY = [29, 8, 7], GLASS = [19, 20, 21], FROST = [19, 17, 18], NAVY = [17, 16, 25];
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));

// ticket: a cream paper slip with a notched side, a brass edge band and a tiny lantern stamped on it
function ticket() {
  return render([
    { m: inRound(2, 7, 29, 25, 2), ramp: CREAM, loW: 1 },
    { m: inRect(2, 8, 8, 24), ramp: RED, shade: 'flat', edge: null },
    { m: inRect(9, 8, 9, 24), ramp: GOLD, shade: 'flat', edge: null },
    { m: inRound(14, 11, 24, 12, 0), ramp: WOOD_DK, shade: 'flat', edge: null },
    { m: inRound(17, 13, 21, 14, 0), ramp: WOOD_DK, shade: 'flat', edge: null },
    { m: inRound(15, 14, 23, 22, 2), ramp: GOLD, loW: 1, edge: null },
    { m: inRect(18, 16, 19, 20), ramp: CREAM, shade: 'flat', edge: null },
  ], (set) => { dots(set, W, [[4, 10], [4, 11]]); dots(set, 6, [[26, 9], [26, 23]]); });
}

// candle stand: a dark wood base and stem, a cream candle with a flame
function candleStand() {
  return render([
    { m: inRound(8, 26, 23, 29, 1), ramp: WOOD_DK, loW: 1 },
    { m: inRect(14, 14, 17, 26), ramp: WOOD_DK, loW: 1 },
    { m: inRound(10, 13, 21, 15, 1), ramp: WOOD, loW: 1 },
    { m: inRound(12, 6, 19, 13, 1), ramp: CREAM, loW: 1 },
    { m: inEllipse(15.5, 3.5, 2, 3), ramp: GOLD, shade: 'flat', edge: null },
  ], (set) => { dots(set, 11, [[15, 3], [15, 4]]); dots(set, W, [[13, 8], [13, 9]]); });
}

// pine sprig bundle: three fan sprigs tied with a red ribbon, a berry
function sprigs() {
  const fan = (x0, y0, x1, y1) => inLine(x0, y0, x1, y1, 4);
  return render([
    { m: or(fan(16, 26, 6, 6), fan(16, 26, 16, 4), fan(16, 26, 26, 6)), ramp: GREEN, loW: 1 },
    { m: or(fan(16, 26, 9, 12), fan(16, 26, 23, 12)), ramp: DK_GREEN, loW: 1 },
    { m: inRound(11, 21, 21, 24, 1), ramp: RED, loW: 1 },
    { m: inEllipse(16, 10, 2.2, 2.2), ramp: BERRY, shade: 'sphere', c: [16, 10, 2.2, 2.2] },
  ], (set) => { dots(set, W, [[6, 9], [16, 5], [26, 9]]); });
}

// snowberry pot: a clay pot, a green bush, white berries with a snow cap
function snowberryPot() {
  return render([
    { m: inPoly([[8, 19], [24, 19], [22, 29], [10, 29]]), ramp: [1, 0, 6], loW: 1 },
    { m: inRound(7, 17, 25, 20, 1), ramp: [1, 0, 6], loW: 1 },
    { m: or(inEllipse(11, 13, 5, 4.5), inEllipse(21, 13, 5, 4.5), inEllipse(16, 9, 6, 5)), ramp: GREEN, loW: 1 },
    ...[[11, 11], [20, 9], [16, 14], [23, 14]].map(([x, y]) => ({ m: inEllipse(x, y, 2, 2), ramp: FROST, shade: 'sphere', c: [x, y, 2, 2] })),
  ], (set) => { dots(set, W, [[11, 10], [20, 8], [16, 13]]); });
}

// banner: a navy pennant hanging from a wood rod, a gold lantern, swallow tail
function banner() {
  return render([
    { m: inRound(3, 3, 28, 6, 1), ramp: WOOD, loW: 1 },
    { m: inPoly([[6, 6], [25, 6], [25, 28], [15.5, 23], [6, 28]]), ramp: NAVY, loW: 1 },
    { m: inRound(12, 10, 19, 11, 0), ramp: GOLD, shade: 'flat', edge: null },
    { m: inRound(11, 12, 20, 19, 2), ramp: GOLD, loW: 1, edge: null },
    { m: inRect(15, 13, 16, 17), ramp: CREAM, shade: 'flat', edge: null },
  ], (set) => { dots(set, 16, [[7, 8], [7, 9]]); });
}

// frost lantern post: a dark wood post, a cyan-frosted glowing lantern box on top, a cap
function lanternPost() {
  return render([
    { m: inRound(10, 27, 21, 29, 1), ramp: WOOD_DK, loW: 1 },
    { m: inRect(14, 15, 17, 27), ramp: WOOD_DK, loW: 1 },
    { m: inRound(9, 3, 22, 6, 1), ramp: WOOD_DK, loW: 1 },
    { m: inRound(10, 6, 21, 16, 2), ramp: GLASS, loW: 1 },
    { m: inRound(12, 8, 19, 14, 2), ramp: GOLD, loW: 1, edge: null },
    { m: inRound(9, 15, 22, 17, 1), ramp: WOOD_DK, loW: 1 },
  ], (set) => { dots(set, W, [[11, 8], [11, 9], [12, 7]]); });
}

const ICONS = { midwinter_ticket: ticket, midwinter_candle_stand: candleStand, midwinter_pine_sprigs: sprigs, midwinter_snowberry_pot: snowberryPot, midwinter_banner: banner, midwinter_lantern_post: lanternPost };
const live = process.argv.includes('--live');
fs.mkdirSync('art-src/ui-icons/midwinter', { recursive: true });
for (const [id, fn] of Object.entries(ICONS)) {
  const buf = PNG.sync.write(toPng(recentre(fn())));
  fs.writeFileSync(`art-src/ui-icons/midwinter/${id}.png`, buf);
  if (live) fs.writeFileSync(`client/src/assets/sprites/icons/${id}.png`, buf);
}
console.log(live ? 'live' : 'drafts', Object.keys(ICONS).length);
