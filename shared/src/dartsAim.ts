// DARTS 2.0 gesture helper (pure): a swipe on the board (screen px) -> an aim and a power for throwDartsAimed (pastimes.ts).
// A press that moves less than DART_SWIPE_MIN_PX is no swipe: the caller keeps the old one-tap throw.

import { DART_SWEET_POWER } from './pastimes.ts';

/** A swipe shorter than this (px) is a tap. */
export const DART_SWIPE_MIN_PX = 24;
/** A swipe of this length (px) is full power (1.0); the sweet spot is DART_SWEET_POWER of it. */
export const DART_SWIPE_FULL_PX = 200;

export interface DartSwipe {
  /** The finger direction, unit length, x right, y UP (screen dy is flipped). */
  aim: { x: number; y: number };
  /** 0..1 */
  power: number;
  /** True while the power is within 0.1 of the sweet spot (the bar shows it green). */
  sweet: boolean;
}

const isSweet = (power: number): boolean => Math.abs(power - DART_SWEET_POWER) <= 0.1;

/** The keyboard's power at a clock time (ms): it swings between 0.5 and 1. The bar shows it and the throw uses it. */
export function keyDartPower(ms: number): { power: number; sweet: boolean } {
  const power = 0.5 + 0.5 * Math.abs(Math.sin(ms / 600));
  return { power, sweet: isSweet(power) };
}

/** A drag of (dx, dy) screen px (y down) to a swipe, or null when it is too short (a tap). */
export function swipeToDart(dx: number, dy: number): DartSwipe | null {
  const len = Math.hypot(dx, dy);
  if (len < DART_SWIPE_MIN_PX) return null;
  const power = Math.min(1, len / DART_SWIPE_FULL_PX);
  return { aim: { x: dx / len, y: -dy / len }, power, sweet: isSweet(power) };
}
