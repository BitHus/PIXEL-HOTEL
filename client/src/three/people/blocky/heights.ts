// DOLL HEIGHTS (artist 2 Dec): every height that floats over or aims at a figure comes from the chosen Proportions, so a
// doll (about 1.2 cells) and the old cosy body (1.4 cells) both get markers, tags and tap aims at their own head. World units
// (1 = one build cell), measured from the floor under the feet. Pure maths: no three.js.
import { BLOCKY, HEAD_BOTTOM, trayAt, type Proportions } from './proportions.ts';
import { DEFAULT_BED_Y, DEFAULT_SEAT_Y } from './seatDefaults.ts';

/** Room for the tallest hats over the bare head (cook cap, wool cap pompom), as a share of the head height. */
const HAT_ROOM = 0.45;
/** Gap between the hat zone and a floating marker / tag / bubble anchor. */
const FLOAT_GAP = 0.06;
/** The order marker ball (radius 0.2) floats this far over floatAbove(). */
export const MARKER_LIFT = 0.18;

/** The chest bone sits this far over the hips; the head bone this far under the torso top (builder.ts restPositions). */
const CHEST_UP = 0.02;
const HEAD_DOWN = 0.015;

/** Hip over the seat when seated: the thighs lie flat on it (the old body: 0.0735, as the 0.07 it had). */
export function sitHipLift(P: Proportions = BLOCKY): number {
  return (P.legW + 0.012) / 2 - 0.015;
}

/** Height of the bare head's top for a hip joint at `hipY`. */
export function headTopAt(P: Proportions, hipY: number): number {
  return hipY + CHEST_UP + P.torsoH - HEAD_DOWN + HEAD_BOTTOM + P.headH;
}
/** Where a marker, tag or bubble hangs over a head whose bare top is at `top` (the hat zone stays free). */
export function floatAbove(top: number, P: Proportions = BLOCKY): number {
  return top + P.headH * HAT_ROOM + FLOAT_GAP;
}
/** Height of the head's middle (faces, popups that sit on the head). */
export function headMidAt(P: Proportions, hipY: number): number {
  return hipY + CHEST_UP + P.torsoH - HEAD_DOWN + HEAD_BOTTOM + P.headH / 2;
}
/** Height of the chest middle. */
export function chestAt(P: Proportions, hipY: number): number {
  return hipY + CHEST_UP + P.torsoH * 0.5;
}

/** The lie pose: hip lift over the mattress and the hip shift along the bed, so the big doll head rests ON the pillow end. */
export function lieHip(P: Proportions): { lift: number; z: number } {
  // On its back the torso lies on the mattress; a doll head is deeper than the torso, so it sinks half of the difference
  // into the pillow (all of it reads as a head on a stick, none of it as a boulder on the sheet).
  const sink = P.doll ? Math.max(0, P.headD / 2 - P.torsoD / 2) * 0.5 : 0;
  // The legs point along +z, the head along -z (pose lie): shift the hips so the middle of the body is on `pos`.
  return { lift: P.torsoD / 2 + 0.02 + sink, z: (P.torsoH + P.headH - P.hipY) / 2 + 0.03 };
}

export interface FigureHeights {
  /** Bare head top, standing / seated on a DEFAULT_SEAT_Y seat. */
  top: number;
  topSeated: number;
  /** Over the hat zone: where order markers, name tags and emote bubbles hang (standing / seated). */
  float: number;
  floatSeated: number;
  /** Head middle (effects aimed at a face) and chest middle, standing and seated. */
  head: number;
  headSeated: number;
  chest: number;
  chestSeated: number;
  /** The pick box top (marker included) and the screen-aim heights, best first. */
  pickTop: number;
  aim: number[];
  /** Held tray (own avatar space). */
  tray: { y: number; z: number };
}

/** Every derived height of one proportion set (default: the figure the game uses). */
export function figureHeights(P: Proportions = BLOCKY, seatY = DEFAULT_SEAT_Y): FigureHeights {
  const hipSit = seatY + sitHipLift(P);
  const top = headTopAt(P, P.hipY);
  const topSeated = headTopAt(P, hipSit);
  const float = floatAbove(top, P);
  const floatSeated = floatAbove(topSeated, P);
  const head = headMidAt(P, P.hipY);
  const headSeated = headMidAt(P, hipSit);
  const chest = chestAt(P, P.hipY);
  const chestSeated = chestAt(P, hipSit);
  return {
    top, topSeated, float, floatSeated, head, headSeated, chest, chestSeated,
    pickTop: Math.max(float, floatSeated) + MARKER_LIFT + 0.2,
    // Head first (the big doll head is the largest target), then chest, then the marker.
    aim: [headSeated, head, chestSeated, chest, floatSeated + MARKER_LIFT],
    tray: trayAt(P),
  };
}

/** The game figure's heights, computed once. */
export const HEIGHTS: FigureHeights = figureHeights();
export { DEFAULT_BED_Y, DEFAULT_SEAT_Y };
