// THE COMMON TAVERN SET (24 Dec, ranks 3 and 4 of 'Modellen opnieuw'; built with models/craft.ts from the owner's reference sheet): the seats and
// tables, the casks, the bar and its taps, mugs and candles as one carpenter's work: honey oak boards, petrol iron with rivets, old brass,
// oxblood cloth. Interest comes from planks, grain, wear and ironwork: no emblem, mark or motif on any piece (owner 24 Dec).
// 28 Dec (owner: an old medieval tavern, less childish): chair, bench, bar stool, settle, table, bar, tap stand and rug are dark worn oak, black iron,
// cracked leather and faded wool now; no puffy cushions, no party cloth.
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

/** A fat candle with drips on a metal dish; the flame stands at y + 0.04 + h. */
function candle(c: Craft, g: THREE.Object3D, x: number, y: number, z: number, h = 0.2, light = 0, r = 0.055, dish: Tone = 'brass'): void {
  c.turn([[0, 0], [r * 1.7, 0], [r * 2.5, 0.036], [r * 2.2, 0.04], [r * 1.5, 0.018], [0, 0.018]], 10, dish, x, y, z);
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
    c.board(0.125, 0.4, 0.125, 'oldOakDark', s * 0.255, 0, 0.245, { lean: [-s * 0.012, 0] });
    // The back post leans back; the left one was sawn a little longer.
    c.board(0.12, s < 0 ? 1.16 : 1.12, 0.125, 'oldOakDark', s * 0.265, 0, -0.22, { lean: [0, -0.1], cuts: 2 });
    c.board(0.07, 0.075, 0.4, 'oldOak', s * 0.262, 0.15, 0.01, { edge: 0 });
    // The pegs that hold the seat frame: their pale ends stick out of the legs.
    for (const z of [0.245, -0.247]) c.board(0.036, 0.042, 0.042, 'pale', s * 0.327, 0.32, z, { edge: 0, trim: true });
  }
  c.board(0.42, 0.075, 0.065, 'oldOak', 0, 0.2, 0.245, { edge: 0.014 });
  // Two seat boards that do not quite meet, and an old red cushion nailed on with brass.
  c.board(0.68, 0.1, 0.285, 'castleOak', 0, 0.385, 0.2, { streaks: 2, grain: 'x', edge: 0.026 });
  c.board(0.65, 0.096, 0.27, 'oldOakLit', 0, 0.385, -0.082, { streaks: 2, grain: 'x', edge: 0.026 });
  c.board(0.56, 0.055, 0.45, 'cushion', 0, 0.476, 0.07, { edge: 0.024, streaks: 2 });
  c.strip(0.26, 0.17, 'cushionWorn', 0.01, 0.532, 0.09, 0.12); // worn pale where people sit
  for (const x of [-0.2, 0, 0.2]) c.stud([x, 0.502, 0.294], [0, 0, 1], 0.02, 'brass');
  // Three slats, no two the same, between two rails that are pegged to the posts.
  c.at([0, 0.52, -0.272], [-0.089, 0, 0], 1, () => {
    c.board(0.13, 0.56, 0.05, 'oldOakLit', -0.142, 0.03, 0, { edge: 0, streaks: 2, rot: [0, 0, 0.025] });
    c.board(0.12, 0.6, 0.05, 'castleOak', 0.004, 0.03, 0, { edge: 0, streaks: 2, rot: [0, 0, -0.018] });
    c.board(0.135, 0.55, 0.05, 'oldOak', 0.143, 0.03, 0, { edge: 0, streaks: 2, rot: [0, 0, 0.012] });
    c.sawn([[-0.215, 0.42], [0.215, 0.43], [0.215, 0.55], [0.1, 0.572], [-0.08, 0.55], [-0.215, 0.575]], 0.085, 'castleOak', 0, 0, 0, { edge: 0.018, grain: 'x' });
    c.board(0.42, 0.085, 0.08, 'oldOakDark', 0, 0.05, 0, { edge: 0.016 });
    for (const s of [-1, 1]) for (const f of [-1, 1]) c.board(0.034, 0.034, 0.02, 'pale', s * 0.262, 0.475, f * 0.063, { edge: 0, trim: true });
  });
  c.finish(g);
}

/**
 * The round stool of the seating sheet (24 Dec): a fat round cushion on a thick wooden seat, four stout splayed legs; the bar height has an iron
 * hoop pinned to the legs, the low one wooden rungs. Seat top = h + 0.135.
 */
