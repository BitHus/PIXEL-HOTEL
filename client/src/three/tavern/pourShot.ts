// THE POURING VIEW (owner 27 Dec, sheet Bladen/tapscherm.png, proposal B): pure numbers of the close look over your own doll's shoulder: how the room's
// view glides into it and back, where the mug stands and how the glass, foam and stream stand at a fill. No three.js objects, no DOM; tested in
// pourShot.test.ts. Drawn by pourScene3d.ts, the numbers of the pour itself come from pour3d.ts (shared/src/pour.ts).

/** The set stands on the bar where the tap stand is: x to the right on screen, y from the bar's top, +z toward the doll (cells). */
export const MUG = { x: 0.22, z: 0.6, r: 0.172, h: 0.42, foot: 0.045 } as const;
/** The inside of the glass: from its thick foot, this high. A fill of 1 (of POUR_MAX_FILL) stands at the rim. */
export const INNER_H = MUG.h - MUG.foot - 0.012;
/** The cask: lying on its cradle with its head to the doll, as thick as the cellar's big casks (MAAKGIDS: about 1.05). It stands OVER the room's tap stand and
 *  hides it whole (0.84 wide, 0.98 high, to z 0.25), so nothing of the room is built again for a mug. */
export const CASK = { x: 0.05, y: 0.635, r: 0.52, front: 0.3, long: 0.95 } as const;
/** The oak board on the bar the mug stands on: to this z, and how far the doll steps back and aside for it. */
export const BOARD_Z = 0.8;
export const STEP = { x: -0.36, z: 0.13 } as const;
/** Where the drink leaves the tap. */
export const NOZZLE_Y = 0.53;
/** Where the hand holds the handle, from the mug's foot. */
export const GRIP = { out: 0.3, y: 0.17, turn: -1.05 } as const;

/** The view at rest (cells, in the set's own frame) and its lens. */
export interface View { eye: readonly [number, number, number]; look: readonly [number, number, number]; fov: number }
export function viewOf(w: number, h: number): View {
  // A tall phone sees a narrow slice: the mug to the right of the shoulder. A wide screen shows the whole doll and more of the hall.
  const wide = Math.max(0, Math.min(1, (w / h - 0.6) / 0.9));
  return { eye: [0.95, 0.98, 3], look: [0.04 - 0.09 * wide, 0.25, MUG.z], fov: 40 };
}

/** The glide in and out (s): in is quick (the finger may already hold), out a touch calmer. */
export const GLIDE_IN_S = 0.3;
export const GLIDE_OUT_S = 0.26;
/** How far the glide is after `dt` more seconds, and its eased place. */
export const glide = (k: number, open: boolean, dt: number, still: boolean): number =>
  still ? (open ? 1 : 0) : Math.max(0, Math.min(1, k + (open ? dt / GLIDE_IN_S : -dt / GLIDE_OUT_S)));
export const easeGlide = (k: number): number => 1 - (1 - k) ** 3;

/** The height of the drink in the glass (from the mug's foot) at a level 0..1. */
export const drinkY = (level: number): number => MUG.foot + INNER_H * Math.max(0, Math.min(1, level));
/** The head of foam on it (thick): it comes at once and grows; `over` 0..1 = how far past the green, then it swells over the rim. */
export const foamT = (level: number, over: number): number => (level <= 0.004 ? 0 : Math.min(1, level * 9) * 0.03 + 0.075 * level + 0.045 * over);
/** How far past the green 0..1. `top` = the upper edge of the green (share of the glass). */
export const overOf = (level: number, top: number): number => Math.max(0, Math.min(1, (level - top) / Math.max(0.01, 1 - top)));

/** A liquid that sways: a spring (the tilt of its surface, radians). */
export interface Sway { a: number; v: number }
export function swayStep(s: Sway, dt: number): void {
  const n = Math.max(1, Math.ceil(dt / 0.012));
  for (let i = 0; i < n; i++) {
    s.v += (-190 * s.a - 7 * s.v) * (dt / n);
    s.a += s.v * (dt / n);
  }
}
