// HF1 HAPTICS (with LF3): one small buzz helper for the 3D game. navigator.vibrate when the device has it AND Settings > Effects
// 'Vibration' is on (device storage VIBRATION_KEY, default on). Lengths and the rate limit are the pure table in haptics.ts.
import { type HapticKind, hapticMs, parseVibration, VIBRATION_KEY } from './haptics.ts';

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
  if (!canVibrate()) return;
  const now = performance.now();
  const ms = hapticMs(kind, vibrationOn(), lastAt, now);
  if (ms <= 0) return;
  lastAt = now;
  try {
    navigator.vibrate(ms);
  } catch {
    // Some browsers throw without a user gesture: a missed buzz is fine.
  }
}
