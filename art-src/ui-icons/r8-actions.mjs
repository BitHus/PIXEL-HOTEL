// R8 ACTION BUTTON ICONS (owner 2 Dec: Punch / Jump buttons have no icon). Family painter (family.mjs, R8 lit outline).
// node art-src/ui-icons/r8-actions.mjs [--live]   candidates -> art-src/ui-icons/r8/cand/<name>_<A|B>.png; --live copies the PICK to
// client/src/assets/ui/icons/<name>.png (punch, jump, dodge). Wiring is the coder's (HOOKS in NEWS / ICON-AUDIT R8).
import fs from 'fs';
import { PNG } from 'pngjs';
import { inEllipse, inRect, inRound, inPoly, inLine, or, and, not, render, toPng, recentre, WOOD, WOOD_DK } from './family.mjs';

const W = 19;
const SKIN = [30, 3, 31], GREENR = [12, 13, 14], SKY = [18, 17, 16], GOLDY = [11, 10, 9];
const dots = (set, c, pts) => pts.forEach(([x, y]) => set(x, y, c));
const post = (px, c, pts) => { for (const [x, y] of pts) if (px[y * 32 + x] === -1) px[y * 32 + x] = c; return px; };

// PUNCH: a chunky front-facing fist: four knuckles on top, the folded fingers, the thumb across the front, a cuff
function fist() {
  return render([
    { m: inRound(9, 25, 22, 30, 1.5), ramp: WOOD, loW: 1 }, // sleeve cuff
    { m: inRound(5, 9, 26, 26, 5), ramp: SKIN, loW: 2 }, // the hand
    ...[6, 11, 16, 21].map((x) => ({ m: inEllipse(x + 2.5, 9.5, 2.9, 2.9), ramp: SKIN, shade: 'sphere', c: [x + 1.5, 8.5, 3, 3] })), // knuckles
    { m: inRound(5, 16, 20, 21, 2.5), ramp: SKIN, loW: 1 }, // thumb across the front
  ], (set) => {
    for (const x of [11, 16, 21]) for (let y = 11; y <= 14; y++) set(x, y, 31); // finger gaps
    dots(set, W, [[7, 8], [8, 7], [12, 7], [17, 7]]);
    dots(set, 31, [[17, 19], [18, 19]]); // thumbnail edge
  });
}
const fistBurst = () => post(post(fist(), 11, [[27, 3], [28, 2], [29, 1], [30, 6], [31, 6], [26, 1], [3, 3], [2, 2]]), 10, [[28, 5], [29, 5], [27, 2]]);

// JUMP: A = a fat up arrow over a dust puff; B = a boot lifting off with an up chevron above
function upArrow() {
  return render([
    { m: or(inEllipse(9, 28, 5, 2.4), inEllipse(16, 27.5, 5.5, 3), inEllipse(23, 28, 5, 2.4)), ramp: [20, 21, 22], loW: 1 }, // dust puff
    { m: or(inPoly([[16, 2], [28, 14], [21, 14], [21, 23], [11, 23], [11, 14], [4, 14]])), ramp: GREENR, loW: 2 },
  ], (set) => dots(set, W, [[15, 4], [14, 5], [13, 6], [12, 7]]));
}
function bootJump() {
  return render([
    { m: or(inRound(10, 13, 19, 26, 2), inRound(10, 20, 27, 26, 2.5)), ramp: WOOD, loW: 2 }, // boot
    { m: inRect(10, 26, 27, 28), ramp: WOOD_DK, shade: 'flat' }, // sole
    { m: inRound(9, 12, 20, 15, 1), ramp: WOOD_DK, loW: 1 }, // cuff
    { m: or(inLine(9, 8, 15, 3, 3.2), inLine(15, 3, 21, 8, 3.2)), ramp: GREENR, loW: 1 }, // chevron
  ], (set) => { dots(set, W, [[12, 17], [12, 18], [13, 21]]); });
}
const bootJumpLines = () => post(bootJump(), 20, [[4, 29], [5, 29], [6, 29], [3, 26], [4, 26], [29, 29], [30, 29]]);

// DODGE: A = a curled roll arrow (3/4 ring + head); B = a sideways boot dash with speed lines
function rollArrow() {
  const ring = and(inEllipse(16, 17, 12, 12), not(inEllipse(16, 17, 6.5, 6.5)), not(inPoly([[16, 17], [31, 2], [31, 17]])));
  return render([
    { m: ring, ramp: SKY, loW: 2 },
    { m: inPoly([[19, 1], [30, 11], [18, 14]]), ramp: SKY, loW: 1 },
  ], (set) => dots(set, W, [[8, 10], [7, 12], [9, 8], [6, 14]]));
}
function dashBoot() {
  const px = render([
    { m: or(inRound(14, 8, 23, 22, 2), inRound(14, 16, 30, 22, 2.5)), ramp: WOOD, loW: 2 },
    { m: inRect(14, 22, 30, 24), ramp: WOOD_DK, shade: 'flat' },
    { m: inRound(13, 7, 24, 10, 1), ramp: WOOD_DK, loW: 1 },
    { m: or(inRound(1, 10, 10, 12, 1), inRound(3, 15, 11, 17, 1), inRound(1, 20, 10, 22, 1)), ramp: SKY, loW: 1 },
  ], (set) => dots(set, W, [[16, 12], [16, 13], [17, 17]]));
  return px;
}

export const CAND = { punch_A: fist, punch_B: fistBurst, jump_A: upArrow, jump_B: bootJumpLines, dodge_A: rollArrow, dodge_B: dashBoot };
export const PICK = { punch: 'punch_A', jump: 'jump_A', dodge: 'dodge_A' };

const live = process.argv.includes('--live');
fs.mkdirSync('art-src/ui-icons/r8/cand', { recursive: true });
const png = (px) => PNG.sync.write(toPng(recentre(px)));
for (const [n, fn] of Object.entries(CAND)) fs.writeFileSync(`art-src/ui-icons/r8/cand/${n}.png`, png(fn()));
if (live) for (const [name, c] of Object.entries(PICK)) fs.writeFileSync(`client/src/assets/ui/icons/${name}.png`, png(CAND[c]()));
console.log(live ? 'live' : 'candidates', Object.keys(CAND).length);