function stool(c: Craft, h: number, cloth: Tone, leg: Tone = 'amber', hoop = true): void {
  const [foot, head, t] = [0.215, 0.15, 0.125];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(t, h + 0.01, t, leg, sx * foot, 0, sz * foot, { lean: [-sx * (foot - head), -sz * (foot - head)], cuts: 2, streaks: 2, edge: 0.024, open: ['+y'] });
  c.turn([[0, 0], [0.285, 0], [0.305, 0.022], [0.305, 0.06], [0, 0.06]], 16, 'oak', 0, h - 0.01, 0, { grain: 'x' });
  c.turn([[0, 0], [0.3, 0], [0.33, 0.026], [0.332, 0.052], [0.305, 0.078], [0.24, 0.09], [0, 0.09]], 16, cloth, 0, h + 0.045, 0);
  const y0 = h * 0.34;
  const at = (y: number): number => foot - (foot - head) * (y / h);
  if (!hoop) {
    for (const s of [-1, 1]) {
      c.board(0.065, 0.075, at(y0) * 2, 'chestnut', s * at(y0), y0, 0, { edge: 0.012, open: ['-z', '+z'] });
      c.board(at(y0) * 2, 0.075, 0.065, 'chestnut', 0, y0, s * at(y0), { edge: 0.012, open: ['-x', '+x'] });
    }
    return;
  }
  // The hoop runs round the outside corners of the legs.
  const r = (at(y0) + t / 2 - 0.012) * Math.SQRT2 + 0.004;
  c.turn([[r - 0.018, y0], [r + 0.018, y0], [r + 0.018, y0 + 0.075], [r - 0.018, y0 + 0.075], [r - 0.018, y0]], 16, 'petrol', 0, 0, 0, { trim: true });
  for (const a of [1, 3, 5, 7]) c.stud([Math.cos((a * Math.PI) / 4) * (r + 0.014), y0 + 0.037, Math.sin((a * Math.PI) / 4) * (r + 0.014)], [Math.cos((a * Math.PI) / 4), 0, Math.sin((a * Math.PI) / 4)], 0.03, 'steel');
}

/** The bar stool: a worn round of oak on three splayed legs, held by black iron. Seat top 0.69. */
function barStool(g: THREE.Group): void {
  const c = new Craft();
  const [foot, head, h] = [0.265, 0.15, 0.6];
  const y0 = 0.2;
  for (let i = 0; i < 3; i++) c.at([0, 0, 0], [0, (i * Math.PI * 2) / 3, 0], 1, () => {
    c.board(0.12, h + 0.01, 0.12, 'oldOakDark', 0, 0, foot, { lean: [0, head - foot], cuts: 3, streaks: 2, edge: 0.03 });
    // The iron shoe under the hoop, a brass nail in the cushion over the leg.
    c.stud([0, y0 + 0.035, foot - (foot - head) * (y0 / h) + 0.088], [0, 0, 1], 0.028, 'castLit');
    c.stud([0, h + 0.084, 0.287], [0, 0, 1], 0.018, 'brass');
  });
  // One thick round of oak with a flat red cushion nailed on it.
  c.turn([[0, 0], [0.27, 0], [0.305, 0.03], [0.305, 0.066], [0.285, 0.072], [0.288, 0.094], [0.245, 0.112], [0, 0.104]], 18, 'castleOak', 0, h, 0, { grain: 'x', tones: ['oldOakDark', 'oldOakDark', 'castleOak', 'castleOakLit', 'cushionDark', 'cushion', 'cushion'] });
  c.band(0.304, 0.028, 0.072, 0.011, 18, 'cast', 0, h, 0);
  // The hoop the feet rest on.
  const r = foot - (foot - head) * (y0 / h) + 0.066;
  c.turn([[r - 0.012, y0], [r + 0.018, y0], [r + 0.018, y0 + 0.07], [r - 0.012, y0 + 0.07], [r - 0.012, y0]], 18, 'cast', 0, 0, 0, { trim: true });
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
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.board(0.13, 0.37, 0.13, 'chestnut', sx * 0.235, 0, sz * 0.235, { lean: [-sx * 0.035, -sz * 0.035], cuts: 2, open: ['+y'] });
  for (const s of [-1, 1]) c.board(0.42, 0.08, 0.06, 'oak', 0, 0.27, s * 0.2, { trim: true, open: ['-x', '+x'] });
  deck(c, 0.64, 0.64, 0.48, 0.12, 3, ['honey', 'oak', 'honey']);
  c.finish(g);
}

/** The two slab ends and the pinned stretcher every bench stands on. */
function benchFeet(c: Craft, w: number, h: number, d: number, z = 0): void {
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.24);
    c.board(0.13, h, d, 'chestnut', x, 0, z, { taper: [1, 0.82], cuts: 2, streaks: 1, grain: 'y' });
    c.board(0.07, 0.13, 0.05, 'pale', x + s * 0.095, 0.115, z, { edge: 0, trim: true });
  }
  c.board(w - 0.3, 0.09, 0.09, 'oak', 0, 0.13, z, { cuts: 2 });
}

