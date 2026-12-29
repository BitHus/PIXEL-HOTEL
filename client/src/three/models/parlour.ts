// THE VELVET PARLOUR (28 Dec, owner: "a set with more of that red cushion, or something that looks more expensive"): the rich family beside the worn old oak
// of models/tavernCraft.ts. One joiner's work: dark polished oak, turned legs on gilt feet, folded (linenfold) panels, leaf carving, deep velvet held by
// rows of gilt nails. Straight boards from models/craft.ts, everything turned, stuffed or bent from the round shapes of models/preciousCraft.ts.
// Seat and table tops match the plain pieces, so guests, plates and mugs stand right. No emblem, letter or arms on any piece.
import type * as THREE from 'three';
import { type Build, fire } from './common.ts';
import { Craft, type Tone } from './craft.ts';
import { backPad, carved, lathe, orb, type P2, seatPad, sheet, slab, vine } from './preciousCraft.ts';
import type { V3 } from './setCraft.ts';

// Red leads (chair, settle, high seat); the stool is blue, the bench and the runner green, and the rug brings the three together with cream.
const [OAK, LIT, DARK, RED, BLUE, GREEN] = ['lordOak', 'lordOakLit', 'lordOakDark', 'velvetRed', 'velvetBlue', 'velvetGreen'] as const satisfies readonly Tone[];

/** A turned leg, h high on (x, y): a gilt ball foot, a vase, a ring under the block that takes the frame. r = its thickest. */
function leg(c: Craft, x: number, z: number, h: number, r = 0.062, y = 0): void {
  lathe(c, [[0, 0], [r * 0.8, 0.004], [r * 1.12, 0.034], [r * 0.62, 0.066]], 8, 'gold', x, y, z, { trim: true });
  const k = h - 0.06;
  lathe(c, [[r * 0.62, 0], [r * 0.95, k * 0.12], [r * 0.5, k * 0.24], [r * 0.72, k * 0.46], [r * 1.05, k * 0.66], [r * 0.55, k * 0.78], [r, k * 0.88], [r * 0.95, k]], 8, LIT, x, y + 0.058, z);
}

/** Carved folds of cloth in wood (linenfold), looking along +z from z: w x h from its foot at y, `n` folds. */
function folds(c: Craft, w: number, h: number, x: number, y: number, z: number, n: number, tone: Tone = LIT, deep = 0.026): void {
  const e = Math.min(0.05, h * 0.18);
  const ys = [0, e, h - e, h];
  c.shape(sheet((i, j) => [x - w / 2 + (w * i) / (n * 2), y + ys[j]!, z + (j === 0 || j === 3 || i === 0 || i === n * 2 ? -0.004 : i % 2 ? deep : 0.004)], n * 2, 3, tone, false, (i, j) => (i % 2 ? 1.22 : 0.62) * (j === 0 ? 0.75 : 1)), tone, 0, 0, 0, undefined, true, [0, 1, 0]);
}
/** The same seen from another side: `turn` round the piece's own middle. */
const turned = (c: Craft, turn: number, make: () => void): Craft => c.at([0, 0, 0], [0, turn, 0], 1, make);

/** A row of n gilt nails from x0 to x1. */
const nails = (c: Craft, x0: number, x1: number, n: number, y: number, z: number, r = 0.017): void => {
  for (let i = 0; i < n; i++) c.stud([x0 + ((x1 - x0) * i) / (n - 1), y, z], [0, 0, 1], r * 1.15, 'gold');
};

/** A stuffed velvet roll lying along z, a gilt cap on its ends. */
function roll(c: Craft, x: number, y: number, z: number, r: number, len: number, ends: readonly number[] = [-1, 1], tone: Tone = RED): void {
  const k = len / 2;
  lathe(c, [[r * 0.55, -k], [r * 0.95, -k + 0.02], [r, -k + 0.07], [r, k - 0.07], [r * 0.95, k - 0.02], [r * 0.55, k]], 9, tone, x, y, z, { rot: [Math.PI / 2, 0, 0], shade: (_, j) => (j === 0 || j === 5 ? 0.6 : 1.1) });
  for (const s of ends) lathe(c, [[r * 0.6, 0], [r * 0.62, 0.014], [r * 0.3, 0.03], [0, 0.034]], 9, 'gold', x, y, z + s * (k - 0.008), { rot: [(s * Math.PI) / 2, 0, 0], trim: true });
}

