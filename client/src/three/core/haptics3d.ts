// HF1 HAPTICS (with LF3): one small buzz helper for the 3D game. navigator.vibrate when the device has it AND Settings > Effects
// 'Vibration' is on (device storage VIBRATION_KEY, default on). Lengths and the rate limit are the pure table in haptics.ts.
// The 7 Dec pass: every satisfying moment calls haptic(kind) (serve, pay, harvest, break, hit, hurt, bite, catch, craft, buy, level up);
// reduced motion drops the small frequent ones (haptics.ts HAPTIC_LIGHT).
import { type HapticKind, hapticPattern, parseVibration, VIBRATION_KEY } from './haptics.ts';
import { reducedMotion } from './reducedMotion.ts';

let on: boolean | null = null;
let lastAt: number | null = null;

/** Settings > Effects 'Vibration: on / off'. */
export function vibrationOn(): boolean {
  if (on === null) {
    try {
      on = parseVibration(localStorage.getItem(VIBRATION_KEY));
    } catch {
      on = true;
    }
  }
  return on;
}

export function setVibrationOn(v: boolean): void {
  on = v;
  try {
    localStorage.setItem(VIBRATION_KEY, v ? 'on' : 'off');
  } catch {
    // Not saved: the choice still holds for this visit.
  }
}

/** True when this device can buzz at all (the Settings row hides otherwise). */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** Buzz for a moment (nothing when off, unsupported or too soon after the last buzz). */
export function haptic(kind: HapticKind): void {
  // Before the first tap the browser blocks a buzz and logs a console error (a loaded save can pay or level up at once): stay quiet.
  if (!canVibrate() || navigator.userActivation?.hasBeenActive === false) return;
  const now = performance.now();
  const p = hapticPattern(kind, vibrationOn(), reducedMotion(), lastAt, now);
  if (p === 0) return;
  if (kind !== 'tap') lastAt = now; // D18: a button tick never swallows the buy / craft buzz right after it
  try {
    navigator.vibrate(p);
  } catch {
    // Some browsers throw without a user gesture: a missed buzz is fine.
  }
}