function bench(g: THREE.Group, w: number, style: 'plain' | 'plank' | 'cushion' | 'trestle'): void {
  const c = new Craft();
  if (style === 'plain') {
    // The old settle bench (28 Dec): two slab ends that carry a low back of two boards, one thick plank to sit on with two old red cushions. Seat top 0.45.
    const k = w / 2;
    for (const s of [-1, 1]) {
      const x = s * (k - 0.13);
      c.sawn([[0, 0], [0.13, 0], [0.18, 0.07], [0.33, 0.07], [0.38, 0], [0.52, 0], [0.5, 0.34], [0.17, 0.34], [0.13, 0.5], [0.105, 0.86], [0.07, 0.89], [0, 0.89]], 0.12, 'oldOakDark', x, 0, -0.27, { rot: [0, -Math.PI / 2, 0], edge: 0.022 });
      c.board(0.05, 0.13, 0.055, 'pale', x + s * 0.078, 0.145, 0, { edge: 0, trim: true });
      for (const y of [0.6, 0.77]) c.stud([x, y, -0.142], [0, 0, 1], 0.026, 'cast');
    }
    c.board(w - 0.24, 0.1, 0.075, 'oldOak', 0, 0.16, 0, { cuts: 2, streaks: 2 });
    c.board(w * 0.97, 0.115, 0.31, 'castleOak', 0, 0.335, 0.12, { cuts: 2, streaks: 3, edge: 0.03, grain: 'x' });
    c.board(w * 0.95, 0.105, 0.17, 'oldOakLit', 0, 0.335, -0.125, { cuts: 2, streaks: 2, edge: 0.026, grain: 'x' });
    // The two back boards: the upper one was once split and mended with an iron strap.
    c.board(w * 0.965, 0.155, 0.065, 'oldOak', 0, 0.52, -0.205, { cuts: 2, streaks: 2, edge: 0.02 });
    c.board(w * 0.975, 0.18, 0.07, 'castleOak', 0, 0.695, -0.212, { cuts: 2, streaks: 2, edge: 0.03, rot: [0, 0, 0.006] });
    c.board(0.075, 0.2, 0.095, 'cast', w * 0.16, 0.684, -0.212, { edge: 0.012 });
    for (const f of [-1, 1]) for (const y of [0.735, 0.825]) c.stud([w * 0.16, y, -0.212 + f * 0.047], [0, 0, f], 0.02, 'castLit');
    // Two flat red cushions, not quite the same length, worn pale in the middle.
    for (const [x, l] of [[-w * 0.215, w * 0.4], [w * 0.222, w * 0.375]] as const) {
      c.board(l, 0.06, 0.38, 'cushion', x, 0.446, 0.06, { edge: 0.024, streaks: 2, cuts: 2, grain: 'x' });
      c.strip(l * 0.5, 0.14, 'cushionWorn', x + 0.01, 0.5075, 0.08, 0.06);
      for (const k of [-1, 1]) c.stud([x + k * l * 0.36, 0.476, 0.25], [0, 0, 1], 0.02, 'brass');
    }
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
    for (const t of [-1, 1]) c.board(0.17, 0.33, 0.15, 'amber', x, 0, t * 0.185, { lean: [-s * 0.035, -t * 0.045], cuts: 2, streaks: 2, open: ['+y'] });
    c.board(0.09, 0.08, 0.28, 'chestnut', x - s * 0.012, 0.11, 0, { edge: 0.012, open: ['-z', '+z'] });
  }
  c.board(w - 0.42, 0.08, 0.08, 'chestnut', 0, 0.112, 0, { cuts: 2, edge: 0.014 });
  c.board(w * 0.97, 0.115, 0.53, 'oak', 0, 0.31, 0, { edge: 0.028, streaks: 3, cuts: 2 });
  for (const s of [-1, 1]) c.board(w * 0.43, 0.115, 0.44, 'sage', s * w * 0.215, 0.41, 0, { edge: 0.046 });
  c.finish(g);
}