/** A run of carved leaves from the middle outward to both sides, one lying over the foot of the next: plain foliage along a crest, no crest of arms. */
function leaves(c: Craft, at: readonly (readonly [number, number, number])[], z: number, dir: 1 | -1, len: number): void {
  for (const s of [-1, 1]) for (const [x, y, turn] of at) carved(c, s * x, y, z, -s * dir * turn, len, len * 0.62, dir, LIT);
}

// ---------- the seats ----------

/** The bar stool: a fat round cushion. Its top 0.69, as the plain bar stool. */
function stool(g: THREE.Group): void {
  const c = new Craft(0.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(c, sx * 0.178, sz * 0.178, 0.52, 0.055);
  // The gilt hoop for the feet, and the ring of oak under the cushion.
  vine(c, Array.from({ length: 8 }, (_, i): V3 => [Math.cos((i / 8) * Math.PI * 2) * 0.292, 0.205, Math.sin((i / 8) * Math.PI * 2) * 0.292]), 0.021, 18, 6, 'gold', { closed: true });
  c.turn([[0, 0.5], [0.285, 0.5], [0.315, 0.525], [0.3, 0.55], [0.315, 0.575], [0.3, 0.6], [0, 0.6]], 16, OAK, 0, 0, 0, { tones: [DARK, LIT, OAK, OAK, LIT, OAK] });
  lathe(c, [[0.285, 0.592], [0.318, 0.618], [0.318, 0.648], [0.27, 0.682], [0.14, 0.696], [0, 0.694]], 16, BLUE, 0, 0, 0, { shade: (_, j) => [0.55, 0.85, 1.25, 1.25, 1, 0.92][j]!, trim: true });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; c.at([0, 0, 0], [0, a, 0], 1, () => c.stud([0, 0.606, 0.31], [0, 0, 1], 0.021, 'gold')); }
  c.finish(g);
}

/** The chair: a buttoned back between two turned posts under a carved crest. Seat top 0.52. */
function chair(g: THREE.Group): void {
  const c = new Craft(0.1);
  const [hx, zf, zb] = [0.285, 0.27, -0.3];
  for (const s of [-1, 1]) {
    leg(c, s * hx, zf, 0.35, 0.06);
    leg(c, s * hx, zb, 0.35, 0.06);
    c.board(0.12, 0.13, 0.12, OAK, s * hx, 0.335, zf, { edge: 0.016 });
    c.board(0.12, 0.2, 0.12, OAK, s * hx, 0.335, zb, { edge: 0.016 });
    lathe(c, [[0.05, 0], [0.058, 0.03], [0.036, 0.08], [0.05, 0.3], [0.054, 0.5], [0.036, 0.6], [0.056, 0.66], [0.05, 0.71]], 8, LIT, s * hx, 0.53, zb);
    lathe(c, [[0.04, 0], [0.066, 0.014], [0.066, 0.034], [0.03, 0.05]], 8, 'gold', s * hx, 1.235, zb, { trim: true });
    orb(c, s * hx, 1.325, zb, 0.056, 'gold', 8, 5, undefined, true);
    // Side rails with their nails, a stretcher low between the legs.
    c.board(0.07, 0.11, 0.48, OAK, s * hx, 0.345, -0.015, { edge: 0.012 });
    turned(c, (s * Math.PI) / 2, () => nails(c, -0.17, 0.2, 4, 0.432, 0.32));
    c.board(0.045, 0.05, 0.5, DARK, s * hx, 0.13, -0.015, { edge: 0 });
  }
  c.board(0.55, 0.045, 0.045, DARK, 0, 0.1325, 0.02, { edge: 0 });
  c.sawn([[-0.24, 0.45], [0.24, 0.45], [0.24, 0.3], [0.15, 0.325], [0.08, 0.3], [0, 0.265], [-0.08, 0.3], [-0.15, 0.325], [-0.24, 0.3]], 0.06, OAK, 0, 0, zf + 0.01, { grain: 'x', edge: 0.014 });
  c.board(0.5, 0.11, 0.06, OAK, 0, 0.345, zb, { edge: 0 });
  c.board(0.56, 0.05, 0.54, DARK, 0, 0.39, -0.015, { edge: 0, trim: true });
  nails(c, -0.21, 0.21, 6, 0.424, zf + 0.04);
  seatPad(c, 0, 0.005, 0.312, 0.3, 0.44, 0.545, RED);
  // The back: a frame, the velvet in front, folded oak behind, the crest over both posts.
  c.board(0.46, 0.62, 0.05, DARK, 0, 0.6, zb, { edge: 0, grain: 'y' });
  c.board(0.48, 0.08, 0.08, OAK, 0, 0.56, zb, { edge: 0.016 });
  c.sawn([[-0.245, 1.1], [0.245, 1.1], [0.245, 1.2], [0.17, 1.225], [0.11, 1.3], [0, 1.345], [-0.11, 1.3], [-0.17, 1.225], [-0.245, 1.2]], 0.085, OAK, 0, 0, zb, { grain: 'x', edge: 0.02 });
  backPad(c, () => 0.23, 0.64, 1.1, zb + 0.026, 0.065, RED, [[2, 3], [4, 3], [3, 5], [2, 6], [4, 6]], 0.017);
  for (const d of [1, -1] as const) leaves(c, [[0.015, 1.2, 1.05], [0.125, 1.165, 1.4]], zb + d * 0.044, d, 0.13);
  turned(c, Math.PI, () => folds(c, 0.44, 0.46, 0, 0.64, -zb + 0.025, 4));
  c.finish(g);
}

