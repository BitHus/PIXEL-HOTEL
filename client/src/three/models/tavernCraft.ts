// THE COMMON TAVERN SET (24 Dec, ranks 3 and 4 of 'Modellen opnieuw'; built with models/craft.ts from the owner's reference sheet): the seats and
// tables, the casks, the bar and its taps, mugs and candles as one carpenter's work: honey oak boards, petrol iron with rivets, old brass,
// oxblood cloth. Interest comes from planks, grain, wear and ironwork: no emblem, mark or motif on any piece (owner 24 Dec).
// Ids, footprints, surface tops, seat tops, fire() spots, the tap base (0.07) and the bar's flush x ends are the old ones.
import type * as THREE from 'three';
import { type Build, cy, fire, glass, glow } from './common.ts';
import { rb, sph } from './chunky.ts';
import { Craft, plainMug, staveMug, type Tone } from './craft.ts';
import { TAP, tapLever } from './stations.ts';

/** Laid boards over a w x d top: n boards along x, their top at `top`. */
function deck(c: Craft, w: number, d: number, top: number, th: number, n: number, tones: readonly Tone[], z = 0, streaks = 2, flush = false): void {
  const b = d / n;
  for (let i = 0; i < n; i++) c.board(w - (flush || i % 2 === 0 ? 0 : 0.03), th, b, tones[i % tones.length]!, 0, top - th, z - d / 2 + b * (i + 0.5), { grain: 'x', streaks, edge: 0.02, ...(flush ? { flush: 'x' as const } : {}) });
}

/** A fat candle with drips on a brass dish; the flame stands at y + 0.04 + h. */
function candle(c: Craft, g: THREE.Object3D, x: number, y: number, z: number, h = 0.2, light = 0, r = 0.055): void {
  c.turn([[0, 0], [r * 1.7, 0], [r * 2.5, 0.036], [r * 2.2, 0.04], [r * 1.5, 0.018], [0, 0.018]], 10, 'brass', x, y, z);
  wax(c, x, y + 0.016, z, h + 0.024, r);
  fire(g, x, y + 0.04 + h, z, 0.065, light, 3);
}
function wax(c: Craft, x: number, y: number, z: number, h: number, r: number): void {
  c.turn([[0, 0], [r * 1.1, 0], [r, h - 0.02], [r * 0.8, h], [0, h - 0.012]], 8, 'wax', x, y, z);
  c.board(r * 0.6, h * 0.5, r * 0.4, 'cream', x + r * 0.25, y + h * 0.42, z + r * 0.93, { edge: 0.008, trim: true });
  c.board(r * 0.4, h * 0.32, r * 0.6, 'cream', x - r * 0.95, y + h * 0.6, z - r * 0.15, { edge: 0.008, trim: true });
}

// ---------- casks ----------

const belly: readonly (readonly [number, number])[] = [[0.335, 0], [0.405, 0.24], [0.42, 0.4425], [0.405, 0.645], [0.335, 0.885]];
/** The height of a cask's head (scale 1): what stands on it stands here. */
export const CASK_HEAD = 0.885;
/** The radius of the cask at height y (0 to 0.885). */
function caskR(y: number): number {
  for (let i = 1; i < belly.length; i++) if (y <= belly[i]![1]) {
    const [a, b] = [belly[i - 1]!, belly[i]!];
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  }
  return belly.at(-1)![0];
}
/**
 * A stave cask, 0.905 high at scale 1 (foot at 0): every stave its own tone, iron hoops with rivets, a boarded head sunk in the rim.
 * `slim` = fewer hoops and sides, for casks that lie in a stack.
 */
export function caskOf(c: Craft, tone: Tone = 'oak', slim = false, hoops: readonly (readonly [number, number])[] = slim ? [[0.1, 0.19], [0.69, 0.78]] : [[0.05, 0.13], [0.27, 0.35], [0.55, 0.63], [0.76, 0.84]], iron: Tone = 'petrol'): void {
  const n = slim ? 12 : 14;
  c.turn([[0, 0], ...belly, [0, 0.885]], n, tone, 0, 0, 0, { staves: true, boards: 4, tones: ['oak', ...belly.slice(1).map(() => tone), 'honey'] });
  c.turn([[0.336, 0.86], [0.352, 0.905], [0.3, 0.905], [0.296, 0.883]], n, 'chestnut', 0, 0, 0, { trim: true });
  for (const [y0, y1] of hoops) c.band(caskR(y0) + 0.004, y0, y1, 0.014, n, iron, 0, 0, 0, caskR(y1) + 0.004);
  if (slim) return;
  for (const [y0, y1] of hoops.length > 2 ? hoops.slice(1, 3) : hoops) for (const a of [0.45, 2.7, 4.6]) {
    const y = (y0 + y1) / 2;
    const r = (caskR(y) + 0.018) * Math.cos(Math.PI / n);
    const k = (Math.floor((a / (Math.PI * 2)) * n) / n) * Math.PI * 2;
    c.stud([Math.cos(k) * r, y, Math.sin(k) * r], [Math.cos(k), 0, Math.sin(k)], 0.026);
  }
}
/** The brass tap of a standing cask: a plate, a bent spout and a cross handle, facing +z from z. */
function spigot(c: Craft, x: number, y: number, z: number, s = 1): void {
  c.at([x, y, z], [0, 0, 0], s, () => {
    c.turn([[0, 0], [0.062, 0], [0.056, 0.03], [0, 0.03]], 6, 'brassDark', 0, 0, -0.012, { rot: [Math.PI / 2, 0, 0] });
    c.tube([[0, 0, 0], [0, 0, 0.09], [0, -0.03, 0.125], [0, -0.075, 0.13]], 0.03, 'brass');
    c.board(0.03, 0.07, 0.03, 'brass', 0, 0.02, 0.07, { edge: 0.008 });
    c.board(0.12, 0.03, 0.036, 'brass', 0, 0.082, 0.07, { edge: 0.01 });
  });
}

/** The everyday cask: one cell, so it stays under the wall shelves (wallHookHeight.test.ts); two heavy bearers lift it. Its top is in models/kitchen.ts. */
const BEARER = 0.17;
function barrel(g: THREE.Group): void {
  const c = new Craft();
  for (const s of [-1, 1]) c.board(0.2, BEARER + 0.01, 0.8, 'chestnut', s * 0.22, 0, 0, { edge: 0.03 });
  c.at([0, BEARER, 0], [0, 0, 0], 1, () => {
    caskOf(c);
    spigot(c, 0, 0.21, caskR(0.21) - 0.01);
  });
  c.turn([[0.06, 0], [0.05, 0.05], [0, 0.05]], 8, 'chestnut', 0.12, BEARER + CASK_HEAD, 0.08);
  c.finish(g);
}

/** The cask by itself (the farm barrel and the icon bake reuse it). */
export function cask(g: THREE.Object3D): void {
  const c = new Craft();
  caskOf(c);
  c.finish(g);
}

function barrelTable(g: THREE.Group): void {
  const c = new Craft();
  caskOf(c);
  c.turn([[0, 0], [0.45, 0], [0.47, 0.018], [0.47, 0.05], [0.455, 0.065], [0, 0.065]], 16, 'honey', 0, 0.835, 0, { boards: 4, tones: ['chestnut', 'chestnut', 'oak', 'pale'] });
  staveMug(c, 0.12, 0.9, 0.08, true, 1, -0.6);
  c.finish(g);
}