function settle(g: THREE.Group, w: number): void {
  // The tall settle of an old tavern (28 Dec): two sawn ends with straight arms and wings against the draught, a boarded back, a boxed seat and
  // one long red cushion with brass nails. Seat top 0.53.
  const c = new Craft();
  const k = w / 2;
  for (const s of [-1, 1]) {
    const x = s * (k - 0.1);
    c.sawn([[0, 0], [0.13, 0], [0.17, 0.06], [0.5, 0.06], [0.54, 0], [0.66, 0], [0.66, 0.66], [0.3, 0.66], [0.235, 0.76], [0.24, 1.16], [0.17, 1.27], [0, 1.27]], 0.11, 'oldOakDark', x, 0, -0.36, { rot: [0, -Math.PI / 2, 0], edge: 0.024 });
    // The arm: a straight board, worn pale where the hands lie; a pegged iron corner under it.
    c.board(0.17, 0.065, 0.46, 'castleOakLit', x, 0.655, 0.095, { edge: 0.024, streaks: 2 });
    c.board(0.135, 0.13, 0.05, 'cast', x, 0.1, 0.295, { edge: 0.012 });
    c.stud([x, 0.165, 0.322], [0, 0, 1], 0.026, 'castLit');
    for (const y of [0.4, 0.52]) c.board(0.04, 0.04, 0.03, 'pale', x, y, 0.305, { edge: 0, trim: true, open: ['-z'] });
  }
  const n = Math.max(4, Math.round(w * 3));
  const bw = (w - 0.3) / n;
  const wood: readonly Tone[] = ['castleOak', 'oldOak', 'oldOakLit', 'castleOak', 'oldOak'];
  for (let i = 0; i < n; i++) {
    const x = -(w - 0.3) / 2 + bw * (i + 0.5);
    c.board(bw, 1.1, 0.06, wood[i % 5]!, x, 0.1, -0.29 + (i % 2) * 0.008, { edge: 0.013, streaks: 2, grain: 'y', open: ['+y'] });
    c.board(bw, 0.3, 0.05, wood[(i + 2) % 5]!, x, 0.09, 0.24 + (i % 2) * 0.006, { edge: 0.012, streaks: 2, grain: 'y', open: ['+y', '-z'] });
  }
  // Rails: the crest is thick and dips in the middle, where people lean.
  c.sawn([[-k + 0.05, 1.17], [k - 0.05, 1.17], [k - 0.05, 1.31], [k * 0.45, 1.3], [0, 1.275], [-k * 0.45, 1.3], [-k + 0.05, 1.315]], 0.15, 'castleOak', 0, 0, -0.29, { edge: 0.03, grain: 'x' });
  c.board(w - 0.3, 0.1, 0.09, 'oldOakDark', 0, 0.62, -0.285, { cuts: 2, streaks: 2, edge: 0.018 });
  c.board(w - 0.24, 0.07, 0.56, 'castleOak', 0, 0.375, 0.015, { streaks: 3, edge: 0.02, grain: 'x' });
  // One cushion: flat, sat through, its seams split.
  const cw = w - 0.36;
  c.board(cw, 0.1, 0.48, 'cushion', 0, 0.436, 0.03, { edge: 0.036, streaks: 3, grain: 'x' });
  for (const [x, z, l, a] of [[-0.3, 0.11, 0.22, 0.4], [-0.2, 0.05, 0.13, -0.5], [0.22, 0.14, 0.2, -0.3], [0.33, 0.02, 0.15, 0.5], [0.02, -0.06, 0.17, 0.15]] as const) c.strip(l, 0.01, l > 0.16 ? 'cushionDark' : 'cushionWorn', x * cw * 1.1, 0.5365, z, a * 0.6);
  for (let i = 0; i < 5; i++) c.stud([(i - 2) * cw * 0.215, 0.487, 0.269], [0, 0, 1], 0.024, 'brass');
  // An old patch, sewn on.
  c.board(0.15, 0.012, 0.13, 'dyeBlue', cw * 0.36, 0.529, 0.13, { edge: 0.004, trim: true, rot: [0, 0.2, 0] });
  c.finish(g);
}

// ---------- tables ----------

/** An A-shaped end: two splayed legs under a batten, a cross piece between them. */
function trestleEnd(c: Craft, x: number, d: number, top: number, w = 0.15): void {
  const z = d * 0.4;
  for (const s of [-1, 1]) {
    c.board(w, top - 0.06, 0.15, 'oldOakDark', x, 0, s * z, { lean: [0, -s * z * 0.42], cuts: 2 });
    // The peg through the foot and the cross piece.
    for (const e of [-1, 1]) c.board(0.03, 0.045, 0.045, 'pale', x + e * (w / 2 + 0.004), 0.222, s * z * 0.855, { edge: 0, trim: true });
  }
  c.board(w + 0.03, 0.11, d * 0.8, 'oldOak', x, top - 0.11, 0, { edge: 0 });
  c.board(w - 0.04, 0.09, d * 0.56, 'oldOak', x, 0.2, 0, { edge: 0.012 });
}

/** The square tavern table (2 x 1): rough oak boards of unequal length on two pegged A-shaped ends, a wedged stretcher and a candle; beer has stained the wood. Top 0.82. */
function table(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const e = w / 2 - 0.3;
  for (const s of [-1, 1]) {
    trestleEnd(c, s * e, d, 0.69);
    c.board(0.05, 0.17, 0.07, 'pale', s * (e + 0.105), 0.265, 0, { edge: 0, trim: true });
  }
  c.board(e * 2 + 0.3, 0.1, 0.09, 'castleOak', 0, 0.28, 0, { edge: 0.014 });
  c.board(w * 0.95, 0.09, d * 0.86, 'oldOakDark', 0, 0.69, 0, { edge: 0 });
  // Three boards, none as wide or as long as the next; the joints between them have gone dark.
  const W = w * 0.98;
  for (const [z, b, l, x, tone] of [[-0.312, 0.292, 0.985, 0.004, 'castleOak'], [0.012, 0.332, 1, 0, 'castleOakLit'], [0.33, 0.28, 0.972, -0.01, 'castleOak']] as const)
    c.board(W * l, 0.125, b * d, tone, x * w, 0.695, z * d, { grain: 'x', streaks: 3, cuts: 2, edge: 0.028 });
  // Black iron over both ends of the boards.
  for (const s of [-1, 1]) for (const z of [-0.312, 0.012, 0.33]) c.stud([s * e, 0.82, z * d], [0, 1, 0], 0.028, 'cast');
  // Mug rings and the dark of spilled ale at the edge.
  for (const [x, z] of [[-0.27, 0.13], [0.3, -0.16]] as const) c.turn([[0.082, 0], [0.066, 0]], 12, 'oldOak', x * w, 0.823, z * d, { trim: true });
  c.strip(0.2, 0.05, 'oldOak', w * 0.2, 0.823, d * 0.42);
  c.strip(0.28, 0.035, 'oldOak', -w * 0.16, 0.823, -d * 0.425);
  candle(c, g, 0, 0.82, 0, 0.2, 0, 0.055, 'brass');
  c.finish(g);
}

