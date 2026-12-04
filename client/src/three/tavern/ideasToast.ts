// N3 THE TOAST BUTTON, the pure part (no DOM, no three.js, the clock is passed in): the cooldown, who answers a 'Cheers!' and when, and
// the curve a raised mug follows. Look only: nothing is paid, counted or saved.

/** One toast per this long (ms): the room should not cheer on every tap. */
export const TOAST_COOLDOWN_MS = 20_000;
/** Seated guests within this distance of the avatar (world px, about 11 cells) join in. */
export const TOAST_RANGE_PX = 360;
/** The cheer ripples outward: a guest answers this many ms later per world px of distance, at most TOAST_RIPPLE_MAX_MS. */
export const TOAST_RIPPLE_MS_PER_PX = 1.4;
export const TOAST_RIPPLE_MAX_MS = 420;
/** How long one guest holds the mug up (ms). */
export const TOAST_HOLD_MS = 1500;
/** How high the mug rises over the table (world units) and how far it comes toward the guest. */
export const TOAST_LIFT_Y = 0.42;

export interface ToastGuest {
  id: number;
  x: number;
  y: number;
  seated: boolean;
  /** True when a served DRINK stands in front of the guest (a plate is no mug). */
  drink: boolean;
}

export interface ToastBeat {
  id: number;
  /** 'mug' = raises the mug; 'wave' = no mug, a wave. */
  kind: 'mug' | 'wave';
  delayMs: number;
}

/** Ms until the next toast is allowed (0 = now). `lastMs` null = never toasted. */
export function toastLeftMs(nowMs: number, lastMs: number | null): number {
  if (lastMs === null) return 0;
  return Math.max(0, TOAST_COOLDOWN_MS - Math.max(0, nowMs - lastMs));
}

export function toastReady(nowMs: number, lastMs: number | null): boolean {
  return toastLeftMs(nowMs, lastMs) === 0;
}

/** Who answers: every SEATED guest in range, nearest first, each a little later than the one before (the ripple). */
export function toastPlan(from: { x: number; y: number }, guests: readonly ToastGuest[], range = TOAST_RANGE_PX): ToastBeat[] {
  return guests
    .filter((g) => g.seated)
    .map((g) => ({ g, d: Math.hypot(g.x - from.x, g.y - from.y) }))
    .filter((o) => o.d <= range)
    .sort((a, b) => a.d - b.d || a.g.id - b.g.id)
    .map((o) => ({ id: o.g.id, kind: o.g.drink ? ('mug' as const) : ('wave' as const), delayMs: Math.round(Math.min(TOAST_RIPPLE_MAX_MS, o.d * TOAST_RIPPLE_MS_PER_PX)) }));
}

/** The mug's lift 0..1 at `tMs` into its hold: a quick ease up (the first fifth), held high, eased down (the last quarter). Outside = 0. */
export function toastLift(tMs: number, holdMs = TOAST_HOLD_MS): number {
  if (!(tMs > 0) || tMs >= holdMs) return 0;
  const k = tMs / holdMs;
  const ease = (v: number): number => v * v * (3 - 2 * v);
  if (k < 0.2) return ease(k / 0.2);
  if (k > 0.75) return ease((1 - k) / 0.25);
  return 1;
}

/** The button's line under it: ready, or how long the room still catches its breath. */
export function toastLine(leftMs: number, seated: number): string {
  if (leftMs > 0) return `The room catches its breath (${Math.ceil(leftMs / 1000)} s).`;
  if (seated <= 0) return 'Raise a mug. Nobody is seated yet: you toast alone.';
  return 'Raise a mug: the seated guests join in. Just for fun.';
}

/** A chat line or phrase that means a toast ('Cheers!', 'cheers', 'Cheers!!'). */
export function isCheersLine(text: string): boolean {
  return /^\s*cheers\s*[!.]*\s*$/i.test(text);
}