/** The water barrel of the garden: the same cask, open, with a ladle. */
function farmBarrel(g: THREE.Group): void {
  const c = new Craft();
  caskOf(c);
  spigot(c, 0, 0.21, caskR(0.21) - 0.01);
  c.beam([0.08, 0.89, 0.05], [0.3, 1.22, -0.14], 0.05, 0.05, 'honey', { edge: 0.012 });
  c.turn([[0, 0], [0.07, 0], [0.085, 0.07], [0, 0.07]], 8, 'honey', 0.07, 0.86, 0.06);
  c.finish(g);
  cy(g, 0.292, 0.292, 0.014, 'navy', 0, 0.884, 0, 14);
  cy(g, 0.288, 0.288, 0.008, glass('sky', 0.6), 0, 0.898, 0, 14);
}

/** A cask lying with its head to the front (+z): centre (x, y), front head at z = zf. */
function lying(c: Craft, x: number, y: number, zf: number, s: number, tone: Tone): void {
  c.at([x, y, zf - 0.905 * s], [Math.PI / 2, 0, 0], s, () => caskOf(c, tone, true));
}

/**
 * THE BIG CASKS (25 Dec, sheet grote-vaten; owner: "a cask comes almost to your chin"): 1.0 thick over the hoops (two stand side by side in two cells),
 * 1.08 long, on a stout trestle that brings its top to 1.3, the eyes of the doll (27 Dec: at 1.1 they looked small in the game). One loose on a trestle (cellar_cask), or three on the stand of the keg rack in the same two
 * cells as ever, the third nested in the hollow of the two. The back stands at the wall, so the front looks 0.1 (its tap 0.25) over the cell's edge.
 * Middle and front rim of every place; tavern/caskHeads3d.ts puts the stages there. `keg` = the small one of the 'Cellar racks' skill, in the
 * hollow at the right of the upper cask.
 */
export const BIG_CASK = { r: 0.5, front: 0.6, y: 0.78 } as const;
const NEST = BIG_CASK.y + 2 * BIG_CASK.r * Math.sin(Math.PI / 3);
export const RACK_CASKS = { lower: { x: 0.5, y: BIG_CASK.y }, upper: { x: 0, y: NEST }, keg: { x: 0.674, y: BIG_CASK.y + 0.678, s: 0.45, z: 0.5 } } as const;
const BIG: readonly (readonly [number, number])[] = [[0.425, 0.01], [0.467, 0.27], [0.482, 0.53], [0.467, 0.79], [0.425, 1.05]];
function bigR(y: number): number {
  const i = Math.max(1, BIG.findIndex((p) => p[1] >= y));
  const [a, b] = [BIG[i - 1]!, BIG[i]!];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
}
/** One big cask on its side: boarded heads sunk in a thick raised rim at BOTH ends, four dark iron hoops, a bung on top, a pewter tap with a blank slate tag. */
function bigCask(c: Craft, x: number, y: number, n: number, rivets: boolean): void {
  c.at([x, y, BIG_CASK.front - 1.085], [Math.PI / 2, Math.PI / 2, 0], 1, () => {
    // On the stand the belly is one flat run between the two middle hoops: the triangles pay for its mugs.
    const belly = rivets ? BIG : BIG.filter((_, i) => i !== 2);
    c.turn([[0, 0.01], ...belly, [0, 1.05]], n, 'oak', 0, 0, 0, { staves: true, boards: 6, tones: ['castleOak', ...belly.slice(1).map((): Tone => 'oak'), 'castleOak'] });
    c.turn([[0.436, 1.0], [0.448, 1.085], [0.35, 1.085], [0.338, 1.05]], n, 'vatOak', 0, 0, 0, { trim: true });
    c.turn([[0.35, 0], [0.448, 0], [0.436, 0.08]], n, 'vatOak', 0, 0, 0, { trim: true });
    for (const [y0, y1] of [[0.12, 0.2], [0.33, 0.42], [0.65, 0.74], [0.87, 0.95]] as const) {
      c.band(bigR(y0), y0, y1, 0.02, n, 'cast', 0, 0, 0, bigR(y1));
      if (!rivets) continue;
      for (let k = 0; k < n; k += 3) {
        const a = ((k + 1) / n) * Math.PI * 2;
        const m = (y0 + y1) / 2;
        const r = (bigR(m) + 0.02) * Math.cos(Math.PI / n);
        c.stud([Math.cos(a) * r, m, Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], 0.022, 'castLit');
      }
    }
    if (rivets) for (const [y0, turn] of [[0.01, Math.PI], [1.05, 0]] as const) {
      // The seams of the head boards, front and back (on the stand the board tones alone do it).
      c.at([0, y0, 0], [turn, 0, 0], 1, () => { for (const z of [-0.2, -0.07, 0.07, 0.2]) c.strip(2 * Math.sqrt(0.335 ** 2 - z * z), 0.012, 'walnut', 0, 0.004, z); });
    }
  });
  c.turn([[0.075, 0], [0.068, 0.07], [0, 0.07]], rivets ? 8 : 6, 'vatOak', x, y + (rivets ? 0.475 : 0.45), 0.055);
  // The tap, low on the head; its tag is a bare piece of slate on a cord.
  c.at([x, y - 0.17, BIG_CASK.front - 0.045], [0, 0, 0], 1, () => {
    c.tube([[0, 0, 0], [0, 0, 0.11], [0, -0.03, 0.14], [0, -0.12, 0.14]], 0.04, 'castTop', rivets ? 6 : 5);
    c.board(0.045, 0.1, 0.045, 'castTop', 0, 0.02, 0.1, { edge: 0 });
    c.board(0.2, 0.05, 0.055, 'castTop', 0, 0.1, 0.1, { edge: 0 });
    c.beam([0.03, 0.02, 0.1], [0.12, -0.05, 0.075], 0.014, 0.014, 'sack', { edge: 0, trim: true });
    c.board(0.1, 0.12, 0.022, 'cast', 0.13, -0.17, 0.07, { edge: 0 });
  });
}
/** A sawn chock that keeps a cask from rolling: it follows the round of a cask at (x, BIG_CASK.y), on the side `s`. */
function chock(c: Craft, x: number, s: number, z: number, t: number, foot: number, edge = 0): void {
  const at = (dx: number): readonly [number, number] => [x + s * dx, BIG_CASK.y - Math.sqrt(0.462 ** 2 - dx * dx)];
  c.sawn([[x + s * 0.3, foot], [x + s * 0.5, foot], [x + s * 0.5, BIG_CASK.y - 0.2], at(0.43), at(0.36)], t, 'vatOak', 0, 0, z, { edge, grain: 'x' });
}
function cellarCask(g: THREE.Group): void {
  const c = new Craft();
  for (const s of [-1, 1]) {
    for (const z of [-0.33, 0.4]) {
      c.board(0.27, 0.22, 0.27, 'stone', s * 0.35, 0, z, { edge: 0.03, taper: [0.78, 0.82] });
      chock(c, 0, s, z, 0.2, 0.42, 0.02);
    }
    c.board(0.18, 0.25, 1.0, 'castleOak', s * 0.38, 0.2, 0.03, { edge: 0.025 });
    c.stud([s * 0.47, 0.325, 0.36], [s, 0, 0], 0.035, 'castLit');
    c.stud([s * 0.47, 0.325, -0.3], [s, 0, 0], 0.035, 'castLit');
  }
  for (const z of [-0.36, 0.42]) c.board(0.66, 0.14, 0.14, 'castleOak', 0, 0.23, z, { edge: 0.02 });
  bigCask(c, 0, BIG_CASK.y, 18, true);
  plainMug(c, 0.02, 0, 0.7, 'oak', 0.95, -0.5);
  c.band(0.088, 0.075, 0.115, 0.012, 8, 'cast', 0.02, 0, 0.7, 0.086);
  c.finish(g);
}
function kegRack(g: THREE.Group): void {
  const c = new Craft();
  const { lower, upper } = RACK_CASKS;
  for (const z of [-0.36, 0.42]) {
    const front = z > 0;
    c.board(1.96, 0.27, 0.18, 'castleOak', 0, 0.2, z, { edge: 0 });
    for (const s of [-1, 1]) {
      c.board(0.3, 0.22, 0.28, 'stone', s * 0.82, 0, z, { edge: front ? 0.03 : 0, taper: [0.8, 0.82] });
      chock(c, s * lower.x, s, z, 0.17, 0.45);
      // The wedges of the upper cask, in the hollow between it and the one below.
      c.sawn([[s * 0.25, 1.21], [s * 0.53, 1.27], [s * 0.45, 1.43]], 0.14, 'vatOak', 0, 0, z * 0.7, { edge: 0, grain: 'x' });
    }
    // One block between the two lower casks.
    if (front) c.sawn([[-0.2, 0.45], [0.2, 0.45], [0.1, 0.56], [-0.1, 0.56]], 0.15, 'vatOak', 0, 0, z, { edge: 0, grain: 'x' });
  }
  for (const s of [-1, 1]) bigCask(c, s * lower.x, lower.y, 14, false);
  bigCask(c, upper.x, upper.y, 14, false);
  // A mug under each low tap (the sheet's third would hang in the air).
  for (const s of [-1, 1]) c.at([s * lower.x + 0.02, 0, 0.7], [0, -0.5, 0], 1, () => {
    c.turn([[0.095, 0], [0.091, 0.055], [0.085, 0.19], [0, 0.17]], 6, 'oak', 0, 0, 0, { tones: ['cast', 'oak', 'dark'] });
    c.board(0.07, 0.11, 0.035, 'oak', 0.115, 0.045, 0, { edge: 0 });
  });
  c.finish(g);
}
function kegStack(g: THREE.Group): void {
  const c = new Craft();
  for (const z of [-0.15, 0.15]) {
    c.board(0.84, 0.08, 0.12, 'chestnut', 0, 0, z, { cuts: 2 });
    for (const s of [-1, 1]) c.board(0.13, 0.17, 0.13, 'honey', s * 0.4, 0, z, { taper: [0.5, 1], lean: [s * 0.03, 0] });
  }
  for (const [x, y, tone] of [[-0.215, 0.27, 'oak'], [0.215, 0.27, 'honey'], [0, 0.614, 'oak']] as const) {
    lying(c, x, y, 0.23, 0.5, tone);
    c.board(0.05, 0.05, 0.1, 'brass', x, y - 0.1, 0.26, { edge: 0, trim: true });
    c.board(0.04, 0.09, 0.04, 'brass', x, y - 0.15, 0.3, { edge: 0, trim: true });
    c.board(0.09, 0.025, 0.03, 'brass', x, y - 0.054, 0.27, { edge: 0, trim: true });
  }
  c.finish(g);
}