/** The bench: one long cushion between two velvet rolls, on four stout legs. Seat top 0.5. */
function bench(g: THREE.Group, w: number): void {
  const c = new Craft(0.1);
  const k = w / 2;
  for (const s of [-1, 1]) {
    for (const x of [-(k - 0.16), k - 0.16]) leg(c, x, s * 0.24, 0.3, 0.07);
    // Both long sides are the same: it may stand in the middle of a room.
    c.board(w - 0.16, 0.12, 0.07, OAK, 0, 0.28, s * 0.27, { edge: 0.014, streaks: 2, cuts: 2 });
    turned(c, s > 0 ? 0 : Math.PI, () => {
      folds(c, w - 0.5, 0.075, 0, 0.3, 0.305, 16, LIT, 0.018);
      nails(c, -(k - 0.32), k - 0.32, 11, 0.394, 0.3);
    });
    const x = s * (k - 0.13);
    // The scrolled end: a sawn board that carries the roll.
    c.sawn([[-0.3, 0.28], [0.3, 0.28], [0.3, 0.42], [0.255, 0.5], [0.255, 0.62], [-0.255, 0.62], [-0.255, 0.5], [-0.3, 0.42]], 0.09, OAK, x + s * 0.02, 0, 0, { rot: [0, -Math.PI / 2, 0], grain: 'x', edge: 0.018 });
    turned(c, (s * Math.PI) / 2, () => folds(c, 0.44, 0.17, 0, 0.32, x * s + 0.064, 4));
    roll(c, x - s * 0.005, 0.655, 0, 0.108, 0.64, [-1, 1], GREEN);
  }
  c.board(w - 0.32, 0.05, 0.05, DARK, 0, 0.1405, 0, { edge: 0 });
  for (const s of [-1, 1]) c.board(0.05, 0.05, 0.46, DARK, s * (k - 0.16), 0.139, 0, { edge: 0 });
  c.board(w - 0.24, 0.05, 0.52, DARK, 0, 0.345, 0, { edge: 0, trim: true });
  for (const s of [-1, 1]) seatPad(c, s * (k - 0.22) * 0.5, 0, (k - 0.22) * 0.5 - 0.002, 0.3, 0.39, 0.51, GREEN);
  c.finish(g);
}

