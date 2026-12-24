// THE PLAIN BOOTH: the frame of a stall that is still setting up and of the festival's own stall (squareFestival3d.ts): two posts, a counter,
// a low stock rack, a step, one lantern, a cloth awning. The eleven real stalls are models of their own (24 Dec: stallModels3d.ts).
// Here too: the measures every stall keeps (3 x 2 cells, the counter top, the clear gap the seller stands in, the step).
// Built in the stall's own frame (x 0..3 along the counter, z 0 = the back edge, y up), baked into the stall's mesh: no draw call.
// Original code-built art. Looks only: nothing is sold from these pieces.
import * as THREE from 'three';
import { STALL_W, type PaletteName } from '@pixel-hotel/shared';
import { box, mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { AWNING_BACK, AWNING_EDGE, AWNING_FRONT, type AwningCloth, type AwningShape } from './stallAwning3d.ts';
import { bakeHide } from './squareBake.ts';
import { roofLook } from './stallRoofs3d.ts';
import { boxFaces, scallop, shell, tint, type Tone } from './townPieces3d.ts';
import { plate } from './townHouses3d.ts';

type T = THREE.Object3D;

export const COUNTER_H = 0.82;
/** The seller stands here (local z): in the clear gap between the back shelf (it ends at SHELF_FRONT) and the counter (it starts at
 * COUNTER_BACK), so no doll stands in wood (owner 4 Dec: sellers were 'glitched into' their counters at 1.02). */
export const SELLER_Z = 0.8;
export const COUNTER_BACK = 1.2;
export const COUNTER_FRONT = 1.86;
export const SHELF_FRONT = 0.41;
/** MARKET M1: the seller stands on a low step (chest and hands show over the counter). */
export const SELLER_STEP = 0.15;
/** MARKET M1: the low STOCK RACK at the stall's back (it took the place of the 1.5 high back wall): the top faces of its two boards. With
 * the goods on it the stock side stays about 1.1 high, so from behind you look over it into the stall. */
export const STOCK_BOARDS = [0.3, 0.78] as const;
/** MARKET M1: the small two-sided sign hangs from an iron arm over the counter's left end, square to the counter: the arm's x and height,
 * and the sign's own box (z range, bottom, height). stalls3d.ts puts the atlas planes there. */
export const SIGN_ARM = { x: 0.14, y: 2.46, z0: AWNING_EDGE + 0.04, z1: AWNING_EDGE + 0.84 } as const;
export const SMALL_SIGN = { w: 0.62, h: 0.7, y: 1.74, z: AWNING_EDGE + 0.5 } as const;
/** Nothing may stand here (x range round the seller, in the gap). */
export const SELLER_CLEAR = { x0: 1.05, x1: 1.95, z0: SHELF_FRONT, z1: COUNTER_BACK } as const;

export interface Booth {
  counter: 'plank' | 'cloth';
  /** The wood of the posts and the rack. */
  wood: PaletteName;
  /** The festival stall's string of small lanterns between two poles. */
  string?: boolean;
}
/** A stall that is still setting up. */
export const PLAIN_BOOTH: Booth = { counter: 'plank', wood: 'walnut' };

const W = STALL_W;
/** 24 DEC (the market stalls sheet): the stalls' own timber, a clear mid brown (walnut alone read as black posts at phone distance). */
export const stallWood = (wood: PaletteName): Tone => (wood === 'walnut' ? tint('walnut', 'oak', 0.6) : tint(wood, 'tan', 0.25));
/** 24 DEC: a stone FOOT under a post: every stall stands on cut stone, never on a stick in the grass. */
export const postFoot = (t: T, x: number, z: number, s = 0.28): void => void painted(shell(t, s, 0.22, s, tint('steel', 'silver', 0.45), x, 0, z), 'stone');
const CZ = (COUNTER_BACK + COUNTER_FRONT) / 2;
const CD = COUNTER_FRONT - COUNTER_BACK;

/** The counter of a kind; its top is always a slab at COUNTER_H between COUNTER_BACK and COUNTER_FRONT. */
function counter(t: T, kind: Booth['counter'], color: PaletteName): void {
  const top = (tone: PaletteName, thick = 0.08): void => void box(t, W - 0.1, thick, CD, tone, W / 2, COUNTER_H - thick, CZ, 0);
  if (kind === 'cloth') {
    box(t, W - 0.3, COUNTER_H - 0.1, CD - 0.14, 'oak', W / 2, 0, CZ, 0);
    top('walnut');
    // The cloth over the table: a runner on top and its drop down the front, a cream hem.
    box(t, W - 0.5, 0.03, CD + 0.02, color, W / 2, COUNTER_H, CZ, 0);
    // 24 DEC: a scalloped drop with a gold hem looking out under it.
    const n = 5;
    const w = (W - 0.5) / n;
    for (let i = 0; i < n; i++) {
      scallop(t, 'gold', 0.25 + i * w, COUNTER_H + 0.02, 0.25 + (i + 1) * w, COUNTER_H + 0.02, COUNTER_FRONT + 0.012, 0.42, 0.62, 1);
      scallop(t, color, 0.25 + i * w, COUNTER_H + 0.02, 0.25 + (i + 1) * w, COUNTER_H + 0.02, COUNTER_FRONT + 0.018, 0.36, 0.56, 1);
    }
    return;
  }
  box(t, W - 0.24, COUNTER_H - 0.08, CD - 0.1, 'oak', W / 2, 0, CZ, 0);
  for (let k = 0; k < 6; k++) plate(t, 0.04, COUNTER_H - 0.16, 'walnut', 0.36 + k * ((W - 0.72) / 5), 0.04, COUNTER_FRONT - 0.046);
  top('walnut');
}

/** A string of small coloured lanterns between two poles, a star on a rod. */
function lanternString(t: T): void {
  for (const x of [0.06, W - 0.06]) box(t, 0.06, 3.0, 0.06, 'walnut', x, 0, COUNTER_FRONT - 0.1, 0);
  const glass: PaletteName[] = ['gold', 'rose', 'cyan', 'lime', 'orange', 'orchid'];
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.5) / 6;
    const y = 2.95 - Math.sin(u * Math.PI) * 0.3;
    box(t, 0.5, 0.025, 0.025, 'outline', 0.06 + u * (W - 0.12), y + 0.1, COUNTER_FRONT - 0.1, 0);
    box(t, 0.13, 0.17, 0.13, mat(glass[i]!, 1.5), 0.06 + u * (W - 0.12), y - 0.1, COUNTER_FRONT - 0.1, 0);
  }
  box(t, 0.04, 0.5, 0.04, 'gold', W - 0.06, 3.0, COUNTER_FRONT - 0.1, 0);
  const star = box(t, 0.2, 0.2, 0.05, mat('butter', 1.4), W - 0.06, 3.5, COUNTER_FRONT - 0.1, 0);
  star.rotation.z = Math.PI / 4;
}