// ---------- seats ----------

function chair(g: THREE.Group): void {
  const c = new Craft();
  for (const s of [-1, 1]) {
    // Stout splayed feet, an iron knee under the seat frame.
    c.board(0.15, 0.3, 0.15, 'oak', s * 0.26, 0, 0.24, { taper: [0.8, 0.8] });
    c.board(0.15, 0.09, 0.15, 'petrol', s * 0.262, 0.2, 0.245, { edge: 0 });
    c.stud([s * 0.262, 0.245, 0.32], [0, 0, 1], 0.026);
    // The back post leans back and ends in a cap block.
    c.board(0.13, 1.1, 0.14, 'oak', s * 0.27, 0, -0.23, { lean: [0, -0.09] });
    c.board(0.16, 0.1, 0.17, 'honey', s * 0.27, 1.09, -0.32, { edge: 0.03 });
    c.board(0.17, 0.1, 0.17, 'petrol', s * 0.27, 0.3, -0.257, { edge: 0.014 });
    c.stud([s * 0.356, 0.35, -0.257], [s, 0, 0], 0.03);
  }
  c.board(0.42, 0.07, 0.07, 'chestnut', 0, 0.1, 0.24, { edge: 0 });
  c.board(0.68, 0.13, 0.58, 'honey', 0, 0.285, 0.05, { edge: 0.03, streaks: 2, grain: 'x' });
  for (const x of [-0.12, 0.12]) c.stud([x, 0.35, 0.34], [0, 0, 1], 0.028);
  c.board(0.6, 0.12, 0.5, 'wine', 0, 0.405, 0.075, { edge: 0.05 });
  // Three standing back boards, the middle one highest, on a pinned rail.
  c.at([0, 0.52, -0.272], [-0.082, 0, 0], 1, () => {
    for (const x of [-1, 0, 1]) c.board(0.142, x ? 0.6 : 0.69, 0.07, x ? 'honey' : 'pale', x * 0.142, 0.05, 0, { edge: 0.014 });
    c.board(0.42, 0.1, 0.1, 'pale', 0, 0.53, 0, { edge: 0.02 });
    c.board(0.42, 0.1, 0.1, 'oak', 0, 0.03, 0, { edge: 0.016 });
  });
  c.finish(g);
}

/**
 * The round stool of the seating sheet (24 Dec): a fat round cushion on a thick wooden seat, four stout splayed legs; the bar height has an iron
 * hoop pinned to the legs, the low one wooden rungs. Seat top = h + 0.135.
 */
function stool(c: Craft, h: number, cloth: Tone, leg: Tone = 'amber', hoop = true): void {
  const [foot, head, t] = [0.215, 0.15, 0.125];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(t, h + 0.01, t, leg, sx * foot, 0, sz * foot, { lean: [-sx * (foot - head), -sz * (foot - head)], cuts: 2, streaks: 2, edge: 0.024 });
  c.turn([[0, 0], [0.285, 0], [0.305, 0.022], [0.305, 0.06], [0, 0.06]], 16, 'oak', 0, h - 0.01, 0, { grain: 'x' });
  c.turn([[0, 0], [0.3, 0], [0.33, 0.026], [0.332, 0.052], [0.305, 0.078], [0.24, 0.09], [0, 0.09]], 16, cloth, 0, h + 0.045, 0);
  const y0 = h * 0.34;
  const at = (y: number): number => foot - (foot - head) * (y / h);
  if (!hoop) {
    for (const s of [-1, 1]) {
      c.board(0.065, 0.075, at(y0) * 2, 'chestnut', s * at(y0), y0, 0, { edge: 0.012 });
      c.board(at(y0) * 2, 0.075, 0.065, 'chestnut', 0, y0, s * at(y0), { edge: 0.012 });
    }
    return;
  }
  // The hoop runs round the outside corners of the legs.
  const r = (at(y0) + t / 2 - 0.012) * Math.SQRT2 + 0.004;
  c.turn([[r - 0.018, y0], [r + 0.018, y0], [r + 0.018, y0 + 0.075], [r - 0.018, y0 + 0.075], [r - 0.018, y0]], 16, 'petrol', 0, 0, 0, { trim: true });
  for (const a of [1, 3, 5, 7]) c.stud([Math.cos((a * Math.PI) / 4) * (r + 0.014), y0 + 0.037, Math.sin((a * Math.PI) / 4) * (r + 0.014)], [Math.cos((a * Math.PI) / 4), 0, Math.sin((a * Math.PI) / 4)], 0.03, 'steel');
}