/** The settle: three buttoned backs under one carved crest that rises in the middle, rolled arms, a boxed seat of folded panels. Seat top 0.53. */
function settle(g: THREE.Group, w: number): void {
  const c = new Craft(0.1);
  const [k, zb, zf] = [w / 2, -0.33, 0.33];
  const in_ = k - 0.27; // the velvet lies between -in_ and in_
  const third = (in_ * 2) / 3;
  for (const s of [-1, 1]) {
    for (const z of [zf - 0.04, zb + 0.02]) lathe(c, [[0.055, 0], [0.088, 0.042], [0.05, 0.085]], 8, 'gold', s * (k - 0.14), 0, z, { trim: true });
    // The back post, its gilt ball; the arm: oak, folds outside, a velvet roll on top.
    const x = s * (k - 0.14);
    c.board(0.14, 1.12, 0.13, OAK, x, 0.075, zb, { edge: 0.02 });
    lathe(c, [[0.06, 0], [0.085, 0.014], [0.085, 0.036], [0.04, 0.055]], 8, 'gold', x, 1.19, zb, { trim: true });
    orb(c, x, 1.295, zb, 0.066, 'gold', 8, 4, undefined, true);
    c.board(0.16, 0.6, 0.57, OAK, x, 0.075, 0.005, { edge: 0, grain: 'y' });
    c.board(0.17, 0.56, 0.12, LIT, x, 0.075, zf - 0.03, { edge: 0.024, grain: 'y' });
    turned(c, (s * Math.PI) / 2, () => folds(c, 0.44, 0.42, 0, 0.15, k - 0.062, 4));
    roll(c, x, 0.72, 0.045, 0.118, 0.68, [1]);
    nails(c, x - 0.05, x + 0.05, 3, 0.585, zf + 0.032, 0.016);
  }
  // The box under the seat.
  c.board(in_ * 2 + 0.12, 0.08, 0.1, OAK, 0, 0.075, zf - 0.05, { edge: 0.016 });
  c.board(in_ * 2 + 0.12, 0.085, 0.1, OAK, 0, 0.345, zf - 0.05, { edge: 0.016 });
  c.board(in_ * 2 + 0.1, 0.3, 0.56, DARK, 0, 0.09, -0.03, { edge: 0 });
  for (const i of [-1, 0, 1]) {
    folds(c, third - 0.1, 0.19, i * third, 0.155, zf - 0.075, 4);
    seatPad(c, i * third, 0.045, third / 2 - 0.002, 0.315, 0.415, 0.545, RED);
  }
  for (const s of [-1, 1]) c.board(0.08, 0.2, 0.09, LIT, s * third * 0.5, 0.15, zf - 0.05, { edge: 0 });
  nails(c, -in_ + 0.04, in_ - 0.04, 13, 0.407, zf);
  // The back board and its crest.
  const line: readonly P2[] = [[-k + 0.15, 1.1], [-third * 0.95, 1.14], [-third * 0.62, 1.2], [-third * 0.44, 1.36], [-third * 0.2, 1.45], [0, 1.47], [third * 0.2, 1.45], [third * 0.44, 1.36], [third * 0.62, 1.2], [third * 0.95, 1.14], [k - 0.15, 1.1]];
  c.sawn([[-k + 0.15, 0.3], [k - 0.15, 0.3], ...[...line].reverse()], 0.07, DARK, 0, 0, zb, { edge: 0, grain: 'x' });
  vine(c, line.map(([x, y]): V3 => [x, y, zb]), 0.052, 13, 5, LIT, { flat: 1.35 });
  backPad(c, () => third / 2 - 0.012, 0.52, 1.24, zb + 0.036, 0.1, RED, [[2, 2], [4, 2], [3, 4], [2, 6], [4, 6]], 0.02);
  for (const s of [-1, 1]) c.at([s * third, 0, 0], [0, 0, 0], 1, () => backPad(c, () => third / 2 - 0.012, 0.52, 1.08, zb + 0.036, 0.1, RED, [[2, 3], [4, 3], [2, 6], [4, 6]], 0.02));
  leaves(c, [[0.02, 1.32, 1.35], [0.18, 1.295, 1.85]], zb + 0.04, 1, 0.19);
  turned(c, Math.PI, () => {
    for (const i of [-1, 0, 1]) folds(c, third - 0.08, 0.6, i * third, 0.42, -zb + 0.033, 3);
    c.board(k * 2 - 0.3, 0.08, 0.05, OAK, 0, 0.33, -zb + 0.045, { edge: 0 });
    c.board(k * 2 - 0.3, 0.07, 0.05, OAK, 0, 1.03, -zb + 0.045, { edge: 0 });
  });
  c.finish(g);
}

