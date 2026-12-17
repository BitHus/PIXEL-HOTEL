// DIG + FIGHT FEEL 17 Dec: how a pickaxe blow on a rock FEELS (draw only, pure: no THREE, no clock, time is passed in). The rock HOLDS
// the blow a beat at full squash (a hit-stop on the rock itself: the rule's timings and the enemies are untouched), then springs back
// with one small overshoot; the deeper the rock is cracked, the harder it gives. A blow that opens a new CRACK STAGE throws a bigger
// spray of chips. Reduced motion: a small squash, no hold, no overshoot.

/** The hold at full squash (ms): the pickaxe bites. 30-70 ms reads as weight, longer as lag. */
export const PUNCH_HOLD_MS = 45;
/** The whole punch (ms), hold included. */
export const PUNCH_MS = 190;
/** The white flash on the struck rock (ms). */
export const PUNCH_FLASH_MS = 70;

/** The rock's height scale `ageMs` after the blow (1 = standing), `progress` 0..1 = how far it is dug after this blow. */
export function punchSquash(ageMs: number, progress: number, reduced: boolean): number {
  if (ageMs < 0 || ageMs >= PUNCH_MS) return 1;
  const p = Math.min(1, Math.max(0, progress));
  if (reduced) return 1 - 0.04 * Math.sin(Math.min(1, ageMs / 120) * Math.PI);
  const depth = 0.08 + 0.07 * p;
  if (ageMs < PUNCH_HOLD_MS) return 1 - depth;
  // Springs back: past 1 once (a small overshoot), then settles.
  const k = (ageMs - PUNCH_HOLD_MS) / (PUNCH_MS - PUNCH_HOLD_MS);
  return 1 - depth * Math.cos(k * Math.PI * 1.5) * (1 - k);
}

/** Chips thrown by one blow: more as the rock gives; a new crack stage throws a burst. */
export function chipCount(progress: number, stageUp: boolean): number {
  const p = Math.min(1, Math.max(0, progress));
  return 4 + Math.round(p * 3) + (stageUp ? 5 : 0);
}
