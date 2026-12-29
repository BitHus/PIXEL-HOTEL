// WALLS TO CHOOSE FROM (29 Dec, round 2): three new directions for the bone wall and the copper wall. A trial only: nothing in the game uses this file.
// e2e/tools/style-choice.mjs lays them in the running game on the real wall material. The picked ones move to room/stylePaints.ts and shell/styleDress.ts,
// then this file goes. A sheet is 384 px = 8 units, 48 px a unit; its last row is the floor line. A wall is 2.14 units (103 px) high under its plate,
// its windows stand from 1.0 to 1.9 (px 48 to 91): what matters stands under them.
import { PAT } from '../nature/paint3d.ts';
import { softNoise, tileHash } from '../fx/surfaceTiles.ts';
import { lime, list, mix, mod, type Paint, pick, type RGB, rgb, Sheet, slab, top } from '../room/stylePaints.ts';
import type { DressPart } from '../room/shell/styleDress.ts';
import { tone } from '../room/shell/tones.ts';

// ---- BONE ---- In a real ossuary the long bones lie with their round ends out, stacked like logs, and a row of skulls lies between two courses of them.
const OLD = list('#fbf1d9 #f3e6ca #fff7e4 #ecdfc3');
const HOLE = rgb('#3a3038');
/** Light on a ball: nx, ny (-1..1, ny up) to a shade in four steps, so it stays pixel work. */
const ball = (nx: number, ny: number): number => {
  const l = -nx * 0.55 + ny * 0.7 + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * 0.45;
  return l > 0.72 ? 1.14 : l > 0.3 ? 1 : l > -0.05 ? 0.84 : 0.64;
};
/** One skull, 2 r wide and about 2.2 r high, its teeth on height y0. */
function skull(s: Sheet, cx: number, y0: number, r: number, c: RGB): void {
  for (let y = 0; y <= r * 2.25; y++) for (let x = -Math.ceil(r); x <= r; x++) {
    const [nx, ny] = [x / r, (y - r * 1.3) / (r * 0.95)];
    const dome = nx * nx + ny * ny <= 1;
    const cheek = y > r * 0.45 && y < r * 1.1 && Math.abs(nx) < 0.86;
    const jaw = y <= r * 0.6 && Math.abs(nx) < 0.56;
    if (!dome && !cheek && !jaw) continue;
    const [ex, ey] = [(Math.abs(nx) - 0.42) / 0.29, (y - r * 1.05) / (r * 0.31)];
    const nose = Math.abs(nx) < 0.16 * (1 - (y - r * 0.55) / (r * 0.34)) && y > r * 0.52 && y < r * 0.86;
    if (ex * ex + ey * ey <= 1 || nose) { s.put(cx + x, top(s.n, y0 + y), HOLE, ey > 0.35 && !nose ? 0.75 : 1); continue; }
    const teeth = jaw && y < r * 0.36;
    s.put(cx + x, top(s.n, y0 + y), c, teeth ? (y === 0 ? 0.6 : mod(x + 40, 4) === 0 ? 0.62 : 0.98) : jaw && y < r * 0.45 ? 0.72 : ball(nx * 0.95, Math.max(-0.9, ny)));
  }
}
/** The round end of a long bone (two knuckles and the dip between them), r = its half width. */
function knuckle(s: Sheet, cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const side = x < 0 ? -1 : 1;
    const [nx, ny] = [(x - side * r * 0.4) / (r * 0.6), y / (r * 0.86)];
    if (nx * nx + ny * ny > 1) continue;
    s.put(cx + x, top(s.n, cy + y), c, x === 0 && Math.abs(y) < r * 0.7 ? 0.7 : ball(nx * 0.9, ny * 0.9));
  }
}
/** A course of bone ends, `r` half wide, its middle on height cy. */
function course(s: Sheet, cy: number, r: number, shift: number, seed: number): void {
  const count = Math.round(s.n / (r * 2 + 1));
  for (let i = 0; i < count; i++) knuckle(s, Math.round(((i + shift) * s.n) / count), cy + (tileHash(i, cy, seed) > 0.7 ? 1 : 0), r, pick(OLD, i, cy, seed + 1));
}
const PALE = '#dcd6cd';
const boneA: Paint = (g, _r, _c, n) => {
  // The catacomb: a chest-high stack of bone ends with a row of big skulls laid in it, capped with stone; the wall above it is quiet lime.
  const s = new Sheet(n);
  lime(s, rgb(PALE), 0, 12, 0.03);
  for (let h = 0; h < 46; h++) for (let x = 0; x < n; x++) s.put(x, top(n, h), HOLE);
  course(s, 9, 6, 0, 3);
  course(s, 40, 6, 0.5, 4);
  const count = Math.round(n / 24);
  for (let i = 0; i < count; i++) skull(s, i * 24 + 12, 14 + (tileHash(i, 5) > 0.6 ? 1 : 0), 10, pick(OLD, i, 6));
  s.draw(g);
};
const boneB: Paint = (g, _r, _c, n) => {
  // Bone panelling: long bones set upright side by side, a knee high to a man of stone, knuckles up and down; quiet lime over the rail.
  const s = new Sheet(n);
  lime(s, rgb(PALE), 0, 12, 0.03);
  for (let h = 0; h < 46; h++) for (let x = 0; x < n; x++) s.put(x, top(n, h), HOLE);
  for (let i = 0; i < n / 16; i++) {
    const c = pick(OLD, i, 8);
    for (let h = 5; h < 45; h++) for (let x = -7; x <= 7; x++) {
      const end = Math.min(h - 5, 44 - h);
      const half = end < 9 ? 0 : 3.6 + Math.max(0, 14 - end) * 0.35;
      if (half && Math.abs(x) <= half) s.put(i * 16 + 8 + x, top(n, h), c, x < -half + 1.6 ? 1.12 : x > half - 1.6 ? 0.66 : x > 1 ? 0.86 : 1);
    }
    for (const up of [0, 1]) for (let y = -5; y <= 5; y++) for (let x = -7; x <= 7; x++) {
      const [nx, ny] = [(Math.abs(x) - 3.3) / 4, y / 5.4];
      if (nx * nx + ny * ny <= 1) s.put(i * 16 + 8 + x, top(n, (up ? 39 : 10) + y), c, Math.abs(x) < 1 && (up ? y > 1 : y < -1) ? 0.62 : ball(x / 8, ny * 0.9));
    }
  }
  s.draw(g);
};
const boneC: Paint = (g, _r, _c, n) => {
  // Built in: big cool blocks from floor to beam, and here and there a hollow in the wall with one large old skull that looks into the room.
  const s = new Sheet(n, rgb('#8d8a96'));
  const stone = list('#c3c2ca #cbcad0 #bab9c4 #c6bfc4');
  const [H, W] = [34, 64];
  for (let r = 0; r < 4; r++) for (let i = 0; i < n / W; i++) {
    const [x0, h0] = [i * W + (r % 2) * (W / 2), r * H + 3];
    slab(s, x0 + 1, top(n, h0 + H - 2), W - 2, H - 2, pick(stone, i, r, 9), i + r * 9 + 2000, { round: 3, rough: 1.2, cloud: 0.03, rim: 0.12 });
    if (r !== 0 || i % 2) continue;
    const cx = x0 + W / 2;
    for (let y = 0; y <= 29; y++) for (let x = -19; x <= 19; x++) {
      const arch = (k: number): boolean => Math.abs(x) <= k && (y <= 11 || (x / k) ** 2 + ((y - 11) / (k * 0.98)) ** 2 <= 1);
      if (arch(17)) s.put(cx + x, top(n, h0 + 1 + y), HOLE, y < 3 ? 1.35 : x < -12 || y > 24 ? 0.7 : 0.95);
      else if (arch(19)) s.put(cx + x, top(n, h0 + 1 + y), stone[0]!, x < 0 ? 0.72 : 1.18);
    }
    skull(s, cx, h0 + 3, 11, OLD[(i / 2) % 4]!);
  }
  s.draw(g);
};