/** The bar stool: seat top 0.695. */
function barStool(g: THREE.Group): void {
  const c = new Craft();
  stool(c, 0.56, 'wine');
  c.finish(g);
}

/** The bard's high stool with the lute leaning on it. */
function bardStool(g: THREE.Group): void {
  const c = new Craft();
  stool(c, 0.72, 'wine', 'amber', false);
  // The lute stands between the front legs, its neck against the seat.
  c.at([0, 0.005, 0.355], [-0.03, 0, 0], 0.76, () => c.turn([[0, 0], [0.1, 0.02], [0.18, 0.1], [0.19, 0.18], [0.12, 0.32], [0.03, 0.4], [0, 0.4]], 10, 'pale', 0, 0, 0, { staves: true }));
  c.beam([0, 0.27, 0.36], [0, 0.86, 0.372], 0.055, 0.04, 'chestnut', { edge: 0.01 });
  c.board(0.09, 0.11, 0.05, 'chestnut', 0, 0.85, 0.372, { edge: 0.014 });
  c.finish(g);
}

function plankStool(g: THREE.Group): void {
  const c = new Craft();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.13, 0.37, 0.13, 'chestnut', sx * 0.235, 0, sz * 0.235, { lean: [-sx * 0.035, -sz * 0.035], cuts: 2 });
  for (const s of [-1, 1]) c.board(0.42, 0.08, 0.06, 'oak', 0, 0.27, s * 0.2, { trim: true });
  deck(c, 0.64, 0.64, 0.48, 0.12, 3, ['honey', 'oak', 'honey']);
  c.finish(g);
}

/** The two slab ends and the pinned stretcher every bench stands on. */
function benchFeet(c: Craft, w: number, h: number, d: number, z = 0): void {
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.24);
    c.board(0.13, h, d, 'chestnut', x, 0, z, { taper: [1, 0.82], cuts: 2, streaks: 1, grain: 'y' });
    c.board(0.07, 0.13, 0.05, 'pale', x + s * 0.095, 0.115, z, { edge: 0.01, trim: true });
  }
  c.board(w - 0.3, 0.09, 0.09, 'oak', 0, 0.13, z, { cuts: 2 });
}

function bench(g: THREE.Group, w: number, style: 'plain' | 'plank' | 'cushion' | 'trestle'): void {
  const c = new Craft();
  if (style === 'plain') {
    // The straight run of the sheet's panelled wall bench: capped posts, standing back boards under a rail, a boxed foot, two pads. Seat top 0.46.
    const k = w / 2;
    for (const s of [-1, 1]) {
      const x = s * (k - 0.1);
      c.board(0.17, 0.96, 0.16, 'amber', x, 0, -0.21, { cuts: 2, streaks: 2 });
      c.board(0.2, 0.1, 0.19, 'oak', x, 0, -0.21, { edge: 0.02 });
      c.board(0.2, 0.09, 0.19, 'oak', x, 0.92, -0.21, { edge: 0.032 });
      c.board(0.15, 0.33, 0.14, 'amber', x, 0, 0.19, { cuts: 2 });
    }
    const n = Math.round(w * 4);
    const bw = (w - 0.34) / n;
    for (let i = 0; i < n; i++) c.board(bw, 0.8, 0.07, i % 3 === 1 ? 'oak' : 'amber', -k + 0.17 + bw * (i + 0.5), 0.08, -0.215, { edge: 0.013, streaks: 2, grain: 'y' });
    c.board(w - 0.3, 0.1, 0.13, 'oak', 0, 0.84, -0.21, { edge: 0.028, cuts: 2 });
    c.board(w - 0.32, 0.17, 0.07, 'chestnut', 0, 0.1, 0.19, { cuts: 2, streaks: 2 });
    c.board(w * 0.97, 0.09, 0.43, 'oak', 0, 0.285, 0.065, { cuts: 2, streaks: 3, edge: 0.024, grain: 'x' });
    for (const s of [-1, 1]) c.board((w - 0.24) / 2, 0.095, 0.38, 'wine', s * (w - 0.24) / 4, 0.365, 0.05, { edge: 0.038 });
    return c.finish(g);
  }
  if (style === 'trestle') {
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.3);
      for (const t of [-1, 1]) c.board(0.13, 0.35, 0.12, 'chestnut', x, 0, t * 0.2, { lean: [0, -t * 0.12], cuts: 2 });
      c.board(0.1, 0.07, 0.3, 'oak', x, 0.12, 0, { trim: true });
    }
    c.board(w - 0.53, 0.08, 0.08, 'oak', 0, 0.115, 0, { cuts: 2 });
    deck(c, w * 0.97, 0.52, 0.46, 0.125, 2, ['honey', 'oak']);
    return c.finish(g);
  }
  if (style === 'plank') {
    benchFeet(c, w, 0.34, 0.46);
    // Three boards with air between them, each held by iron pins.
    [-0.19, 0, 0.19].forEach((z, i) => {
      c.board(w * 0.97 - (i === 1 ? 0.06 : 0), 0.13, 0.168, i === 1 ? 'honey' : 'oak', 0, 0.33, z, { streaks: 2, grain: 'x' });
      for (const s of [-1, 1]) c.stud([s * (w / 2 - 0.24), 0.458, z], [0, 1, 0], 0.03, 'petrol');
    });
    return c.finish(g);
  }
  // The feast bench of the sheet: two pairs of splayed feet, a long stretcher, a thick board and two green pads.
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.2);
    for (const t of [-1, 1]) c.board(0.17, 0.33, 0.15, 'amber', x, 0, t * 0.185, { lean: [-s * 0.035, -t * 0.045], cuts: 2, streaks: 2 });
    c.board(0.09, 0.08, 0.28, 'chestnut', x - s * 0.012, 0.11, 0, { edge: 0.012 });
  }
  c.board(w - 0.42, 0.08, 0.08, 'chestnut', 0, 0.112, 0, { cuts: 2, edge: 0.014 });
  c.board(w * 0.97, 0.115, 0.53, 'oak', 0, 0.31, 0, { edge: 0.028, streaks: 3, cuts: 2 });
  for (const s of [-1, 1]) c.board(w * 0.43, 0.115, 0.44, 'sage', s * w * 0.215, 0.41, 0, { edge: 0.046 });
  c.finish(g);
}