/** The high seat (2 x 2): on a carpeted step, a buttoned back between two tall posts, and a small roof with a velvet valance. Seat top 0.7. */
function highSeat(g: THREE.Group): void {
  const c = new Craft(0.1);
  const step = 0.15;
  slab(c, 0.88, 0.86, 0.06, [[0, 0], [0, step - 0.02], [0.02, step], [9, step]], OAK);
  slab(c, 0.888, 0.868, 0.06, [[0.02, 0.058], [0, 0.066], [0, 0.088], [0.02, 0.096]], 'gold', 0, 0, 0, { segs: 1, trim: true });
  // The runner over the step.
  c.board(0.78, 0.014, 0.62, BLUE, 0, step, 0.55, { edge: 0, trim: true, grain: 'z' });
  c.board(0.78, step - 0.02, 0.014, BLUE, 0, 0.022, 0.874, { edge: 0, trim: true });
  for (const s of [-1, 1]) { c.strip(0.03, 0.62, 'goldThread', s * 0.35, step + 0.0165, 0.55); c.board(0.03, step - 0.02, 0.006, 'goldThread', s * 0.35, 0.022, 0.883, { edge: 0, trim: true }); }
  const [hx, zb, zf] = [0.55, -0.62, 0.22];
  // The boxed seat with folded panels on three sides.
  c.board(0.98, 0.42, 0.78, DARK, 0, step, zb + 0.41, { edge: 0 });
  c.board(1, 0.08, 0.09, OAK, 0, step, zf - 0.02, { edge: 0 });
  c.board(1, 0.09, 0.1, OAK, 0, step + 0.36, zf - 0.02, { edge: 0.018 });
  folds(c, 0.92, 0.28, 0, step + 0.08, zf - 0.035, 7);
  nails(c, -0.42, 0.42, 8, step + 0.43, zf + 0.032, 0.02);
  seatPad(c, 0, -0.17, 0.46, 0.41, step + 0.42, step + 0.57, RED);
  for (const s of [-1, 1]) {
    // The front post and the arm, with a stuffed pad and a scroll over its end.
    c.board(0.13, 0.78, 0.13, OAK, s * hx, step, zf, { edge: 0 });
    c.board(0.1, 0.42, 0.72, OAK, s * hx, step, -0.19, { edge: 0 });
    turned(c, (s * Math.PI) / 2, () => folds(c, 0.62, 0.32, s * 0.19, step + 0.06, hx + 0.048, 4));
    c.board(0.16, 0.08, 0.86, LIT, s * hx, step + 0.77, -0.17, { edge: 0.024 });
    lathe(c, [[0, -0.09], [0.075, -0.088], [0.09, -0.07], [0.09, 0.07], [0.075, 0.088], [0, 0.09]], 8, LIT, s * hx, step + 0.77, zf + 0.085, { rot: [0, 0, Math.PI / 2] });
    lathe(c, [[0.05, 0], [0.036, 0.018], [0, 0.024]], 7, 'gold', s * (hx + 0.086), step + 0.77, zf + 0.085, { rot: [0, 0, (-s * Math.PI) / 2], trim: true });
    slab(c, 0.062, 0.27, 0.05, [[0, 0.92], [0, 0.955], [0.022, 0.984], [9, 0.986]], RED, s * hx, 0, -0.16, { segs: 1, trim: true, shade: (_, j) => [0.7, 1, 1.25, 1][j]! });
    // The tall post: a block, a long turned shaft with gilt collars, up into the roof.
    c.board(0.15, 0.875, 0.15, OAK, s * hx, step, zb + 0.02, { edge: 0 });
    lathe(c, [[0.07, 0], [0.045, 0.1], [0.062, 0.38], [0.066, 0.62], [0.045, 0.78], [0.068, 0.9]], 8, LIT, s * hx, 1.0, zb + 0.02);
    for (const y of [1.02, 1.42]) lathe(c, [[0.055, 0], [0.086, 0.014], [0.086, 0.036], [0.055, 0.05]], 8, 'gold', s * hx, y, zb + 0.02, { trim: true });
  }
  // The back.
  c.board(0.985, 1.32, 0.07, DARK, 0, step + 0.42, zb, { edge: 0, grain: 'y' });
  backPad(c, () => 0.455, 0.74, 1.6, zb + 0.036, 0.12, RED, [[2, 2], [4, 2], [3, 3], [2, 4], [4, 4]], 0.026);
  c.board(1.0, 0.09, 0.094, LIT, 0, 1.6, zb + 0.03, { edge: 0.018 });
  leaves(c, [[0.02, 1.78, 1.45], [0.17, 1.78, 1.45], [0.32, 1.78, 1.45]], zb + 0.04, 1, 0.17);
  turned(c, Math.PI, () => {
    folds(c, 0.94, 0.72, 0, 0.72, -zb + 0.036, 6);
    c.board(1, 0.09, 0.05, OAK, 0, 0.62, -zb + 0.045, { edge: 0 });
    c.board(1, 0.09, 0.05, OAK, 0, 1.45, -zb + 0.045, { edge: 0 });
    leaves(c, [[0.02, 1.7, 1.45], [0.2, 1.7, 1.45]], -zb + 0.034, 1, 0.24);
  });
  // The roof: a coved board forward from the back, the valance under its edge, three gilt balls on top.
  const [rz, rd, ry] = [-0.47, 0.46, 1.9];
  c.board(1.36, 0.07, rd, OAK, 0, ry, rz, { edge: 0, grain: 'x' });
  c.board(1.46, 0.055, rd + 0.08, LIT, 0, ry + 0.07, rz, { edge: 0.022, grain: 'x' });
  const tongue = (n: number, half: number): P2[] => {
    const out: P2[] = [[-half, 0.01], [half, 0.01]];
    for (let i = n - 1; i >= 0; i--) { const m = -half + ((i + 0.5) * half * 2) / n; const q = half / n; out.push([m + q, -0.1], [m + q * 0.55, -0.175], [m, -0.195], [m - q * 0.55, -0.175]); }
    out.push([-half, -0.1]);
    return out;
  };
  const drape = (n: number, half: number, balls = false): void => {
    c.sawn(tongue(n, half), 0.022, RED, 0, 0, 0, { edge: 0, trim: true });
    c.board(half * 2 + 0.01, 0.03, 0.03, 'gold', 0, -0.035, 0, { edge: 0, trim: true });
    if (balls) for (let i = 0; i < n; i++) orb(c, -half + ((i + 0.5) * half * 2) / n, -0.21, 0, 0.026, 'gold', 4, 3, undefined, true);
  };
  c.at([0, ry, rz + rd / 2 - 0.02], [0, 0, 0], 1, () => drape(5, 0.66, true));
  for (const s of [-1, 1]) c.at([s * 0.665, ry, rz], [0, (s * Math.PI) / 2, 0], 1, () => drape(2, 0.2));
  c.sawn([[-0.68, 0], [0.68, 0], [0.68, 0.05], [0.4, 0.07], [0.26, 0.15], [0, 0.2], [-0.26, 0.15], [-0.4, 0.07], [-0.68, 0.05]], 0.06, OAK, 0, ry + 0.12, rz + rd / 2, { grain: 'x', edge: 0.014 });
  leaves(c, [[0.015, ry + 0.235, 1.6], [0.15, ry + 0.225, 1.8]], rz + rd / 2 + 0.034, 1, 0.12);
  for (const s of [-1, 1]) {
    lathe(c, [[0.06, 0], [0.03, 0.05]], 8, 'gold', s * 0.63, ry + 0.12, rz + rd / 2 - 0.02, { trim: true });
    orb(c, s * 0.63, ry + 0.215, rz + rd / 2 - 0.02, 0.055, 'gold', 8, 4, undefined, true);
  }
  c.finish(g);
}

