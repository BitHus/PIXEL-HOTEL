// HF1 HAPTICS (with LF3, 4 Dec; the full pass 7 Dec): the pattern table for a phone buzz. Pure: no navigator, no storage. The buzz
// itself is haptics3d.ts (the ONE helper every place calls). Kept short: one pulse is never longer than 30 ms, and one buzz at most
// every HAPTIC_GAP_MS so a full house paying at once is one tick, not a rattle. BIG moments (a catch, a level up) are a short
// pattern and go even inside the gap. REDUCED MOTION (RJ3: the money buzz stays): the small frequent ones (a hit, a block break, a
// harvest, the pour window) are skipped; the moments (pay, perfect pour, serve, catch, craft, buy, level up) still buzz.

export type HapticKind =
  | 'pay' | 'payRich' | 'perfect' | 'window' | 'serve'
  | 'harvest' | 'break' | 'hit' | 'hurt'
  | 'bite' | 'tug' | 'catch' | 'craft' | 'buy' | 'levelUp' | 'tap';

/** One pulse (ms) or an on / off / on pattern (ms) per moment. */
export const HAPTIC_PATTERN: Record<HapticKind, number | readonly number[]> = {
  pay: 12,
  payRich: 18,
  perfect: 30,
  window: 12,
  serve: 10,
  harvest: 12,
  break: 16,
  hit: 8,
  hurt: 24,
  bite: 20,
  // FISHING 10 Dec: the fish starts a burst in the reel (light, skipped with reduced motion).
  tug: 10,
  catch: [18, 40, 24],
  craft: 18,
  buy: 14,
  levelUp: [18, 40, 18, 40, 30],
  // D18 T7: a button press (core/buttonSpring3d.ts): the lightest tick; it never holds back the moment's own buzz (haptics3d).
  tap: 8,
};
/** The longest single pulse (ms). */
export const HAPTIC_MAX_PULSE_MS = 30;
/** At most one buzz per this many ms (big moments excepted). */
export const HAPTIC_GAP_MS = 120;
/** Small and frequent: skipped with reduced motion. */
export const HAPTIC_LIGHT: ReadonlySet<HapticKind> = new Set(['hit', 'break', 'harvest', 'window', 'tug', 'tap']);
/** Big moments: never swallowed by the gap. */
export const HAPTIC_BIG: ReadonlySet<HapticKind> = new Set(['catch', 'levelUp']);
/** Device storage key of Settings > Effects 'Vibration: on / off' (default on). */
export const VIBRATION_KEY = 'pb_vibration';

/** What to hand navigator.vibrate now: a length, a pattern, or 0 = no buzz (switched off, reduced motion for a small one, too soon). */
export function hapticPattern(kind: HapticKind, on: boolean, reduced: boolean, lastAt: number | null, nowMs: number): number | number[] {
  if (!on) return 0;
  if (reduced && HAPTIC_LIGHT.has(kind)) return 0;
  if (!HAPTIC_BIG.has(kind) && lastAt !== null && nowMs - lastAt < HAPTIC_GAP_MS) return 0;
  const p = HAPTIC_PATTERN[kind];
  if (typeof p === 'number') return Math.min(HAPTIC_MAX_PULSE_MS, p);
  // Pattern: even places buzz (capped), odd places are pauses.
  return p.map((ms, i) => (i % 2 === 0 ? Math.min(HAPTIC_MAX_PULSE_MS, ms) : ms));
}

/** The single-pulse length of a moment now (0 = no buzz); a pattern counts its first pulse. Kept for the older callers / tests. */
export function hapticMs(kind: HapticKind, on: boolean, lastAt: number | null, nowMs: number): number {
  const p = hapticPattern(kind, on, false, lastAt, nowMs);
  return typeof p === 'number' ? p : (p[0] ?? 0);
}

/** The stored switch: only the text 'off' turns it off (missing or broken = on). */
export function parseVibration(raw: string | null): boolean {
  return raw !== 'off';
}