// ---- COPPER ---- What makes copper read: clear sheets with an edge, rivets, and a big soft light that lies differently on every sheet. No stripes.
const [CU_DEEP, CU, CU_LIT, CU_HOT] = list('#bd6746 #ef9f75 #ffc79f #ffe0c2') as [RGB, RGB, RGB, RGB];
/** Copper in light t: 0 deep to 1 bright, in soft steps. */
const cu = (t: number): RGB => {
  const k = Math.round(Math.max(0, Math.min(1, t)) * 9) / 9;
  return k < 0.5 ? mix(CU_DEEP, CU, k * 2) : k < 0.9 ? mix(CU, CU_LIT, (k - 0.5) * 2.3) : CU_HOT;
};
/** A domed rivet: a bright head, one thin shade under it. */
function rivet(s: Sheet, x: number, h: number): void {
  const y = top(s.n, h);
  for (let b = -2; b <= 3; b++) for (let a = -2; a <= 3; a++) if ((a - 1) ** 2 + (b - 1) ** 2 <= 5) s.put(x + a, y + b, CU_DEEP, 0.9);
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b <= 5) s.put(x + a, y + b, a + b < 0 ? CU_HOT : a + b > 2 ? CU : CU_LIT);
}
/** One sheet (left x0, foot h0): a soft light lies slanting over it, elsewhere on each; `edge` px of rolled rim. */
function sheet(s: Sheet, x0: number, h0: number, w: number, h: number, id: number, edge: number, base = 0.46): void {
  const at = 0.2 + tileHash(id, 51) * 0.6; // where the light lies
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x, y, h - 1 - y);
    const [lit, dark] = [x === e || h - 1 - y === e, w - 1 - x === e || y === e];
    const d = Math.abs((x / w) * 0.6 + (y / h) * 0.4 - at);
    const t = base + (tileHash(id, 52) - 0.5) * 0.14 + (d < 0.03 && tileHash(id, 54) > 0.5 ? 0.5 : d < 0.09 ? 0.32 : d < 0.18 ? 0.14 : d > 0.4 ? -0.16 : 0) + (softNoise(mod(x0 + x, s.n), mod(h0 + y, s.n), s.n, s.n, 16, 53) - 0.5) * 0.08;
    s.put(x0 + x, top(s.n, h0 + y), cu(e < edge ? (dark && !lit ? 0.12 : 0.78) : t));
  }
}
const copperA: Paint = (g, _r, _c, n) => {
  // Panelled copper, as on an old bay window: every sheet pressed into a raised frame round a sunken field, big enough to see across a room.
  const s = new Sheet(n, rgb('#6e3a2c'));
  for (let i = 0; i < n / 48; i++) for (const [h0, h, r] of [[4, 40, 0], [46, 56, 1], [102, 40, 2]] as const) {
    const [x0, id] = [i * 48, i * 3 + r];
    sheet(s, x0 + 1, h0, 46, h, id + 60, 2);
    const [a, b] = [x0 + 9, h0 + 8]; // the sunken field: its shade and light the other way round
    for (let y = -2; y < h - 14; y++) for (let x = -2; x < 32; x++) {
      const e = Math.min(x, 29 - x, y, h - 17 - y);
      if (e < 0) s.put(a + x, top(n, b + y), cu(x === -2 + (e + 2) || h - 17 - y === e ? 0.1 : 0.95));
    }
    sheet(s, a, b, 30, h - 16, id + 160, 0, 0.38);
    for (const x of [5, 42]) for (const y of [5, h - 5]) rivet(s, x0 + x, h0 + y);
  }
  s.draw(g);
};
const copperB: Paint = (g, _r, _c, n) => {
  // Riveted plates, like the belly of a great brewing kettle: broad plates that lap over each other, a row of fat rivets along every lap.
  const s = new Sheet(n);
  for (let r = 3; r >= 0; r--) for (let i = 0; i < 4; i++) {
    const [x0, h0] = [i * 96 + (r % 2) * 48, r * 34 + 4];
    sheet(s, x0, h0, 96, 34, i + r * 7 + 300, 1);
    for (let x = 0; x < 96; x++) for (const [d, k] of [[33, 0.66], [32, 0.82]] as const) s.mul(x0 + x, top(n, h0 + d), k); // the shadow of the plate above
    for (let x = 8; x < 96; x += 16) rivet(s, x0 + x, h0 + 5);
    for (const y of [16, 26]) rivet(s, x0 + 5, h0 + y);
  }
  s.draw(g);
};
const copperC: Paint = (g, _r, _c, n) => {
  // Weathered copper: big square sheets gone sea-green, still brown along their seams, over a foot of riveted bare copper.
  const s = new Sheet(n);
  const [deep, sea, pale] = list('#82c0b0 #98d3c2 #aee2d1') as [RGB, RGB, RGB];
  for (let r = 0; r < 3; r++) for (let i = 0; i < n / 48; i++) {
    const [x0, h0, id] = [i * 48, r * 48 + 45, i + r * 11];
    const own = (tileHash(id, 71) - 0.5) * 0.4;
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const v = softNoise(mod(x0 + x, n), mod(h0 + y, n), n, n, 32, 72) * 0.7 + softNoise(mod(x0 + x, n), mod(h0 + y, n), n, n, 8, 73) * 0.3 + own;
      const e = Math.min(x, 47 - x, y, 47 - y);
      const worn = e < 2.5 + (softNoise(mod(x0 + x, n), mod(h0 + y, n), n, n, 8, 74) - 0.35) * 9;
      const c = e === 0 ? rgb('#5b4238') : worn ? mix(CU_DEEP, CU, v * 0.8) : v > 0.62 ? pale : v < 0.36 ? deep : sea;
      s.put(x0 + x, top(n, h0 + y), c, e === 1 ? (x === 1 || y === 46 ? 1.16 : 0.84) : 1);
    }
  }
  for (let i = 0; i < 4; i++) {
    sheet(s, i * 96, 4, 96, 40, i + 400, 1);
    for (let x = 8; x < 96; x += 16) rivet(s, i * 96 + x, 37);
  }
  s.draw(g);
};