function settle(g: THREE.Group, w: number): void {
  const c = new Craft();
  const k = w / 2;
  for (const s of [-1, 1]) for (const z of [-0.22, 0.24]) c.board(0.17, 0.13, 0.15, 'chestnut', s * (k - 0.17), 0, z, { taper: [0.86, 0.86] });
  c.board(w * 0.9, 0.15, 0.6, 'honey', 0, 0.12, 0.02, { cuts: 2, streaks: 2, edge: 0.026 });
  // The back rises to the middle: standing boards under a bent rail.
  const line: [number, number][] = [[-0.93, 0.98], [-0.55, 1.06], [-0.27, 1.24], [0.27, 1.24], [0.55, 1.06], [0.93, 0.98]].map(([x, y]) => [x! * (k - 0.06), y!]);
  const top = (x: number): number => {
    const i = Math.max(1, line.findIndex((p) => p[0] >= x));
    const [a, b] = [line[i - 1]!, line[i]!];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  };
  const n = Math.max(3, Math.round(w * 3.5));
  const bw = (line[5]![0] * 2) / n;
  for (let i = 0; i < n; i++) {
    const x = line[0]![0] + bw * (i + 0.5);
    c.board(bw, Math.min(top(x - bw * 0.45), top(x + bw * 0.45)) - 0.2, 0.08, i % 2 ? 'oak' : 'honey', x, 0.2, -0.3, { edge: 0.012 });
  }
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uy] = [((b[0] - a[0]) / l) * 0.03, ((b[1] - a[1]) / l) * 0.03];
    c.beam([a[0] - ux, a[1] - uy, -0.3], [b[0] + ux, b[1] + uy, -0.3], 0.12, i % 2 ? 0.14 : 0.137, 'pale', { edge: 0.03 });
  }
  for (const s of [-1, 1]) c.board(0.12, 0.8, 0.13, 'pale', s * line[5]![0], 0.2, -0.3, { edge: 0.026 });
  // Upholstery: three back pads (the middle one higher), three seat cushions.
  const sw = (w - 0.5) / 3;
  for (const i of [-1, 0, 1]) {
    c.board(sw, 0.2, 0.52, 'wine', i * sw, 0.33, 0.08, { edge: 0.045 });
    c.board(sw, i ? 0.48 : 0.62, 0.13, 'wine', i * sw, 0.5, -0.215, { edge: 0.045 });
  }
  for (const s of [-1, 1]) {
    // A rolled arm over a wooden front with brass nails, an iron shoe on every corner.
    const x = s * (k - 0.155);
    c.board(0.17, 0.42, 0.52, 'wine', x, 0.25, 0.02, { edge: 0.02 });
    c.turn([[0, 0], [0.12, 0], [0.135, 0.03], [0.135, 0.53], [0.12, 0.56], [0, 0.56]], 10, 'wine', x, 0.68, -0.245, { rot: [Math.PI / 2, 0, 0] });
    c.board(0.14, 0.46, 0.05, 'honey', x, 0.24, 0.3, { edge: 0.016 });
    c.turn([[0, 0], [0.095, 0], [0.08, 0.03], [0, 0.03]], 8, 'honey', x, 0.68, 0.308, { rot: [Math.PI / 2, 0, 0] });
    c.stud([x, 0.68, 0.337], [0, 0, 1], 0.045);
    for (const y of [0.38, 0.52]) c.stud([x, y, 0.325], [0, 0, 1], 0.026);
    for (const z of [0.27, -0.25]) {
      c.board(0.2, 0.17, 0.14, 'petrol', s * (k - 0.17), 0.11, z, { edge: 0.016 });
      c.stud([s * (k - 0.17), 0.195, z + Math.sign(z) * 0.07], [0, 0, z], 0.028);
    }
  }
  // The sheepskin of the sheet's armchair, thrown over the high middle of the back, between the two sitters.
  c.fleece(0, [[0.66, -0.16, 0.05], [0.76, -0.16, 0.15], [0.88, -0.16, 0.24], [1, -0.16, 0.3], [1.11, -0.17, 0.33], [1.23, -0.235, 0.35], [1.3, -0.3, 0.35], [1.24, -0.365, 0.34], [1.13, -0.365, 0.31], [1.02, -0.355, 0.24], [0.92, -0.35, 0.12]]);
  c.finish(g);
}

// ---------- tables ----------

/** An A-shaped end: two splayed legs under a batten, a cross piece between them. */
function trestleEnd(c: Craft, x: number, d: number, top: number, w = 0.15): void {
  const z = d * 0.4;
  for (const s of [-1, 1]) c.board(w, top - 0.06, 0.15, 'chestnut', x, 0, s * z, { lean: [0, -s * z * 0.42], cuts: 2 });
  c.board(w + 0.03, 0.1, d * 0.8, 'oak', x, top - 0.1, 0, { edge: 0 });
  c.board(w - 0.04, 0.09, d * 0.56, 'oak', x, 0.2, 0, { edge: 0.012 });
}

/** The square tavern table (2 x 1): three oak boards on two A-shaped ends, a wedged stretcher, a woven runner and a candle. Top 0.82. */
function table(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const e = w / 2 - 0.3;
  for (const s of [-1, 1]) {
    trestleEnd(c, s * e, d, 0.69);
    c.board(0.05, 0.15, 0.07, 'pale', s * (e + 0.105), 0.275, 0, { edge: 0.01, trim: true });
  }
  c.board(e * 2 + 0.3, 0.1, 0.09, 'honey', 0, 0.28, 0);
  deck(c, w * 0.98, d * 0.94, 0.82, 0.135, 3, ['amber', 'oak', 'amber']);
  // The runner lies on the boards and hangs over both long sides; cream stripes at its hems.
  c.board(w * 0.36, 0.012, d * 0.955, 'oxblood', 0, 0.82, 0, { edge: 0, trim: true, cuts: 2, grain: 'z' });
  for (const s of [-1, 1]) {
    c.board(w * 0.36, 0.195, 0.014, 'oxblood', 0, 0.632, s * d * 0.4775, { edge: 0, trim: true });
    c.board(w * 0.362, 0.03, 0.02, 'cream', 0, 0.655, s * d * 0.4775, { edge: 0, trim: true });
    c.strip(0.026, d * 0.955, 'cream', s * w * 0.15, 0.836, 0);
  }
  candle(c, g, 0, 0.832, 0);
  c.finish(g);
}

/** The feast table's end: a sledge foot, a stout post that widens to the floor and to the top, a bearer under the boards. */
function pedestal(c: Craft, x: number, d: number): void {
  c.board(0.3, 0.13, d * 0.84, 'chestnut', x, 0, 0, { taper: [0.84, 0.92], edge: 0.026, grain: 'z' });
  c.board(0.21, 0.5, 0.27, 'amber', x, 0.1, 0, { cuts: 2, streaks: 2 });
  for (const s of [-1, 1]) {
    c.board(0.17, 0.2, 0.16, 'amber', x, 0.11, s * 0.17, { lean: [0, -s * 0.08], edge: 0.02 });
    c.board(0.17, 0.2, 0.08, 'amber', x, 0.42, s * 0.15, { lean: [0, s * 0.1], edge: 0.02 });
  }
  c.board(0.26, 0.11, d * 0.76, 'chestnut', x, 0.585, 0, { edge: 0.022, grain: 'z' });
}

function longTable(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const e = w / 2 - 0.82; // between two seats: no knee meets a post
  for (const s of [-1, 1]) {
    pedestal(c, s * e, d);
    c.board(0.06, 0.17, 0.08, 'pale', s * (e + 0.15), 0.255, 0, { edge: 0.012, trim: true });
  }
  c.board(e * 2 + 0.42, 0.11, 0.1, 'oak', 0, 0.285, 0, { cuts: 4, streaks: 2 });
  deck(c, w * 0.985, d * 0.93, 0.82, 0.135, 3, ['oak', 'amber', 'oak'], 0, 3);
  // 28 Dec: two candles between the plates (full mugs on an empty table read as an order). A vase keeps clear of these spots (vaseMotion.ts).
  for (const s of [-1, 1]) candle(c, g, (s * w) / 4, 0.82, 0.1);
  c.finish(g);
}