// ---------- the table, the rug, the light ----------

/** The table (2 x 1): four fat cup legs on a low frame, a fluted edge under polished boards, a green velvet runner along it. Top 0.82. */
function table(g: THREE.Group, w: number, d: number): void {
  const c = new Craft(0.12);
  const [lx, lz] = [w / 2 - 0.25, d / 2 - 0.2];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lathe(c, [[0, 0], [0.07, 0.004], [0.1, 0.045], [0.06, 0.085]], 9, 'gold', sx * lx, 0, sz * lz, { trim: true });
    c.board(0.17, 0.12, 0.17, OAK, sx * lx, 0.075, sz * lz, { edge: 0.018 });
    lathe(c, [[0.055, 0], [0.066, 0.03], [0.044, 0.06], [0.1, 0.12], [0.128, 0.2]], 9, LIT, sx * lx, 0.19, sz * lz);
    lathe(c, [[0.126, 0], [0.138, 0.012], [0.138, 0.028], [0.12, 0.04]], 9, 'gold', sx * lx, 0.386, sz * lz, { trim: true });
    lathe(c, [[0.12, 0], [0.108, 0.05], [0.052, 0.1], [0.068, 0.13], [0.06, 0.16]], 9, LIT, sx * lx, 0.42, sz * lz);
  }
  for (const s of [-1, 1]) {
    c.board(0.09, 0.075, lz * 2 - 0.1, OAK, s * lx, 0.095, 0, { edge: 0.014 });
    // The fluted frame under the top.
    c.board(lx * 2 + 0.13, 0.125, 0.07, DARK, 0, 0.575, s * (lz + 0.05), { edge: 0, cuts: 2 });
    c.board(0.07, 0.125, lz * 2 + 0.05, DARK, s * (lx + 0.05), 0.575, 0, { edge: 0 });
    turned(c, s > 0 ? 0 : Math.PI, () => folds(c, lx * 2 + 0.14, 0.105, 0, 0.585, lz + 0.084, 15, LIT, 0.022));
    turned(c, (s * Math.PI) / 2, () => folds(c, lz * 2 + 0.1, 0.105, 0, 0.585, lx + 0.084, 7, LIT, 0.022));
  }
  c.board(lx * 2 - 0.05, 0.07, 0.11, OAK, 0, 0.095, 0, { edge: 0.016, cuts: 2 });
  c.board(w * 0.94, 0.05, d * 0.9, DARK, 0, 0.69, 0, { edge: 0 });
  const [W, D] = [w * 0.976, d * 0.95];
  for (const [i, t] of [OAK, LIT, OAK].entries()) c.board(W, 0.095, D / 3, t, 0, 0.725, (i - 1) * (D / 3), { grain: 'x', streaks: 2, cuts: 2, edge: 0.02 });
  // A line of gold let into the wood along both long edges.
  for (const s of [-1, 1]) c.strip(W - 0.08, 0.014, 'gold', 0, 0.8225, s * (D / 2 - 0.055));
  const rw = 0.36;
  c.board(W + 0.02, 0.012, rw, GREEN, 0, 0.82, 0, { edge: 0, trim: true, cuts: 3, grain: 'x' });
  for (const s of [-1, 1]) {
    c.strip(W + 0.02, 0.02, 'goldThread', 0, 0.8345, s * (rw / 2 - 0.03));
    const x = s * (W / 2 + 0.008);
    c.board(0.014, 0.2, rw, GREEN, x, 0.63, 0, { edge: 0, trim: true });
    c.board(0.018, 0.024, rw + 0.002, 'goldThread', x, 0.665, 0, { edge: 0, trim: true });
    for (let i = 0; i < 6; i++) c.board(0.021, 0.05, 0.034, 'goldThread', x, 0.585, (i - 2.5) * 0.062, { edge: 0, trim: true });
  }
  c.finish(g);
}