/** Per wall style: its three variants. */
export const TRIALS: Record<string, readonly Paint[]> = { bone_wall: [boneA, boneB, boneC], copper_panels: [copperA, copperB, copperC] };
/** How it takes the light: [roughness, metalness]. Without a line: matt. */
export const TRIAL_SHINE: Record<string, readonly [number, number]> = { copper_panels: [0.36, 0] };

const [SLAB, OAK, COPPER] = [tone('#b3b2ba'), tone('#7d5d47', PAT.planks), tone('#ea9c72')];
COPPER.roughness = 0.35;
/** The real parts that go with a variant (its style id and number): `on(tone, w, h, out, x, y)`. */
export const TRIAL_DRESS: Record<string, DressPart> = {
  bone_wall0: (on) => { on(SLAB, 1.02, 0.07, 0.05, 0, 0); on(SLAB, 1.02, 0.08, 0.06, 0, 0.94); },
  bone_wall1: (on) => { on(OAK, 1.02, 0.1, 0.05, 0, 0); on(OAK, 1.02, 0.08, 0.06, 0, 0.94); },
  bone_wall2: (on) => void on(SLAB, 1.02, 0.07, 0.05, 0, 0),
  copper_panels0: (on) => { on(COPPER, 1.02, 0.09, 0.045, 0, 0); on(COPPER, 1.02, 0.05, 0.05, 0, 0.92); },
  copper_panels1: (on) => void on(COPPER, 1.02, 0.09, 0.045, 0, 0),
  copper_panels2: (on) => { on(COPPER, 1.02, 0.09, 0.045, 0, 0); on(COPPER, 1.02, 0.05, 0.05, 0, 0.92); },
};
