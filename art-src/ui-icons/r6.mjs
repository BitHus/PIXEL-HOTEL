// ROUND 6 tool icons (owner 2 Dec: "the pickaxe looks like a scythe"). node art-src/ui-icons/r6.mjs [--live]   (repo root)
// The R5 pick head was a thin horizontal crescent that did not even touch the handle: it read as a sickle. R6 = a classic mining pick:
// a straight thick wood haft bottom-left -> top-right and ONE symmetric iron head ACROSS its top end (along the other diagonal),
// thick in the middle, two pointed ends curving gently back toward the grip, the haft poking through the eye. Same family painter
// (family.mjs) and the same handle/grip as the R5 build mallet the owner likes. Candidates A/B/C -> art-src/ui-icons/r6/cand/,
// the winner -> art-src/ui-icons/r6/<name>.png; --live copies to the game (old PNGs first to art-src/ui-icons/old/r6/, never overwritten).
import fs from 'fs';
import { PNG } from 'pngjs';
import { inEllipse, inPoly, inLine, render, toPng, recentre, WOOD, STEEL, GOLD } from './family.mjs';

const IRON = [20, 21, 22], DIRON = [21, 22, 23], GRIP = [4, 5, 5], RED = [29, 8, 7], W = 19;
const R = Math.SQRT1_2;
// diagonal frame: a = along the haft (bottom-left -> top-right), b = across (positive = down-right)
const frame = (ox, oy) => (a, b) => [ox + a * R + b * R, oy - a * R + b * R];
const seg = (f, a0, b0, a1, b1, w) => inLine(...f(a0, b0), ...f(a1, b1), w);
const disc = (f, a, b, r) => inEllipse(...f(a, b), r, r);

// the pick head as a polygon in the frame: centre line a = a0 - droop * (b/L)^2, half thickness T * (1 - |b/L|^p), points at b = +-L
function headPoly(f, { a0, L, T, droop, p = 1.5, tip = 0.35 }) {
  const top = [], bot = [];
  for (let i = 0; i <= 40; i++) {
    const b = -L + (2 * L * i) / 40, t = Math.abs(b / L), c = a0 - droop * t * t, h = Math.max(tip, T * (1 - t ** p));
    top.push(f(c + h, b)); bot.push(f(c - h, b));
  }
  return inPoly([...top, ...bot.reverse()]);
}

function pick({ ox = 5, oy = 27, hand = 26, a0 = 22, L = 13, T = 3.2, droop = 4.5, p = 1.5, collar = false, eye = false, ferrule = false, head = IRON, grip = GRIP, rivet = false, hw = 5 }) {
  const f = frame(ox, oy);
  const parts = [
    { m: seg(f, 1, 0, hand, 0, hw), ramp: WOOD, loW: 1 },
    { m: seg(f, 1.5, 0, 7, 0, hw + 0.8), ramp: grip, loW: 1 },
    { m: headPoly(f, { a0, L, T, droop, p }), ramp: head, loW: 2 },
  ];
  if (collar) parts.push({ m: seg(f, a0, -3.2, a0, 3.2, 5.6), ramp: [22, 23, 23], loW: 1 });
  if (ferrule) parts.push({ m: seg(f, a0 - T - 2.2, 0, a0 - T, 0, hw + 1), ramp: DIRON, loW: 1 });
  if (eye) parts.push({ m: seg(f, hand - 1.2, 0, hand, 0, hw), ramp: WOOD, loW: 1 });
  if (rivet) parts.push({ m: disc(f, a0, 0, 1.7), ramp: GOLD, shade: 'flat' });
  return render(parts, (set) => {
    // a bright glint along the upper-left half of the head's top edge
    for (let b = -L + 3; b <= -1.5; b += 0.5) { const t = Math.abs(b / L); set(...f(a0 - droop * t * t + T * (1 - t ** p) - 1.2, b).map(Math.floor), W); }
  });
}

export const CAND = {
  A: () => pick({ ox: 4, oy: 28, hand: 25, a0: 23, L: 14, T: 3, droop: 4, p: 3 }),
  B: () => pick({ ox: 4, oy: 28, hand: 25, a0: 23, L: 14, T: 3.4, droop: 5.5, p: 2.5 }),
  C: () => pick({ ox: 4, oy: 28, hand: 27.6, a0: 23, L: 14, T: 3.4, droop: 5.5, p: 2.5, eye: true, ferrule: true }),
};

export const UI = { pickaxe: () => CAND.C() };
export const ITEMS = {
  // the forged steel pick: same silhouette, brighter steel, red leather wrap, gold rivet in the eye
  steel_pickaxe: () => pick({ ox: 4, oy: 28, hand: 27.6, a0: 23, L: 14, T: 3.4, droop: 5.5, p: 2.5, eye: true, ferrule: true, head: STEEL, grip: RED }),
};

const live = process.argv.includes('--live');
const OUT = 'art-src/ui-icons/r6';
fs.mkdirSync(`${OUT}/cand`, { recursive: true });
const png = (px) => PNG.sync.write(toPng(recentre(px)));
for (const [n, fn] of Object.entries(CAND)) fs.writeFileSync(`${OUT}/cand/pickaxe_${n}.png`, png(fn()));
const write = (name, px, dst, oldDir) => {
  const buf = png(px);
  fs.writeFileSync(`${OUT}/${name}.png`, buf);
  if (!live) return;
  fs.mkdirSync(oldDir, { recursive: true });
  const old = `${oldDir}/${name}.png`;
  if (fs.existsSync(dst) && !fs.existsSync(old)) fs.copyFileSync(dst, old);
  fs.writeFileSync(dst, buf);
};
for (const [n, fn] of Object.entries(UI)) write(n, fn(), `client/src/assets/ui/icons/${n}.png`, 'art-src/ui-icons/old/r6');
for (const [n, fn] of Object.entries(ITEMS)) write(n, fn(), `client/src/assets/sprites/icons/${n}.png`, 'art-src/ui-icons/old/r6/items');
console.log(live ? 'live' : 'drafts', Object.keys(UI).length + Object.keys(ITEMS).length);