/** The long table's end: a sledge foot, a stout post that widens to the floor and to the top, a bearer under the boards. */
function pedestal(c: Craft, x: number, d: number): void {
  c.board(0.3, 0.13, d * 0.84, 'oldOakDark', x, 0, 0, { taper: [0.84, 0.92], edge: 0.026, grain: 'z' });
  c.board(0.21, 0.5, 0.27, 'oldOak', x, 0.1, 0, { cuts: 2, streaks: 2 });
  for (const s of [-1, 1]) {
    c.board(0.17, 0.2, 0.16, 'oldOak', x, 0.11, s * 0.17, { lean: [0, -s * 0.08], edge: 0.02 });
    c.board(0.17, 0.2, 0.08, 'oldOak', x, 0.42, s * 0.15, { lean: [0, s * 0.1], edge: 0.02 });
  }
  c.board(0.26, 0.11, d * 0.76, 'oldOakDark', x, 0.585, 0, { edge: 0.022, grain: 'z' });
}

/** Three broad boards, none as wide or as long as the next, over a dark underlay, with iron nails over both ends (28 Dec, as the square table). */
function oldBoards(c: Craft, w: number, d: number, top: number, th: number, ends: number, cuts: number): void {
  c.board(w * 0.96, th * 0.7, d * 0.86, 'oldOakDark', 0, top - th, 0, { edge: 0, cuts });
  for (const [z, b, l, x, tone] of [[-0.312, 0.292, 0.985, 0.004, 'castleOak'], [0.012, 0.332, 0.996, 0, 'castleOakLit'], [0.33, 0.28, 0.974, -0.005, 'castleOak']] as const) {
    c.board(w * l, th * 0.95, b * d, tone, x * w, top - th * 0.95, z * d, { grain: 'x', streaks: 3, cuts, edge: 0.028 });
    for (const s of [-1, 1]) c.stud([s * ends, top, z * d], [0, 1, 0], 0.028, 'cast');
  }
}
/** Where a wet mug stood: a dark ring in the wood. */
const mugRing = (c: Craft, x: number, y: number, z: number): unknown => c.turn([[0.082, 0], [0.066, 0]], 12, 'oldOak', x, y, z, { trim: true });

function longTable(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const e = w / 2 - 0.82; // between two seats: no knee meets a post
  for (const s of [-1, 1]) {
    pedestal(c, s * e, d);
    c.board(0.06, 0.17, 0.08, 'pale', s * (e + 0.15), 0.255, 0, { edge: 0.012, trim: true });
  }
  c.board(e * 2 + 0.42, 0.11, 0.1, 'castleOak', 0, 0.285, 0, { cuts: 4, streaks: 2 });
  oldBoards(c, w * 0.985, d, 0.82, 0.135, e, 3);
  for (const [x, z] of [[-0.36, -0.2], [0.09, 0.24], [0.38, -0.16]] as const) mugRing(c, x * w, 0.823, z * d);
  // A cream linen runner down the middle, a red line along both edges; as thin as the mug rings, so plates lie on it.
  c.strip(w * 0.8, 0.3, 'linen', 0, 0.8225, 0);
  for (const k of [-1, 1]) c.strip(w * 0.8, 0.03, 'cushion', 0, 0.8235, k * 0.115);
  // 28 Dec: two candles between the plates (full mugs on an empty table read as an order). A vase keeps clear of these spots (vaseMotion.ts).
  for (const s of [-1, 1]) candle(c, g, (s * w) / 4, 0.82, 0.1, 0.2, 0, 0.055, 'brass');
  c.finish(g);
}