function trestleTable(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const e = w / 2 - 0.38;
  for (const s of [-1, 1]) {
    // One stout post on a sledge foot: the plainer cousin of the A-shaped ends.
    c.board(0.2, 0.12, d * 0.84, 'chestnut', s * e, 0, 0, { taper: [0.9, 0.94] });
    c.board(0.17, 0.52, 0.24, 'oak', s * e, 0.1, 0, { cuts: 2 });
    c.board(0.17, 0.09, d * 0.76, 'chestnut', s * e, 0.58, 0, {});
    c.board(0.05, 0.16, 0.07, 'pale', s * (e + 0.11), 0.27, 0, { edge: 0.01, trim: true });
  }
  c.board(e * 2 + 0.32, 0.1, 0.09, 'honey', 0, 0.3, 0, { cuts: 2 });
  deck(c, w * 0.98, d * 0.94, 0.8, 0.13, 4, ['oak', 'amber', 'oak', 'amber']);
  // 28 Dec: two woven runners between the three places, the red wool of the everyday table: cream stripes along both sides, deep over both edges, a fringe.
  // Thin: a plate and the guests' map (0.01 over the boards) lie on top of them.
  for (const s of [-1, 1]) {
    const x = (s * w) / 6;
    c.board(0.4, 0.016, d * 0.96, 'oxblood', x, 0.79, 0, { edge: 0, trim: true, cuts: 2, grain: 'z' });
    for (const e of [-1, 1]) c.strip(0.036, d * 0.96, 'cream', x + e * 0.145, 0.8075, 0);
    for (const k of [-1, 1]) {
      const z = k * d * 0.482;
      c.board(0.4, 0.26, 0.016, 'oxblood', x, 0.546, z, { edge: 0, trim: true });
      c.board(0.402, 0.036, 0.022, 'cream', x, 0.585, z, { edge: 0, trim: true });
      for (let i = 0; i < 6; i++) c.board(0.034, 0.055, 0.014, 'cream', x - 0.175 + i * 0.07, 0.495, z, { edge: 0, trim: true });
    }
  }
  c.finish(g);
}

function roundTable(g: THREE.Group, w: number): void {
  const c = new Craft();
  const r = w * 0.47;
  c.turn([[0, 0], [r * 0.96, 0], [r, 0.025], [r, 0.105], [r * 0.975, 0.13], [0, 0.13]], 24, 'oak', 0, 0.69, 0, { boards: 6, tones: ['chestnut', 'chestnut', 'amber', 'oak', 'oak'], grain: 'x' });
  // The joints between its six boards.
  for (let i = -2; i <= 2; i++) c.strip(Math.sqrt(1 - (i / 3) ** 2) * r * 1.92, 0.014, 'walnut', 0, 0.8235, (i / 3) * r);
  // A square post that widens to its foot and to the bearers, on a cross of two sledges.
  c.board(0.27, 0.5, 0.27, 'amber', 0, 0.1, 0, { cuts: 2, streaks: 2 });
  for (let i = 0; i < 4; i++) c.at([0, 0, 0], [0, (i * Math.PI) / 2 + Math.PI / 4, 0], 1, () => {
    c.board(0.17, 0.24, 0.24, 'amber', 0, 0.11, 0.21, { lean: [0, -0.1], taper: [1, 0.6], edge: 0.022 });
    c.board(0.16, 0.22, 0.1, 'amber', 0, 0.4, 0.17, { lean: [0, 0.15], edge: 0.02 });
  });
  for (const a of [0, Math.PI / 2]) {
    c.board(1.06, 0.13, 0.22, 'chestnut', 0, a ? 0.004 : 0, 0, { rot: [0, a + Math.PI / 4, 0], cuts: 2, taper: [0.92, 0.86], edge: 0.026 });
    c.board(1.1, 0.09, 0.16, 'chestnut', 0, a ? 0.604 : 0.6, 0, { rot: [0, a + Math.PI / 4, 0], cuts: 2 });
  }
  candle(c, g, 0, 0.82, 0);
  c.finish(g);
}

// ---------- the bar ----------

/**
 * One run of bar, w cells (24 Dec, sheet herberg-bar): russet panelling between stiles, a dark plinth, an iron foot rail on brackets and a thick
 * honey top. Tiles along x and round corners: nothing leaves the cell.
 */
function barRun(g: THREE.Group, w: number, style: 'bar' | 'counter' | 'extension'): void {
  const c = new Craft();
  c.board(w, 0.78, 0.71, 'russet', 0, 0.15, -0.025, { grain: 'x', edge: 0, flush: 'x' });
  c.board(w, 0.15, 0.8, 'walnut', 0, 0, 0, { flush: 'x', edge: 0.018 });
  const cells = Math.round(w);
  for (let i = 0; i < cells; i++) {
    const x = -w / 2 + i + 0.5;
    // Two fields a cell, each of two standing boards sunk between the stiles; neighbours share the stile at the edge.
    for (const f of [-1, 1]) for (const k of [-1, 1]) c.board(0.2, 0.6, 0.05, k * f > 0 ? 'russet' : 'russetLit', x + f * 0.25 + k * 0.1, 0.24, 0.345, { edge: 0, streaks: 2 });
    for (const s of [-1, 1]) c.board(0.06, 0.58, 0.09, 'russet', x + s * 0.47, 0.24, 0.375, { flush: 'x', edge: 0 });
    c.board(0.1, 0.62, 0.09, 'russet', x, 0.22, 0.375, { edge: 0 });
    // The bracket of the foot rail and its rivet.
    c.board(0.07, 0.17, 0.05, 'petrol', x, 0.1, 0.425, { edge: 0 });
    c.stud([x, 0.235, 0.45], [0, 0, 1], 0.02);
  }
  c.board(w, 0.09, 0.09, 'russetLit', 0, 0.15, 0.378, { flush: 'x', edge: 0.016 });
  c.board(w, 0.11, 0.09, 'russetLit', 0, 0.82, 0.378, { flush: 'x', edge: 0.016 });
  c.board(w, 0.055, 0.055, 'steel', 0, 0.145, 0.4715, { flush: 'x', edge: 0.018 });
  // The top ends exactly on the cell's edges, front too: two bars at a corner meet without overlap. Top 1.12.
  c.board(w, 0.19, 0.32, 'amber', 0, 0.93, -0.32, { flush: 'x', streaks: 2 });
  c.board(w, 0.19, 0.32, 'amber', 0, 0.93, 0, { flush: 'x', streaks: 2 });
  c.board(w, 0.19, 0.34, 'amber', 0, 0.93, 0.33, { flush: 'x', streaks: 2, edge: 0.03 });
  // Staff side: an open shelf under the top with mugs and a cloth.
  c.board(w, 0.52, 0.02, 'walnut', 0, 0.3, -0.39, { edge: 0, trim: true });
  c.board(w - 0.04, 0.05, 0.11, 'oak', 0, 0.55, -0.44, { edge: 0 });
  for (let i = 0; i < Math.max(1, Math.round(w * 2)); i++) c.turn([[0, 0], [0.056, 0], [0.05, 0.13], [0, 0.13]], 6, i % 2 ? 'pewter' : 'royal', -w / 2 + 0.25 + i * 0.5, 0.6, -0.442, { tones: [undefined, undefined, 'dark'] });
  c.board(0.2, 0.24, 0.025, 'royal', w / 2 - 0.2, 0.72, -0.41, { edge: 0, trim: true });
  if (style === 'extension') {
    // A striped bar towel over the front board.
    c.board(0.3, 0.02, 0.2, 'cream', 0.05, 1.115, 0.41, { edge: 0.006, trim: true });
    c.board(0.3, 0.4, 0.024, 'cream', 0.05, 0.735, 0.51, { edge: 0.006, trim: true });
    for (const y of [0.78, 0.86]) c.board(0.304, 0.035, 0.03, 'oxblood', 0.05, y, 0.51, { edge: 0, trim: true });
  }
  if (style === 'counter') {
    const x = w / 2 - 0.3;
    c.turn([[0, 0], [0.14, 0], [0.13, 0.05], [0, 0.05]], 6, 'petrol', x, 1.12, -0.2);
    c.turn([[0, 0], [0.15, 0], [0.06, 0.09], [0, 0.09]], 6, 'petrol', x, 1.36, -0.2);
    c.turn([[0, 0], [0.03, 0], [0.026, 0.04], [0, 0.04]], 6, 'brass', x, 1.445, -0.2);
    rb(g, 0.15, 0.2, 0.15, glow('gold', 0.9), x, 1.165, -0.2, 0.03);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.026, 0.2, 0.026, 'petrol', x + sx * 0.08, 1.165, -0.2 + sz * 0.08, { edge: 0, trim: true });
  }
  c.finish(g);
}

