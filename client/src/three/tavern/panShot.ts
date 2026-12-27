// THE PAN, close by (owner 27 Dec, sheet Bladen/poppetje-aan-het-werk.png, panel 1): pure numbers of the look over your own doll's shoulder while it stirs.
// The spoon IS the pointer: its foot runs round inside the rim, and the green of the rules is painted on that rim. No three.js objects, no DOM; tested in
// panShot.test.ts. Drawn by panScene3d.ts; the hold itself is stir3d.ts, the rule shared/src/cooking.ts.
import type { View } from './closeShot.ts';
import { STIR_GREEN } from './stirPlan.ts';

/** The set stands where the stove stands: x to the right on screen, y from the floor, +z toward the doll (cells). The pan stands on the range's plate
 *  (0.94 high) in place of the small stew pot: r = its rim, in = the inside of it, stew = how high the food stands. */
export const PAN = { x: 0.08, z: 0.03, foot: 0.94, rim: 1.175, r: 0.41, in: 0.345, stew: 1.128, dry: 1.07 } as const;
/** Where the foot of the spoon runs. */
export const SPOON_R = 0.25;
/** From its foot to the end of the handle. */
export const SPOON_LONG = 0.66;
/** Where the doll stands (behind the range's edge at 0.485) and how high: the cook has a step, else it could not look into the pan. */
export const COOK = { x: -0.38, z: 0.72, step: 0.42 } as const;
/** The fist: over the near rim, beside the head, going round with the spoon and higher when the spoon is near (it stands steeper then). */
export const FIST = { x: 0.06, y: 1.31, z: 0.43, round: 0.1, lift: 0.07 } as const;
export const fistAt = (deg: number): [number, number, number] => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return [FIST.x + c * FIST.round * 0.6, FIST.y + s * FIST.lift, FIST.z + s * FIST.round];
};
/** The ears of the pan (degrees round it, like the spoon): one at the doll's free hand, one across. */
export const EARS = [152, 332] as const;

/** Degrees on the dial (stirPlan.ts stirDeg) to degrees round the pan as you see it: 0 = to the right, 90 = toward you; it goes round clockwise.
 *  The middle of the green lies at the right: clear of the doll's head, the fist and the steam. */
export const GREEN_AT = 12;
export const panDeg = (dial: number): number => dial + GREEN_AT - (STIR_GREEN[0] + STIR_GREEN[1]) / 2;
export const panPoint = (deg: number, r: number): { x: number; z: number } => ({ x: PAN.x + Math.cos((deg * Math.PI) / 180) * r, z: PAN.z + Math.sin((deg * Math.PI) / 180) * r });

export function panView(w: number, h: number): View {
  // A tall phone sees a narrow slice: pan and shoulder. A wide screen shows the whole doll on its step and more of the kitchen.
  const wide = Math.max(0, Math.min(1, (w / h - 0.6) / 0.9));
  return { eye: [1.1, 3.25, 2.42], look: [0.03 - 0.12 * wide, 0.96, 0.14], fov: 40 - 4 * wide };
}

/** After letting go the spoon rests where it is, then runs on to where the next stir begins (degrees on the dial, 360 = the start again). */
export const SPOON_HOME_DEG_S = 420;
export const spoonHome = (dial: number, dt: number): number => (dial <= 0 || dial >= 360 ? 0 : Math.min(360, dial + SPOON_HOME_DEG_S * dt));
