// D26 TAVERN MOMENTS (ROADMAP D26, IDEAS-14DEC A12 + A8). Visual effects only.
// The room dims at closing. Furniture stays in place. The jar fills each session (Mess.tip / gems on the 'coins' event: the same money the guests already pay) and rings empty when you close. Drawn by moments3d.ts.

/** The veil over the room while closed (0 = none; the HUD stays bright above it). */
export const CLOSED_VEIL = 0.24;
/** The big fires (hearth, oven) keep this share of their light while closed; candles go out. */
export const CLOSED_FIRE = 0.55;
/** A flame with a size up to this is a candle (kit fire sizes: candles 0.03..0.1, hearths 0.14..0.32). */
export const CANDLE_SIZE_MAX = 0.12;
/** Opening: the first candle lights after this (s), the next ones this far apart (s). Closing: they go out this far apart. */
export const LIGHT_DELAY_S = 0.35;
export const LIGHT_GAP_S = 0.22;
export const SNUFF_GAP_S = 0.08;
/** The veil fades in or out over this (s). */
export const VEIL_FADE_S = 1.2;
/** The jar is full after this many tips. */
export const JAR_FULL_TIPS = 12;

/** A guest who finished left a tip (the perfect-pour / speed tip inside the coins, or a gem). */
export function isTip(mess: { tip?: number; gems: number }): boolean {
  return (mess.tip ?? 0) > 0 || mess.gems > 0;
}

/** How full the tip jar is (0..1, a whole step per tip). */
export function jarLevel(tips: number): number {
  if (!(tips > 0)) return 0;
  return Math.min(JAR_FULL_TIPS, Math.floor(tips)) / JAR_FULL_TIPS;
}

/**
 * How many candles burn `elapsedS` after the sign turned (candles light in their order and go out in reverse). Opening: none until
 * LIGHT_DELAY_S, then one more every LIGHT_GAP_S. Closing: one fewer every SNUFF_GAP_S. Reduced motion: all at once.
 */
export function candlesLit(n: number, open: boolean, elapsedS: number, reduced: boolean): number {
  if (n <= 0) return 0;
  if (reduced) return open ? n : 0;
  const e = Math.max(0, elapsedS);
  if (open) return e < LIGHT_DELAY_S ? 0 : Math.min(n, Math.floor((e - LIGHT_DELAY_S) / LIGHT_GAP_S) + 1);
  return Math.max(0, n - (Math.floor(e / SNUFF_GAP_S) + 1));
}

/** The order the candles light in: nearest to `from` (the bar) first; ties by x then y (stable). Returns indexes into `spots`. */
export function candleOrder(spots: readonly { x: number; y: number }[], from: { x: number; y: number }): number[] {
  return spots
    .map((p, i) => ({ i, d: Math.hypot(p.x - from.x, p.y - from.y), x: p.x, y: p.y }))
    .sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y)
    .map((o) => o.i);
}

/** The veil's opacity eased toward its goal (closed = CLOSED_VEIL, open = 0). Reduced motion: at once. */
export function veilStep(now: number, open: boolean, dtS: number, reduced: boolean): number {
  const goal = open ? 0 : CLOSED_VEIL;
  if (reduced) return goal;
  const step = (CLOSED_VEIL / VEIL_FADE_S) * Math.max(0, dtS);
  return now < goal ? Math.min(goal, now + step) : Math.max(goal, now - step);
}