function trestleTable(g: THREE.Group, w: number, d: number): void {
  const c = new Craft();
  const e = w / 2 - 0.38;
  for (const s of [-1, 1]) {
    // One stout post on a sledge foot: the plainer cousin of the A-shaped ends.
    c.board(0.2, 0.12, d * 0.84, 'oldOakDark', s * e, 0, 0, { taper: [0.9, 0.94] });
    c.board(0.17, 0.52, 0.24, 'oldOak', s * e, 0.1, 0, { cuts: 2 });
    c.board(0.17, 0.09, d * 0.76, 'oldOakDark', s * e, 0.58, 0, {});
    c.board(0.05, 0.16, 0.07, 'pale', s * (e + 0.11), 0.27, 0, { edge: 0, trim: true });
  }
  c.board(e * 2 + 0.32, 0.1, 0.09, 'castleOak', 0, 0.3, 0, { cuts: 2 });
  oldBoards(c, w * 0.98, d, 0.8, 0.13, e, 2);
  // Two homespun cloths between the three places: deep blue with one cream band, hung a little uneven, no fringe.
  // Thin: a plate and the guests' map (0.01 over the boards) lie on top of them.
  for (const s of [-1, 1]) {
    const x = (s * w) / 6;
    c.board(0.36, 0.016, d * 0.96, 'dyeBlue', x, 0.79, 0, { edge: 0, trim: true, cuts: 2, grain: 'z' });
    c.strip(0.05, d * 0.96, 'undyed', x - 0.1, 0.8075, 0);
    for (const k of [-1, 1]) {
      const h = 0.19 + (s === k ? 0.035 : 0);
      c.board(0.36, h, 0.016, 'dyeBlue', x, 0.806 - h, k * d * 0.482, { edge: 0, trim: true });
      c.board(0.05, h - 0.004, 0.02, 'undyed', x - 0.1, 0.808 - h, k * d * 0.482, { edge: 0, trim: true });
    }
  }
  c.finish(g);
}

function roundTable(g: THREE.Group, w: number): void {
  const c = new Craft();
  const r = w * 0.47;
  c.turn([[0, 0], [r * 0.96, 0], [r, 0.025], [r, 0.105], [r * 0.975, 0.13], [0, 0.13]], 24, 'castleOak', 0, 0.69, 0, { boards: 6, tones: ['oldOakDark', 'oldOakDark', 'oldOak', 'castleOakLit', 'castleOak'], grain: 'x' });
  // The joints between its six boards.
  for (let i = -2; i <= 2; i++) c.strip(Math.sqrt(1 - (i / 3) ** 2) * r * 1.92, 0.018, 'walnut', 0, 0.8235, (i / 3) * r);
  // A round green cloth under the candle, its hem in ochre.
  c.turn([[r * 0.5, 0], [r * 0.44, 0.0005]], 24, 'dyeOchre', 0, 0.8245, 0, { trim: true });
  c.turn([[r * 0.44, 0], [0, 0.0005]], 24, 'dyeGreen', 0, 0.825, 0, { trim: true });
  for (const [x, z] of [[-0.62, 0.42], [0.5, 0.6]] as const) mugRing(c, x * r, 0.8245, z * r);
  // A square post that widens to its foot and to the bearers, on a cross of two sledges.
  c.board(0.27, 0.5, 0.27, 'oldOak', 0, 0.1, 0, { cuts: 2, streaks: 2 });
  for (let i = 0; i < 4; i++) c.at([0, 0, 0], [0, (i * Math.PI) / 2 + Math.PI / 4, 0], 1, () => {
    c.board(0.17, 0.24, 0.24, 'oldOak', 0, 0.11, 0.21, { lean: [0, -0.1], taper: [1, 0.6], edge: 0.022 });
    c.board(0.16, 0.22, 0.1, 'oldOak', 0, 0.4, 0.17, { lean: [0, 0.15], edge: 0.02 });
  });
  for (const a of [0, Math.PI / 2]) {
    c.board(1.06, 0.13, 0.22, 'oldOakDark', 0, a ? 0.004 : 0, 0, { rot: [0, a + Math.PI / 4, 0], cuts: 2, taper: [0.92, 0.86], edge: 0.026 });
    c.board(1.1, 0.09, 0.16, 'oldOakDark', 0, a ? 0.604 : 0.6, 0, { rot: [0, a + Math.PI / 4, 0], cuts: 2 });
  }
  candle(c, g, 0, 0.82, 0, 0.2, 0, 0.055, 'brass');
  c.finish(g);
}

// ---------- the bar ----------

/**
 * One run of bar, w cells (28 Dec): broad boards in old green milk paint behind two black iron straps, a heavy post on every joint, a timber foot rail and a
 * thick top whose serving edge is worn pale. Tiles along x and round corners: nothing leaves the cell.
 */
