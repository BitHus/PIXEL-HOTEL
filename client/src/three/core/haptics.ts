// HF1 HAPTICS (with LF3, 4 Dec): the pattern table for a phone buzz. Pure: no navigator, no storage. The buzz itself is haptics3d.ts.
// Kept short: never longer than 30 ms (the perfect pour is the longest), and one buzz at most every HAPTIC_GAP_MS so a full house
// paying at once is one tick, not a rattle. Only the tavern's money and pour moments buzz for now (owner 4 Dec task: pay + perfect pour).

export type HapticKind = 'pay' | 'payRich' | 'perfect' | 'window';

/** Buzz length per moment (ms). */
export const HAPTIC_MS: Record<HapticKind, number> = { pay: 12, payRich: 18, perfect: 30, window: 12 };
/** At most one buzz per this many ms. */
export const HAPTIC_GAP_MS = 120;
/** Device storage key of Settings > Effects 'Vibration: on / off' (default on). */
export const VIBRATION_KEY = 'pb_vibration';

/** The buzz length for a moment now (0 = no buzz: switched off, or too soon after the last one at `lastAt`). */
export function hapticMs(kind: HapticKind, on: boolean, lastAt: number | null, nowMs: number): number {
  if (!on) return 0;
  if (lastAt !== null && nowMs - lastAt < HAPTIC_GAP_MS) return 0;
  return Math.min(30, HAPTIC_MS[kind]);
}

/** The stored switch: only the text 'off' turns it off (missing or broken = on). */
export function parseVibration(raw: string | null): boolean {
  return raw !== 'off';
}