/** The rug: deep red pile in a night-blue border, a gold and a cream line, rows of plain lozenges, an even gold fringe on the short ends. */
function rug(g: THREE.Group, w: number, d: number): void {
  const c = new Craft(0);
  const [W, D] = [w * 0.9, d * 0.92];
  c.board(W, 0.042, D, 'nightWool', 0, 0, 0, { edge: 0.014, streaks: 2 });
  const lay = (inset: number, tone: Tone, y: number): void => void c.strip(W - inset * 2, D - inset * 2, tone, 0, y, 0);
  lay(0.055, 'goldThread', 0.044);
  lay(0.08, 'nightWool', 0.0462);
  lay(0.225, 'creamWool', 0.0484);
  lay(0.25, 'wool', 0.0506);
  // A row of small lozenges in the border and five by three large ones in the field.
  const loz = (x: number, z: number, r: number, tones: readonly Tone[], y: number): void => tones.forEach((t, i) => c.strip(r * (1 - i * 0.24), r * (1 - i * 0.24), t, x, y + i * 0.0022, z, Math.PI / 4));
  const [fw, fd] = [W - 0.5, D - 0.5];
  const cols = Math.round(fw / 0.44);
  const rows = Math.max(1, Math.round(fd / 0.42));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) loz(-fw / 2 + (fw * (i + 0.5)) / cols, -fd / 2 + (fd * (j + 0.5)) / rows, 0.265, ['creamWool', 'nightWool', 'velvetRed'], 0.0528);
  const edge = Math.round(W / 0.24);
  for (let i = 0; i < edge; i++) for (const s of [-1, 1]) loz(-W / 2 + 0.153 + ((W - 0.306) * i) / (edge - 1), s * (D / 2 - 0.153), 0.062, ['goldThread'], 0.0484);
  const side = Math.round(D / 0.24);
  for (let i = 1; i < side - 1; i++) for (const s of [-1, 1]) loz(s * (W / 2 - 0.153), -D / 2 + 0.153 + ((D - 0.306) * i) / (side - 1), 0.062, ['goldThread'], 0.0484);
  const m = Math.round(D / 0.085);
  for (const s of [-1, 1]) for (let i = 0; i < m; i++) c.board(0.1, 0.022, 0.045, 'goldThread', s * (W / 2 + 0.042), 0, -D / 2 + (D * (i + 0.5)) / m, { edge: 0, trim: true });
  c.finish(g);
}