/**
 * The tap stand (sheets v2-tap-*): an oak drip tray with two brass pillars. Each has its level glass built in, open to the front and the back
 * (tavern/barLooks3d.ts fills it), a wide collar with a round cap, and on the outer side the valve with its spout over the mug and the lever.
 */
function tapStand(g: THREE.Group): void {
  const c = new Craft(0.05);
  c.board(0.84, 0.045, 0.5, 'chestnut', 0, 0, 0, { edge: 0.014, streaks: 3 });
  c.board(0.8, 0.025, 0.46, 'oak', 0, 0.045, 0, { edge: 0.01, streaks: 4 });
  // The slots the drops fall through, under both spouts.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.board(0.03, 0.006, 0.2, 'dark', s * (0.26 + i * 0.05), 0.0675, 0.06, { edge: 0, trim: true });
  const z = TAP.pillar.z;
  ([0, 1] as const).forEach((i) => {
    const x = TAP.pillar.x[i];
    const out = i === 0 ? -1 : 1;
    c.turn([[0.125, 0], [0.122, 0.03], [0.086, 0.078], [0.083, 0.13], [0, 0.13]], 10, 'brass', x, 0.07, z);
    for (const a of [-1, 1]) for (const q of [-0.55, 0.55]) c.stud([x + Math.sin(q) * 0.115, 0.11, z + a * Math.cos(q) * 0.115], [Math.sin(q), 0, a * Math.cos(q)], 0.016, 'brass');
    // The glass between two brass staves.
    c.turn([[TAP.glass.r, 0], [TAP.glass.r, 0.38]], 10, 'cream', x, 0.18, z);
    for (const s of [-1, 1]) c.board(0.036, 0.38, 0.125, 'brass', x + s * 0.066, 0.18, z, { edge: 0.012 });
    c.turn([[0, 0], [0.108, 0], [0.108, 0.09], [0.1, 0.1], [0.07, 0.104], [0.056, 0.14], [0, 0.158]], 10, 'brass', x, 0.55, z, { tones: ['brassDark', undefined, undefined, 'brassDark'] });
    // Valve, spout, nozzle.
    const lx = TAP.lever.x[i];
    c.turn([[0, 0], [0.042, 0.016], [0.054, 0.05], [0.042, 0.084], [0, 0.1]], 8, 'brass', lx, 0.55, z);
    c.tube([[lx, 0.6, z], [lx + out * 0.025, 0.6, z + 0.055], [TAP.mug.x[i], 0.565, TAP.mug.z - 0.012], [TAP.mug.x[i], 0.45, TAP.mug.z]], 0.027, 'brass', 7);
    c.turn([[0, 0], [0.036, 0], [0.036, 0.03], [0, 0.03]], 8, 'brassDark', TAP.mug.x[i], TAP.spout, TAP.mug.z);
    tapLever(g, i);
  });
  c.finish(g);
}

// ---------- light, wall, floor ----------

/** The chamber stick: a brass dish with a rolled rim and a ring handle, a fat candle with drips (a real light). */
function lamp(g: THREE.Group): void {
  const c = new Craft(0);
  c.turn([[0, 0], [0.14, 0], [0.2, 0.05], [0.225, 0.055], [0.205, 0.075], [0.13, 0.03], [0, 0.03]], 14, 'brass');
  c.turn([[0, 0], [0.095, 0], [0.085, 0.05], [0, 0.05]], 10, 'brassDark', 0, 0.028, 0);
  c.tube(Array.from({ length: 8 }, (_, i): [number, number, number] => { const a = (i / 8) * Math.PI * 2; return [0.25 + Math.cos(a) * 0.06, 0.092 + Math.sin(a) * 0.06, 0]; }), 0.018, 'brass', 5, true);
  wax(c, 0, 0.07, 0, 0.26, 0.064);
  c.finish(g);
  fire(g, 0, 0.33, 0, 0.07, 1.6, 3);
}

function candleStand(g: THREE.Group): void {
  const c = new Craft(0.05);
  c.turn([[0, 0], [0.23, 0], [0.22, 0.045], [0.1, 0.08], [0.06, 0.13], [0.055, 0.2], [0.09, 0.25], [0.06, 0.3], [0.055, 0.35], [0, 0.35]], 12, 'oak', 0, 0, 0, { tones: ['chestnut', 'chestnut', 'honey'] });
  c.band(0.072, 0.31, 0.34, 0.012, 12, 'petrol', 0, 0, 0, 0.066);
  c.turn([[0, 0], [0.06, 0], [0.16, 0.055], [0.15, 0.07], [0.09, 0.035], [0, 0.035]], 12, 'brass', 0, 0.345, 0);
  wax(c, 0, 0.38, 0, 0.24, 0.068);
  c.finish(g);
  fire(g, 0, 0.62, 0, 0.07, 1.6, 3);
}

/** The wheel chandelier on its wall arm: chains, an iron tyre with spokes and a brass hub, six candles (one is a real light). */
function wheelChandelier(g: THREE.Group, w: number): void {
  const c = new Craft(0);
  const [r, z, y] = [w * 0.3, 0.36, 1.1];
  c.board(0.16, 0.36, 0.08, 'petrol', 0, 1.29, WALL + 0.04, { edge: 0.018 });
  for (const h of [1.35, 1.59]) c.stud([0, h, WALL + 0.08], [0, 0, 1], 0.026);
  c.tube([[0, 1.5, WALL + 0.05], [0, 1.62, 0.12], [0, 1.62, z + 0.03]], 0.04, 'petrol');
  c.turn([[0, 0], [0.05, 0.02], [0.05, 0.06], [0, 0.08]], 6, 'brass', 0, 1.53, z);
  c.turn([[r - 0.03, 0], [r + 0.035, 0], [r + 0.035, 0.085], [r - 0.03, 0.085], [r - 0.03, 0]], 12, 'petrol', 0, y - 0.04, z);
  for (const a of [0, 1, 2]) c.board(r * 2 - 0.02, 0.035, 0.05, 'petrol', 0, y - 0.02, z, { rot: [0, (a * Math.PI) / 3, 0], edge: 0, trim: true });
  c.turn([[0, 0], [0.04, 0], [0.075, 0.05], [0.06, 0.1], [0, 0.12]], 8, 'brass', 0, y - 0.09, z);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const [x, zz] = [Math.cos(a) * r, z + Math.sin(a) * r];
    c.turn([[0, 0], [0.04, 0], [0.075, 0.035], [0, 0.035]], 6, 'brass', x, y + 0.04, zz);
    c.turn([[0, 0], [0.047, 0], [0.042, 0.13], [0, 0.13]], 6, 'wax', x, y + 0.07, zz);
    if (i % 2) c.tube([[0, 1.55, z], [x * 0.86, y + 0.04, z + (zz - z) * 0.86]], 0.014, 'petrol', 4);
    if (i === 1) fire(g, x, y + 0.22, zz, 0.06, 2.2, 3.5);
    else sph(g, 0.034, glow('butter', 1.5), x, y + 0.235, zz);
    c.stud([Math.cos(a + 0.52) * (r + 0.035) * 0.97, y, z + Math.sin(a + 0.52) * (r + 0.035) * 0.97], [Math.cos(a + 0.52), 0, Math.sin(a + 0.52)], 0.022);
  }
  c.finish(g);
}