/** The whole plain booth, finished on all four sides. */
export function booth(root: T, b: Booth, awningColor: PaletteName, covered: boolean, shape: AwningShape = 'lean', cloth: AwningCloth = 'stripe'): void {
  const look = roofLook(shape, cloth);
  // The frame and the counter: the camera is always above them, their undersides are never drawn.
  const t = new THREE.Group();
  root.add(t);
  const wood = stallWood(b.wood);
  for (const x of [0.14, W - 0.14]) {
    // 24 DEC: chunky square posts on stone feet, a heavy beam out to the roof's front edge with its end showing.
    postFoot(t, x, 0.14);
    boxFaces(t, 0.19, AWNING_BACK - 0.22, 0.19, wood, x, 0.22, 0.14, [0, 1, 4, 5]);
    shell(t, 0.15, 0.15, AWNING_EDGE + 0.24, wood, x, AWNING_FRONT - 0.29, AWNING_EDGE / 2 + 0.06);
  }
  counter(t, b.counter, awningColor);
  // ONE lantern under the roof's middle (it lights the wares; the two that hung over the counter's ends are gone: the left end holds the sign).
  const lz = 0.46;
  const ly = AWNING_FRONT - 0.18;
  // The rod reaches the roof it hangs from (one length for all left it in the air under a high roof and through the sagging cloth).
  box(t, 0.03, 2.62 - ly - 0.2, 0.03, 'dusk', W / 2, ly + 0.2, lz, 0);
  box(t, 0.22, 0.05, 0.22, 'dusk', W / 2, ly + 0.17, lz, 0);
  box(t, 0.16, 0.2, 0.16, covered ? 'gold' : mat('gold', 1.6), W / 2, ly - 0.03, lz, 0);
  box(t, 0.2, 0.04, 0.2, 'dusk', W / 2, ly - 0.07, lz, 0);
  // The stock rack: two cheeks and two boards, open front and back.
  for (const x of [0.2, W - 0.2]) box(t, 0.08, STOCK_BOARDS[1], 0.34, b.wood, x, 0, 0.24, 0);
  for (const y of STOCK_BOARDS) box(t, W - 0.32, 0.05, 0.34, 'oak', W / 2, y - 0.05, 0.24, 0);
  // The seller's step.
  box(t, 1.0, SELLER_STEP, SELLER_CLEAR.z1 - SELLER_CLEAR.z0 - 0.1, 'oak', W / 2, 0, SELLER_Z, 0);
  // The sign's iron arm: an upright on the left brace's end (or its own post), the arm out over the counter, a scroll end.
  const foot = AWNING_FRONT - 0.2;
  box(t, 0.055, SIGN_ARM.y + 0.06 - foot, 0.055, 'dusk', SIGN_ARM.x, foot, SIGN_ARM.z0, 0);
  box(t, 0.05, 0.05, SIGN_ARM.z1 - SIGN_ARM.z0, 'dusk', SIGN_ARM.x, SIGN_ARM.y, (SIGN_ARM.z0 + SIGN_ARM.z1) / 2, 0);
  box(t, 0.07, 0.11, 0.07, 'dusk', SIGN_ARM.x, SIGN_ARM.y - 0.03, SIGN_ARM.z1, 0);
  look.build(root, awningColor);
  if (b.string) lanternString(t);
  bakeHide(t, 'down');
}