/** The candelabrum: a standing light as high as a man, a turned oak shaft, three gilt arms over its three feet and four candles. */
function candelabrum(g: THREE.Group): void {
  const c = new Craft(0.08);
  for (let i = 0; i < 3; i++) c.at([0, -0.022, 0], [0, (i / 3) * Math.PI * 2, 0], 1, () => {
    // A gilt scroll foot.
    vine(c, [[0, 0.2, 0.05], [0, 0.17, 0.16], [0, 0.075, 0.235], [0, 0.032, 0.3], [0, 0.06, 0.34], [0, 0.095, 0.315]], (t) => 0.036 - t * 0.012, 6, 6, 'gold');
  });
  lathe(c, [[0, 0.1], [0.1, 0.12], [0.125, 0.17], [0.085, 0.22], [0.05, 0.27]], 10, OAK, 0, 0, 0);
  lathe(c, [[0.05, 0.26], [0.042, 0.32], [0.064, 0.46], [0.04, 0.6], [0.036, 0.72], [0.058, 0.86], [0.038, 0.98], [0.04, 1.06]], 9, LIT, 0, 0, 0);
  for (const [y, r] of [[0.255, 0.075], [0.62, 0.068], [1.02, 0.082]] as const) lathe(c, [[r * 0.5, 0], [r * 0.9, 0.012], [r, 0.03], [r * 0.9, 0.048], [r * 0.5, 0.06]], 10, 'gold', 0, y, 0);
  lathe(c, [[0.036, 1.07], [0.055, 1.13], [0.028, 1.2], [0.03, 1.33]], 9, 'gold', 0, 0, 0);
  const light = (x: number, y: number, z: number, main: boolean): void => {
    lathe(c, [[0.018, -0.03], [0.04, -0.006], [0.096, 0.024], [0.05, 0.02], [0, 0.022]], 9, 'gold', x, y, z);
    lathe(c, [[0.043, 0.014], [0.041, 0.2], [0.02, 0.21], [0, 0.202]], 7, 'wax', x, y, z);
    fire(g, x, y + 0.215, z, 0.06, main ? 2 : 0, 3.6);
  };
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 - (i / 3) * Math.PI * 2;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    vine(c, ([[0.03, 1.05], [0.12, 0.96], [0.235, 0.955], [0.3, 1.04], [0.3, 1.162]] as const).map(([r, y]): V3 => [cx * r, y, cz * r]), 0.02, 8, 5, 'gold');
    light(cx * 0.3, 1.165, cz * 0.3, false);
  }
  light(0, 1.35, 0, true);
  c.finish(g);
}

export const PARLOUR_MODELS: Record<string, Build> = {
  parlour_stool: stool,
  parlour_chair: chair,
  parlour_bench: bench,
  parlour_settle: settle,
  parlour_table: table,
  parlour_rug: rug,
  parlour_candelabrum: candelabrum,
  parlour_high_seat: highSeat,
};