const WALL = -0.06; // the wall plane (models/wall.ts W)

/** The wall lantern: an iron arm, a short chain, a flared iron roof, four amber panes and a riveted foot. */
function hangingLantern(g: THREE.Group): void {
  const c = new Craft(0);
  const z = 0.28;
  c.board(0.14, 0.34, 0.06, 'petrol', 0, 1.36, WALL + 0.03, { edge: 0.014 });
  for (const y of [1.41, 1.65]) c.stud([0, y, WALL + 0.06], [0, 0, 1], 0.022);
  c.tube([[0, 1.6, WALL + 0.03], [0, 1.64, 0.1], [0, 1.64, 0.34]], 0.032, 'petrol');
  c.tube([[0, 1.44, WALL + 0.05], [0, 1.5, 0.08], [0, 1.62, 0.17]], 0.024, 'petrol', 5);
  c.tube(Array.from({ length: 6 }, (_, i): [number, number, number] => { const a = (i / 6) * Math.PI * 2; return [0, 1.575 + Math.sin(a) * 0.045, z + Math.cos(a) * 0.045]; }), 0.014, 'brass', 4, true);
  c.turn([[0, 0], [0.05, 0], [0.03, 0.06], [0, 0.06]], 6, 'brass', 0, 1.47, z);
  // The roof: a square cone with a flared brim (the ring's first corner stands at 45 degrees).
  c.turn([[0, 0], [0.25, 0], [0.25, 0.03], [0.16, 0.09], [0.05, 0.19], [0, 0.19]], 4, 'petrol', 0, 1.29, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.04, 0.3, 0.04, 'petrol', sx * 0.118, 1.0, z + sz * 0.118, { edge: 0, trim: true });
  c.board(0.31, 0.07, 0.31, 'petrol', 0, 0.94, z, { edge: 0.018 });
  for (const s of [-1, 1]) { c.stud([s * 0.1, 0.975, z + 0.155], [0, 0, 1], 0.02); c.stud([s * 0.155, 0.975, z], [s, 0, 0], 0.02); }
  c.finish(g);
  rb(g, 0.235, 0.3, 0.235, glow('gold', 0.95), 0, 1.0, z, 0.02);
  fire(g, 0, 1.06, z, 0.06, 1.8, 3.5);
}

/** A knotted rug: a brass edge, a broad border of little diamonds, an inner field with a stepped medallion between two small ones, corner pieces and a
 * white fringe. Flat strips laid a hair over each other, so it stays a cloth. `coin` = the shop rug's round medallion. */
function rug(g: THREE.Group, w: number, d: number, field: Tone, heart: Tone, coin = false): void {
  const c = new Craft(0);
  const [W, D] = [w * 0.9, d * 0.9];
  c.board(W, 0.04, D, 'brass', 0, 0, 0, { edge: 0.014 });
  let y = 0.0415;
  const lay = (a: number, b: number, tone: Tone, x = 0, z = 0, turn = 0): void => { c.strip(a, b, tone, x, y, z, turn); };
  const up = (): void => { y += 0.0022; };
  const DIA = Math.PI / 4;
  lay(W - 0.09, D - 0.09, field);
  up();
  // The border: diamonds all round, brass and white by turns.
  const band = Math.min(w, d) * 0.15;
  const [bx, bz] = [W / 2 - 0.045 - band / 2, D / 2 - 0.045 - band / 2];
  const s0 = band * 0.42;
  for (const [len, side, alongX] of [[bx, bz, true], [bz, bx, false]] as const) {
    const n = Math.max(2, Math.round((len * 2) / (band * 1.15)));
    for (const e of [-1, 1]) for (let i = 0; i < n; i++) {
      const at = -len + (2 * len * i) / n;
      const [x, z] = alongX ? [at * e, side * e] : [side * e, -at * e];
      lay(s0, s0, i % 2 ? 'cream' : 'brass', x, z, DIA);
    }
  }
  const [iw, id] = [(bx - band / 2) * 2, (bz - band / 2) * 2];
  lay(iw, id, 'brass');
  up();
  lay(iw - 0.05, id - 0.05, heart);
  up();
  // Corner pieces, two small medallions and the big one.
  const m = Math.min(iw, id);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lay(m * 0.16, m * 0.045, 'brass', sx * (iw / 2 - 0.05 - m * 0.08), sz * (id / 2 - 0.05 - m * 0.022));
    lay(m * 0.045, m * 0.12, 'brass', sx * (iw / 2 - 0.05 - m * 0.022), sz * (id / 2 - 0.05 - m * 0.105));
  }
  const long = iw >= id;
  const off = Math.max(iw, id) * 0.36;
  for (const e of [-1, 1]) lay(m * 0.17, m * 0.17, 'brass', long ? e * off : 0, long ? 0 : e * off, DIA);
  const ring = (r: number, tone: Tone): void => {
    if (coin) for (const t of [0, Math.PI / 8, Math.PI / 4, (3 * Math.PI) / 8]) { lay(r * 1.42, r * 1.42, tone, 0, 0, t); y += 0.0004; }
    else { lay(r * 1.42, r * 1.42, tone, 0, 0, DIA); y += 0.0004; lay(r * 1.18, r * 1.18, tone); }
    up();
  };
  ring(m * 0.38, 'brass');
  for (const e of [-1, 1]) lay(m * 0.085, m * 0.085, field, long ? e * off : 0, long ? 0 : e * off, DIA);
  ring(m * 0.33, field);
  ring(m * 0.2, 'cream');
  ring(m * 0.15, coin ? 'brass' : 'oxblood');
  lay(m * 0.09, m * 0.09, coin ? field : 'brass', 0, 0, DIA);
  const n = Math.round(D / 0.11);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) c.board(w * 0.04, 0.022, 0.06, 'cream', s * (W / 2 + w * 0.02 - 0.006), 0, -D / 2 + (D * (i + 0.5)) / n, { edge: 0, trim: true });
  c.finish(g);
}

export const TAVERN_CRAFT_MODELS: Record<string, Build> = {
  chair,
  table,
  long_table: longTable,
  trestle_table: trestleTable,
  round_table: (g, w) => roundTable(g, w),
  bench: (g, w) => bench(g, w, 'plain'),
  plank_bench: (g, w) => bench(g, w, 'plank'),
  cushion_bench: (g, w) => bench(g, w, 'cushion'),
  trestle_bench: (g, w) => bench(g, w, 'trestle'),
  bar_stool: barStool,
  hearth_stool: (g) => { const c = new Craft(); stool(c, 0.385, 'sage', 'amber', false); c.finish(g); },
  plank_stool: plankStool,
  sofa: (g, w) => settle(g, w),
  barrel,
  bard_stool: bardStool,
  farm_barrel: farmBarrel,
  barrel_table: barrelTable,
  keg_rack: kegRack,
  cellar_cask: cellarCask,
  keg_stack: kegStack,
  bar: (g) => barRun(g, 1, 'bar'),
  counter: (g, w) => barRun(g, w, 'counter'),
  counter_ext: (g) => barRun(g, 1, 'extension'),
  tap_stand: tapStand,
  lamp,
  candle_stand: candleStand,
  hanging_lantern: hangingLantern,
  iron_chandelier: (g, w) => wheelChandelier(g, w),
  rug: (g, w, d) => rug(g, w, d, 'oxblood', 'navy'),
  shop_rug: (g, w, d) => rug(g, w, d, 'forest', 'oxblood', true),
};
