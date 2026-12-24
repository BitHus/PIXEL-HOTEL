// FREE LOOK INDOORS (owner 4 Dec: "in the tavern you cannot move the camera freely"). Pure, no DOM, no clock of its own (time is passed in):
// - the PAN CLAMP: the view centre stays within PAN_MARGIN world units of the room (you can never lose the room; a view that already
//   stands farther out, e.g. after a view settle, is not pulled in with a jump, it just goes no farther);
// - the TWO-FINGER PAN: the midpoint of two fingers moves the view, after a small dead zone so a pure pinch or twist never wobbles it
//   (pinch zoom and twist keep working in the same gesture);
// - the RE-CENTRE RULE: a free look ends (the camera eases back onto the avatar over RECENTRE_SMOOTH_S) when the player acts (tap to walk,
//   use, sit, serve), when the avatar moved FREE_LOOK_WALK_U since the look began, or after FREE_LOOK_IDLE_MS without a pan (not while a
//   finger or button still drags, not in build / paint mode).
// One finger never starts anything new here; the guide peek is not a free look (it clears it, so the idle re-centre never undoes a peek).

/** How far past the room (world units) the view centre can be moved: not at all (24 Dec: at 2 the tavern could leave a phone screen nearly whole). */
export const PAN_MARGIN = 0;
/** No pan input for this long (ms) and the camera eases back to the avatar. */
export const FREE_LOOK_IDLE_MS = 4000;
/** The avatar moved this far (world units) since the free look began: the camera eases back. */
export const FREE_LOOK_WALK_U = 0.5;
/** The re-centre ease (critically damped smooth time, s): smooth, never a snap. */
export const RECENTRE_SMOOTH_S = 0.25;
/** Two fingers' midpoint must travel this far (CSS px) before it pans (a pinch or twist alone never pans). */
export const TWO_FINGER_PAN_START_PX = 12;

export interface Ground {
  x: number;
  z: number;
}

/** The view centre clamped to the room (w x d world units) plus `margin` on every side. */
export function clampPan(p: Ground, w: number, d: number, margin: number = PAN_MARGIN, from: Ground = { x: 0, z: 0 }): Ground {
  const c = (v: number, max: number, was: number): number => Math.min(Math.max(max + margin, was), Math.max(Math.min(-margin, was), v));
  return { x: c(p.x, w, from.x), z: c(p.z, d, from.z) };
}

export interface MidPanState {
  /** Midpoint travel (CSS px) collected before the pan engaged. */
  ax: number;
  ay: number;
  engaged: boolean;
}

export const MID_PAN_START: MidPanState = { ax: 0, ay: 0, engaged: false };

/** The midpoint of two fingers. */
export function midpoint(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * One move of two fingers: (dx, dy) = how far their midpoint moved (CSS px). Until the travel reaches TWO_FINGER_PAN_START_PX nothing pans;
 * then the pan applies the travel past the dead zone at once (no jump) and every later move in full.
 */
export function midPanStep(s: MidPanState, dx: number, dy: number, dead: number = TWO_FINGER_PAN_START_PX): { state: MidPanState; dx: number; dy: number } {
  if (s.engaged) return { state: s, dx, dy };
  const ax = s.ax + dx;
  const ay = s.ay + dy;
  const len = Math.hypot(ax, ay);
  if (len < dead) return { state: { ax, ay, engaged: false }, dx: 0, dy: 0 };
  const k = (len - dead) / len;
  return { state: { ax: 0, ay: 0, engaged: true }, dx: ax * k, dy: ay * k };
}

export interface FreeLook {
  on: boolean;
  /** The last pan input (ms). */
  lastPanAt: number;
  /** Where the avatar stood when the look began (null = not known yet). */
  anchor: Ground | null;
}

export const FREE_LOOK_OFF: FreeLook = { on: false, lastPanAt: 0, anchor: null };

/** A player pan (one finger where allowed, two fingers, a mouse drag): the free look starts or goes on. */
export function freeLookPan(s: FreeLook, now: number, avatar: Ground | null): FreeLook {
  return { on: true, lastPanAt: now, anchor: s.on && s.anchor ? s.anchor : avatar };
}

export interface FreeLookInput {
  now: number;
  /** The avatar now (null = not known). */
  avatar: Ground | null;
  /** A finger or button still drags the view: never re-centre under it. */
  dragging: boolean;
  /** Build or paint mode: the view is the builder's. Nothing but an action ends the look, and its idle time counts from leaving the mode. */
  hold: boolean;
  /** The player acted since the last frame (tap to walk, use, sit, serve). */
  acted: boolean;
}

/** One frame: recentre = ease back onto the avatar now (the look is over). */
export function freeLookStep(s: FreeLook, i: FreeLookInput): { state: FreeLook; recentre: boolean } {
  if (!s.on) return { state: s, recentre: false };
  const off = { state: FREE_LOOK_OFF, recentre: true };
  if (i.acted) return off;
  if (i.hold) return { state: { ...s, lastPanAt: i.now, anchor: i.avatar ?? s.anchor }, recentre: false };
  const anchor = s.anchor ?? i.avatar;
  if (i.avatar && anchor && Math.hypot(i.avatar.x - anchor.x, i.avatar.z - anchor.z) > FREE_LOOK_WALK_U) return off;
  if (!i.dragging && i.now - s.lastPanAt >= FREE_LOOK_IDLE_MS) return off;
  return { state: anchor === s.anchor ? s : { ...s, anchor }, recentre: false };
}
