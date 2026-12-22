// AF10 HIT FEEL STEP-UP (7 Dec): the timing rules of a hit's feel, pure (no THREE, no clock, no DOM: time and the reduced-motion
// switch are passed in). A HIT-STOP freezes the enemies for a beat (the run's own clock keeps going, it is drawing only), a NUDGE moves
// the camera a few hundredths of a unit ALONG the blow (toward what you hit, away from what hit you), out fast and back slower, then
// is gone. Unlike the old random shake it has a direction and never rattles. Reduced motion: no stop, no nudge, no shake.
// NO camera move in the tavern, ever (dizziness note in the reviews): feelOn('tavern') is false. The rooms' camera is not moved by
// hits at all (blocks squash and puff instead, AF5); the crypt and the mine use the nudge.

export type FeelKind = 'hit' | 'kill' | 'dig' | 'break' | 'hurt' | 'bump' | 'finisher';

/** How long the enemies freeze (ms): your hit, a killing blow. Kept in the 30-70 ms band (longer reads as lag). */
export const HIT_STOP_MS: Record<FeelKind, number> = { hit: 45, kill: 70, dig: 0, break: 0, hurt: 0, bump: 0, finisher: 70 }; // C1 FIGHT 2: the finisher holds as long as a kill (top of the band)

/** Nudge size (world units) and length (ms) per moment. hurt is the biggest everyday one; a plain dig is a whisper. */
export const NUDGE: Record<FeelKind, { u: number; ms: number }> = {
  hit: { u: 0.05, ms: 130 },
  kill: { u: 0.08, ms: 170 },
  dig: { u: 0.02, ms: 100 },
  break: { u: 0.06, ms: 150 },
  hurt: { u: 0.11, ms: 190 },
  bump: { u: 0.03, ms: 120 },
  finisher: { u: 0.08, ms: 170 },
};

/** Share of the nudge spent going out (the rest eases back). */
const OUT_SHARE = 0.25;

export interface Nudge {
  kind: FeelKind;
  /** Start (s, the place's clock). */
  at: number;
  /** Unit direction on the ground (x, z); 0, 0 = none. */
  dx: number;
  dz: number;
}

/** Places whose camera never moves on a hit. */
const STILL_PLACES: ReadonlySet<string> = new Set(['tavern']);

/** May this place move the camera on a hit at all? */
export function feelOn(place: string, reduced: boolean): boolean {
  return !reduced && !STILL_PLACES.has(place);
}

/** The hit-stop of a moment (s); 0 with reduced motion. */
export function hitStopS(kind: FeelKind, reduced: boolean): number {
  return reduced ? 0 : HIT_STOP_MS[kind] / 1000;
}

/** 0..1 how far out the nudge is at time t (0 before / after it). */
function shape(n: Nudge, t: number): number {
  const len = NUDGE[n.kind].ms / 1000;
  const s = t - n.at;
  if (s < 0 || s >= len) return 0;
  const out = len * OUT_SHARE;
  if (s < out) return s / out;
  const k = 1 - (s - out) / (len - out);
  return k * k; // eases back
}

/** The camera offset of a nudge at time t (world units on the ground). */
export function nudgeOffset(n: Nudge | null, t: number): { x: number; z: number } {
  if (!n) return { x: 0, z: 0 };
  const a = NUDGE[n.kind].u * shape(n, t);
  return { x: n.dx * a, z: n.dz * a };
}

/** The size still showing of a nudge at time t (world units). */
export function nudgeLeft(n: Nudge | null, t: number): number {
  return n ? NUDGE[n.kind].u * shape(n, t) : 0;
}

/**
 * A new moment wants a nudge: returns the nudge to show from now. The new one wins unless the current one is still bigger
 * (a small dig never cuts a hurt short); reduced motion or no direction keeps what there is.
 */
export function nextNudge(cur: Nudge | null, kind: FeelKind, dx: number, dz: number, t: number, reduced: boolean): Nudge | null {
  if (reduced) return null;
  const len = Math.hypot(dx, dz);
  if (!(len > 1e-6)) return cur;
  if (nudgeLeft(cur, t) > NUDGE[kind].u) return cur;
  return { kind, at: t, dx: dx / len, dz: dz / len };
}

/** The old random shake (big moments: a cave-in, a mimic, a death): its size now, 0 with reduced motion. */
export function shakeAmp(shake: number, reduced: boolean): number {
  return reduced || shake <= 0 ? 0 : shake * 0.35;
}
