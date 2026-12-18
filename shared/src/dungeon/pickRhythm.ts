// D4 M1 PICK RHYTHM (owner 14 Dec, docs/PLAN-DEPTH-14DEC.md Mine M1): holding stays as it was (an even beat, one count per swing);
// a FRESH tap timed as the pickaxe comes ready counts PICK_RHYTHM_MULT times (still one block per swing). A fresh tap made too
// early (before the queue window, so it is ignored) breaks the rhythm: the next swing counts once, so mashing never pays. Pure.

import { DIG_QUEUE_MS, PICK_RHYTHM_EARLY_MS, PICK_RHYTHM_ENABLED, PICK_RHYTHM_LATE_MS, PICK_RHYTHM_MULT } from '../config.ts';

/** True when a fresh tap at `now` is on the beat: from PICK_RHYTHM_EARLY_MS before the pickaxe is ready to PICK_RHYTHM_LATE_MS after.
 *  The very first swing of a visit (readyAt 0) or a tap long after the pick came ready is never timed. */
export function rhythmTimed(now: number, readyAt: number, on: boolean = PICK_RHYTHM_ENABLED, lateMs = 0): boolean {
  if (!on || readyAt <= 0) return false;
  return now >= readyAt - PICK_RHYTHM_EARLY_MS && now <= readyAt + PICK_RHYTHM_LATE_MS + lateMs; // M-C: a Beat grip adds lateMs
}

/** True when a fresh tap at `now` comes too early (the rule ignores it; the queue window has not begun): it breaks the rhythm. */
export function rhythmMash(now: number, readyAt: number): boolean {
  return now < readyAt - DIG_QUEUE_MS;
}

/** How many times a swing counts: `timed` and not broken = PICK_RHYTHM_MULT, else 1. */
export function rhythmMult(timed: boolean, broken: boolean): number {
  return timed && !broken ? PICK_RHYTHM_MULT : 1;
}
