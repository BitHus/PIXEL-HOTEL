// 3D camera maths (pure, no three.js): the fixed isometric view (owner 29 Nov, docs/PLAN-3D.md CAMERA).
// Orthographic, yaw 45 degrees to the grid plus whole quarter turns, 30 degrees down (a floor cell shows as a 2:1 diamond).
// Units: 1 = one build cell. Ground plane x (right) and z (down the room).

export const ISO_PITCH = Math.PI / 6;
export const ISO_YAW0 = Math.PI / 4;
/** World units visible from top to bottom of the screen at zoom 1. */
export const ISO_VIEW_H = 14;
/** Low enough that a narrow phone (360 px wide) can show the whole starting tavern. */
export const ISO_ZOOM_MIN = 0.35;
export const ISO_ZOOM_MAX = 3;
/** How far the camera sits from its target (orthographic: only for depth range and shadows). */
export const ISO_DISTANCE = 60;
/** A sideways drag turns the room with the pointer: radians per CSS px (a quarter turn is about 260 px). */
export const DRAG_TURN_RAD_PER_PX = 0.006;
/** The turn spring (critically damped: it starts and ends gently and never overshoots from rest); higher = quicker. */
export const TURN_SPRING = 10;
/** On release the turn carries on this long (s) at its speed before the nearest quarter view is picked (a flick). */
export const TURN_FLICK_S = 0.18;
/** The camera follows the avatar once it is farther than this part of the visible height from the centre. */
export const FOLLOW_DEADZONE = 0.16;

export interface Vec2 {
  x: number;
  z: number;
}

/** The yaw of quarter view `step` (any integer; 0 = the first view). */
export function viewYaw(step: number): number {
  return ISO_YAW0 + step * (Math.PI / 2);
}

/** Where the camera stands relative to its target for this yaw (pitch fixed). */
export function cameraOffset(yaw: number, dist: number = ISO_DISTANCE, pitch: number = ISO_PITCH): { x: number; y: number; z: number } {
  const flat = Math.cos(pitch) * dist;
  return { x: Math.sin(yaw) * flat, y: Math.sin(pitch) * dist, z: Math.cos(yaw) * flat };
}

/**
 * T13B-11: where the camera target goes when the yaw turns by `d` with `pivot` (the own avatar) kept on its screen spot: the target
 * swings round the pivot the same way the camera offset turns (cameraOffset(yaw + d) = this rotation of cameraOffset(yaw)).
 */
export function turnAbout(target: Vec2, pivot: Vec2, d: number): Vec2 {
  const x = target.x - pivot.x;
  const z = target.z - pivot.z;
  const c = Math.cos(d);
  const s = Math.sin(d);
  return { x: pivot.x + x * c + z * s, z: pivot.z + z * c - x * s };
}

/** One step of a critically damped spring from angle `now` (turning at `vel` rad/s) toward `goal`. Exact, so any frame time is stable. */
export function springAngle(now: number, vel: number, goal: number, dtS: number, w = TURN_SPRING): { yaw: number; vel: number } {
  const x = now - goal;
  if (Math.abs(x) < 0.0005 && Math.abs(vel) < 0.005) return { yaw: goal, vel: 0 };
  const e = Math.exp(-w * dtS);
  const k = (vel + w * x) * dtS;
  return { yaw: goal + (x + k) * e, vel: (vel - w * k) * e };
}

/**
 * T18-1 (tester 18 Dec, 412x915): a player turn pivots round the avatar (T13B-11), so an avatar framed at the room's edge kept its screen
 * spot after a 180 degree turn and the room swung off screen (mostly sky). When the turn settles in a SMALL place, the view eases to the
 * room's middle as far as the avatar stays within `share` of the view width from the centre. Big places (square, land, runs) keep the view.
 */
export const TURN_SETTLE_SHARE = 0.25;
/** A place counts as small (the settle applies) while its longer side is at most this many view heights. */
export const TURN_SETTLE_MAX_VIEWS = 3;
export function turnSettleTarget(avatar: Vec2, bounds: { w: number; d: number }, viewW: number, viewH: number): Vec2 | null {
  if (Math.max(bounds.w, bounds.d) > TURN_SETTLE_MAX_VIEWS * viewH) return null;
  return followTarget({ x: bounds.w / 2, z: bounds.d / 2 }, avatar, viewW * TURN_SETTLE_SHARE);
}

/** The quarter view (step) to settle on when a drag ends at `yaw` while turning at `vel` rad/s. */
export function snapStep(yaw: number, vel: number): number {
  return Math.round((yaw + vel * TURN_FLICK_S - ISO_YAW0) / (Math.PI / 2));
}

/** The target the camera needs so the avatar stays within the dead zone (radius r): unchanged while it is inside. */
export function followTarget(target: Vec2, avatar: Vec2, r: number): Vec2 {
  const dx = avatar.x - target.x;
  const dz = avatar.z - target.z;
  const d = Math.hypot(dx, dz);
  if (d <= r) return target;
  const k = (d - r) / d;
  return { x: target.x + dx * k, z: target.z + dz * k };
}

/** The nearest quarter view where the back walls (facing +z) are not cut away: the camera stands on the +z side. */
export function backWallStep(step: number): number {
  const yaw = viewYaw(step);
  if (Math.cos(yaw) > 0) return step;
  return Math.sin(yaw) > 0 ? step - 1 : step + 1;
}

/** The zoom at which a span of (spanX by spanY) world units fills at most a free area of freeW x freeH CSS px (screen height screenH). */
export function frameZoom(spanX: number, spanY: number, freeW: number, freeH: number, screenH: number): number {
  const ppu1 = screenH / ISO_VIEW_H;
  const zx = spanX > 0 ? freeW / (spanX * ppu1) : Infinity;
  const zy = spanY > 0 ? freeH / (spanY * ppu1) : Infinity;
  return Math.min(zx, zy);
}

export function clampZoom(z: number, floor = ISO_ZOOM_MIN): number {
  return Math.min(ISO_ZOOM_MAX, Math.max(ISO_ZOOM_MIN, floor, z));
}

/**
 * SQ2 MIN ZOOM (S-21): the lowest zoom at which a screen of w x h CSS px spans at most `span` world units of ground, both across (the
 * view width) and in depth (the view height laid on the ground: / sin pitch). Never above ISO_ZOOM_MAX; null span = no floor.
 */
export function spanZoomFloor(span: number | null, w: number, h: number, pitch: number = ISO_PITCH): number {
  if (span === null || !(span > 0) || !(w > 0) || !(h > 0)) return ISO_ZOOM_MIN;
  const across = (ISO_VIEW_H * (w / h)) / span;
  const depth = ISO_VIEW_H / Math.sin(pitch) / span;
  return Math.min(ISO_ZOOM_MAX, Math.max(ISO_ZOOM_MIN, across, depth));
}

/**
 * The ground move (world units) that follows a finger dragged by (dx, dy) CSS px at this yaw, so the floor stays under the finger at EVERY
 * yaw: screen right is (cos yaw, -sin yaw) on the ground, screen up is (-sin yaw, -cos yaw) stretched by the tilt. `perPx` = world units
 * per CSS px (ISO_VIEW_H / zoom / screen height). The camera moves the other way, hence the minus.
 */
export function panGround(dx: number, dy: number, yaw: number, perPx: number): Vec2 {
  const side = -dx * perPx;
  const ahead = (dy * perPx) / Math.sin(ISO_PITCH);
  return { x: Math.cos(yaw) * side - Math.sin(yaw) * ahead, z: -Math.sin(yaw) * side - Math.cos(yaw) * ahead };
}