function barRun(g: THREE.Group, w: number, style: 'bar' | 'counter' | 'extension'): void {
  const c = new Craft();
  c.board(w, 0.78, 0.71, 'oldOakDark', 0, 0.15, -0.025, { grain: 'x', edge: 0, flush: 'x' });
  c.board(w, 0.15, 0.8, 'walnut', 0, 0, 0, { flush: 'x', edge: 0.018 });
  const cells = Math.round(w);
  for (let i = 0; i < cells; i++) {
    const x = -w / 2 + i + 0.5;
    // Three broad boards a cell, each a little proud or shy of the next, one mended shorter; neighbours share the post at the edge.
    for (const [k, bw, tone, z] of [[-0.258, 0.262, 'barGreenLit', 0], [0.004, 0.258, 'barGreen', 0.008], [0.262, 0.255, 'barGreenLit', -0.004]] as const) c.board(bw, 0.69, 0.05, tone, x + k, 0.15, 0.352 + z, { edge: 0, streaks: 3 });
    for (const s of [-1, 1]) c.board(0.11, 0.78, 0.1, 'oldOakDark', x + s * 0.445, 0.15, 0.396, { flush: 'x', edge: 0, streaks: 2 });
    for (const y of [0.3, 0.7]) {
      c.board(0.78, 0.075, 0.024, 'ironDark', x, y, 0.396, { edge: 0 });
      for (const k of [-0.26, 0.26]) c.stud([x + k, y + 0.0375, 0.4085], [0, 0, 1], 0.024, 'castLit');
    }
    // The iron bracket of the foot rail.
    c.board(0.075, 0.1, 0.065, 'ironDark', x, 0.085, 0.425, { edge: 0 });
  }
  c.board(w, 0.1, 0.11, 'oldOak', 0, 0.83, 0.392, { flush: 'x', edge: 0.018, streaks: 2 });
  c.board(w, 0.07, 0.066, 'castleOak', 0, 0.137, 0.4655, { flush: 'x', edge: 0.022, cuts: cells });
  // The top ends exactly on the cell's edges, front too: two bars at a corner meet without overlap. Top 1.12.
  c.board(w, 0.19, 0.32, 'castleOak', 0, 0.93, -0.32, { flush: 'x', streaks: 3 });
  c.board(w, 0.19, 0.32, 'oldOakLit', 0, 0.93, 0, { flush: 'x', streaks: 3 });
  c.board(w, 0.19, 0.34, 'castleOakLit', 0, 0.93, 0.33, { flush: 'x', streaks: 3, edge: 0.045 });
  // Staff side: an open shelf under the top with mugs and a cloth.
  c.board(w, 0.52, 0.02, 'walnut', 0, 0.3, -0.39, { edge: 0, trim: true });
  c.board(w - 0.04, 0.05, 0.11, 'castleOak', 0, 0.55, -0.44, { edge: 0 });
  for (let i = 0; i < Math.max(1, Math.round(w * 2)); i++) c.turn([[0, 0], [0.056, 0], [0.05, 0.13], [0, 0.13]], 6, i % 2 ? 'pewter' : 'stoneware', -w / 2 + 0.25 + i * 0.5, 0.6, -0.442, { tones: [undefined, undefined, 'dark'] });
  c.board(0.2, 0.24, 0.025, 'linen', w / 2 - 0.2, 0.72, -0.41, { edge: 0, trim: true });
  if (style === 'extension') {
    // A washed-out linen towel over the front board.
    c.board(0.3, 0.02, 0.2, 'linen', 0.05, 1.115, 0.41, { edge: 0.006, trim: true });
    c.board(0.3, 0.4, 0.024, 'linen', 0.05, 0.735, 0.51, { edge: 0.006, trim: true });
    for (const y of [0.78, 0.86]) c.board(0.304, 0.035, 0.03, 'madder', 0.05, y, 0.51, { edge: 0, trim: true });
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
 * The tap stand (28 Dec): two small oak casks lying side by side on a pegged cradle over a drip tray, each with a crooked brass tap in its head and a
 * wooden handle. The level glass stands in an iron holder on the outer side, so it reads from the front, the side and the back (tavern/barLooks3d.ts fills it).
 */
function tapStand(g: THREE.Group): void {
  const c = new Craft(0.05);
  c.board(0.84, 0.045, 0.58, 'oldOakDark', 0, 0, 0.02, { edge: 0.014, streaks: 3 });
  c.board(0.79, 0.025, 0.53, 'castleOak', 0, 0.045, 0.02, { edge: 0.01, streaks: 4 });
  const { x: tx, z: tz } = TAP.mug;
  // The slots the drops fall through, under both spouts.
  for (const x of tx) for (let i = 0; i < 3; i++) c.board(0.03, 0.006, 0.17, 'dark', x + (i - 1) * 0.055, 0.0675, tz, { edge: 0, trim: true });
  // The cradle: two bearers on stub feet, a wedge at both sides and one between the casks.
  const { x: cx, y: cyl, front } = TAP.cask;
  for (const z of [front - 0.075, front - 0.265]) {
    c.board(0.62, 0.07, 0.075, 'oldOakDark', 0, 0.2, z, { edge: 0 });
    for (const s of [-1, 1]) {
      c.board(0.085, 0.16, 0.085, 'oldOakDark', s * 0.262, 0.055, z, { edge: 0, lean: [-s * 0.012, 0] });
      c.sawn([[s * 0.2, 0.26], [s * 0.315, 0.26], [s * 0.315, 0.385], [s * 0.285, 0.35]], 0.07, 'castleOak', 0, 0, z, { edge: 0, grain: 'x' });
    }
    c.sawn([[-0.1, 0.26], [0.1, 0.26], [0, 0.375]], 0.07, 'castleOak', 0, 0, z, { edge: 0, grain: 'x' });
  }
  const S = 0.376;
  ([0, 1] as const).forEach((i) => {
    const x = cx[i];
    const out = i === 0 ? -1 : 1;
    c.at([x, cyl, front - 0.905 * S], [Math.PI / 2, 0, 0], S, () => caskOf(c, 'castleOak', true, [[0.07, 0.17], [0.4, 0.5], [0.74, 0.85]], 'ironDark'));
    c.turn([[0.026, 0], [0.022, 0.026], [0, 0.026]], 7, 'oldOakDark', x, cyl + 0.153, front - 0.17);
    // The tap: a plate in the head, a pipe that a cart once bent, a nozzle over the mug.
    const y = TAP.lever.y - 0.04;
    c.turn([[0, 0], [0.044, 0], [0.038, 0.024], [0, 0.024]], 8, 'brassDark', x, y, front - 0.012, { rot: [Math.PI / 2, 0, 0] });
    c.tube([[x, y, front], [x + out * 0.008, y + 0.004, front + 0.06], [x + out * 0.004, y - 0.012, tz - 0.012], [tx[i], TAP.spout + 0.02, tz]], 0.024, 'brassDark', 6);
    c.turn([[0, 0], [0.033, 0], [0.033, 0.028], [0, 0.028]], 8, 'brassDark', tx[i], TAP.spout, tz);
    c.turn([[0, 0], [0.034, 0.008], [0.034, 0.045], [0, 0.052]], 8, 'brassDark', TAP.lever.x[i], TAP.lever.y - 0.05, TAP.lever.z);
    // The level glass between two iron cups, on a strap that is bolted to the cradle.
    const gx = TAP.pillar.x[i];
    const { r, y: gy, h } = TAP.glass;
    c.turn([[r, 0], [r, h]], 10, 'linen', gx, gy, TAP.pillar.z);
    c.turn([[0, 0], [r + 0.012, 0], [r + 0.012, 0.045], [r, 0.05]], 10, 'cast', gx, gy - 0.035, TAP.pillar.z);
    c.turn([[r, 0], [r + 0.012, 0.005], [r + 0.012, 0.045], [0.018, 0.062], [0, 0.066]], 10, 'cast', gx, gy + h - 0.01, TAP.pillar.z);
    c.board(0.05, gy - 0.07, 0.05, 'cast', gx - out * 0.005, 0.045, TAP.pillar.z, { edge: 0 });
    c.board(0.13, 0.03, 0.035, 'cast', gx - out * 0.07, gy - 0.03, TAP.pillar.z, { edge: 0, trim: true });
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

/** The everyday rug (28 Dec): one hand-woven cloth of faded oxblood wool. Muddy brown borders, uneven bands of undyed yarn, a darn, and frayed ends. */
function woolRug(g: THREE.Group, w: number, d: number): void {
  const c = new Craft(0);
  const [W, D] = [w * 0.9, d * 0.9];
  c.board(W, 0.038, D, 'mudWool', 0, 0, 0, { edge: 0.012, streaks: 3 });
  // The field, woven in strips across: no two batches of dye came out the same.
  const n = Math.max(6, Math.round(W / 0.17));
  const [fw, fd] = [W - 0.24, D - 0.2];
  for (let i = 0; i < n; i++) c.strip(fw / n + 0.002, fd - (i % 3) * 0.012, (['fadedOx', 'fadedOxDark', 'fadedOx', 'fadedOxLit'] as const)[(i * 3) % 4]!, -fw / 2 + (fw / n) * (i + 0.5), 0.0405, 0);
  for (const s of [-1, 1]) {
    c.strip(0.034, fd - 0.02, 'undyed', s * (fw / 2 - 0.09), 0.0428, 0.004);
    c.strip(0.07, fd - 0.01, 'dyeBlue', s * (fw / 2 - 0.17), 0.0428, 0);
    c.strip(0.018, fd - 0.03, 'undyed', s * (fw / 2 - 0.235), 0.0428, -0.003);
    // One pale thread all along the brown border.
    c.strip(fw + 0.1, 0.014, 'undyed', 0, 0.0428, s * (D / 2 - 0.05));
  }
  // The darn: brown yarn crossed over a worn hole.
  c.strip(0.2, 0.16, 'mudWool', fw * 0.17, 0.045, fd * 0.2, 0.12);
  for (const k of [-0.045, 0.005, 0.05]) c.strip(0.17, 0.014, 'undyed', fw * 0.17, 0.0472, fd * 0.2 + k, 0.12);
  // Frayed: threads of every length, some gone.
  const m = Math.round(D / 0.075);
  for (const s of [-1, 1]) for (let i = 0; i < m; i++) {
    const q = (i * 7 + (s > 0 ? 3 : 0)) % 11;
    if (q === 4) continue;
    const l = w * 0.022 + q * 0.0035;
    c.board(l, 0.016, 0.034, q % 3 ? 'undyed' : 'mudWool', s * (W / 2 + l / 2 - 0.008), 0, -D / 2 + (D * (i + 0.5)) / m, { edge: 0, trim: true, rot: [0, (q - 5) * 0.045, 0] });
  }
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
  rug: woolRug,
  shop_rug: (g, w, d) => rug(g, w, d, 'forest', 'oxblood', true),
};
