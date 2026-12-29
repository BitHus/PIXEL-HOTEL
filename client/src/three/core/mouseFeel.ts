// PC MOUSE + SMOOTH CAMERA helpers (pure, no DOM, NOTES PC MOUSE): critically damped easing that does not depend on the frame rate,
// the tap / drag / hold sort (the 8 px / 300 ms rule), wheel normalising and a pan glide. The camera rig and input.ts use these.

/** A press is a tap only when it moved less than this (CSS px) and was shorter than TAP_MS (CLAUDE.md INPUT). */
export const TAP_MOVE_PX = 8;
export const TAP_MS = 300;
export const DEFAULT_TAP = { px: TAP_MOVE_PX, ms: TAP_MS };
export const CALM_TAP = { px: 12, ms: 450 };
/** Zoom ease time (s): the wheel is a little softer than a pinch, which must follow the fingers closely. */
export const WHEEL_ZOOM_SMOOTH_S = 0.14;
export const PINCH_ZOOM_SMOOTH_S = 0.06;
/** The follow camera's ease time (s): about what the old rate 4 gave, but critically damped. */
export const FOLLOW_SMOOTH_S = 0.28;
/** A pan glide dies off at this rate (1/s) after the pointer lets go; below GLIDE_MIN_PX_S it stops. */
export const PAN_GLIDE_RATE = 7;
export const GLIDE_MIN_PX_S = 12;
/** A pointer that rested this long before letting go does not glide. */
export const GLIDE_REST_MS = 80;
/** Largest wheel notch we trust (some mice report huge deltas). */
const WHEEL_MAX_PX = 240;

/** The share to move toward a goal this frame at `rate` per second: the same glide at 30, 60 and 120 frames a second. */
export const dampK = (rate: number, dtS: number): number => 1 - Math.exp(-rate * dtS);

export interface Damped {
  value: number;
  vel: number;
}

/** One step of a critically damped smooth-damp toward `goal` (Unity SmoothDamp form; stable at any dt, no overshoot). */
export function smoothDamp(s: Damped, goal: number, smoothS: number, dtS: number): Damped {
  if (dtS <= 0) return s;
  const omega = 2 / Math.max(0.0001, smoothS);
  const x = omega * dtS;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = s.value - goal;
  const temp = (s.vel + omega * change) * dtS;
  let vel = (s.vel - omega * temp) * e;
  let value = goal + (change + temp) * e;
  if (Math.abs(value - goal) < 1e-5 && Math.abs(vel) < 1e-4) {
    value = goal;
    vel = 0;
  }
  return { value, vel };
}

/** Zoom eases in LOG space, so a zoom in and a zoom out feel the same speed. */
export function smoothZoom(s: Damped, goal: number, smoothS: number, dtS: number): Damped {
  const r = smoothDamp({ value: Math.log(s.value), vel: s.vel }, Math.log(goal), smoothS, dtS);
  return { value: Math.exp(r.value), vel: r.vel };
}

export type DragClass = 'tap' | 'drag' | 'hold' | 'pending';

/** Sorts a press that is still down (or just ended): under 8 px it is a tap if short, a hold if long; 8 px or more it is a drag. */
export function classifyPress(movedPx: number, ms: number, ended: boolean, limits = DEFAULT_TAP): DragClass {
  if (movedPx >= limits.px) return 'drag';
  if (ms >= limits.ms) return 'hold';
  return ended ? 'tap' : 'pending';
}

/**
 * CR1 (cold reader 8 Dec): how long a press lasted, from the events' OWN timestamps (when the finger touched and lifted), not from when
 * the handlers ran. A long frame (a busy tavern on a slow phone) used to hold the pointerup back past TAP_MS, so a quick touch tap
 * counted as a hold and did nothing. A missing or odd timestamp (0, synthetic, from another clock) falls back on the handler times.
 */
export function pressMs(downStamp: number, upStamp: number, downNow: number, upNow: number): number {
  const byStamp = upStamp - downStamp;
  const byNow = upNow - downNow;
  if (!(downStamp > 0) || !(upStamp > 0) || !Number.isFinite(byStamp) || byStamp < 0 || byStamp > byNow + 50) return byNow;
  return byStamp;
}

/** The yaw change (rad) for a sideways drag of dx CSS px; the room follows the pointer. */
export function orbitDelta(dx: number, radPerPx: number): number {
  return -dx * radPerPx;
}

/** A wheel event to a zoom factor: line / page modes are scaled to pixels, one notch is capped, the sign is zoom in when scrolling up. */
export function wheelZoomFactor(deltaY: number, deltaMode: number): number {
  const px = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  const c = Math.max(-WHEEL_MAX_PX, Math.min(WHEEL_MAX_PX, px));
  return Math.exp(-c * 0.0015);
}

export interface Glide {
  x: number;
  y: number;
}

/** The pan speed (px/s) smoothed while dragging: feed each move's px and dt. */
export function trackGlide(v: Glide, dx: number, dy: number, dtS: number): Glide {
  if (dtS <= 0) return v;
  const k = Math.min(1, dtS * 20);
  return { x: v.x + (dx / dtS - v.x) * k, y: v.y + (dy / dtS - v.y) * k };
}

/** One frame of the glide after release: the px to move now and the slower speed (stops under GLIDE_MIN_PX_S). */
export function stepGlide(v: Glide, dtS: number): { move: Glide; next: Glide } {
  if (Math.hypot(v.x, v.y) < GLIDE_MIN_PX_S) return { move: { x: 0, y: 0 }, next: { x: 0, y: 0 } };
  const k = Math.exp(-PAN_GLIDE_RATE * dtS);
  return { move: { x: v.x * dtS, y: v.y * dtS }, next: { x: v.x * k, y: v.y * k } };
}
