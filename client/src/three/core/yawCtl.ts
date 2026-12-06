// FREE CAMERA ROTATION (owner 2 Dec: "rotating must be in, you cannot build without it"): the yaw of the 3D camera as one small pure state,
// shared by the room rig (cameraRig.ts) and the realm camera. The tilt stays fixed; the yaw is FREE: a drag, a two-finger twist, the
// rotate buttons and the keys all move it, it eases critically damped to its goal and never jitters. 'Snap to quarters' (Settings,
// default off) only decides where a gesture settles. No three.js, no DOM: time is passed in.
import { ISO_YAW0, springAngle, TURN_FLICK_S, viewYaw } from './isoCamera.ts';

const QUARTER = Math.PI / 2;
/** One key press or one tap on a rotate button turns this much (free mode); snapped mode turns a whole quarter. */
export const TURN_STEP_FREE = Math.PI / 6;
/** Holding a rotate button spins at this speed (rad/s, about 100 degrees a second). */
export const SPIN_RAD_PER_S = 1.75;
/** A two-finger twist must pass this angle (rad, about 7 degrees) before it turns the room, so a pure pinch never rotates. */
export const TWIST_DEAD_RAD = 0.12;
/** The turn the flick may carry on after a release (rad) so a hard flick cannot spin for ever. */
const FLICK_MAX_RAD = Math.PI;

/** The goal yaw a gesture settles on: snapped = the nearest quarter view (with the flick), free = where it carries on to. */
export function settleGoal(yaw: number, vel: number, snap: boolean): number {
  const carry = Math.max(-FLICK_MAX_RAD, Math.min(FLICK_MAX_RAD, vel * TURN_FLICK_S));
  if (snap) return viewYaw(Math.round((yaw + carry - ISO_YAW0) / QUARTER));
  return yaw + carry;
}

/** The nearest quarter view yaw to this yaw. */
export function nearestQuarter(yaw: number): number {
  return viewYaw(Math.round((yaw - ISO_YAW0) / QUARTER));
}

/** The first view's yaw, as the equivalent angle nearest to `yaw` (a reset never spins several turns back). */
export function nearestStartYaw(yaw: number, home: number = ISO_YAW0): number {
  return home + Math.PI * 2 * Math.round((yaw - home) / (Math.PI * 2));
}

/** The nearest yaw (turning the shorter way) where the back walls show: the camera on the +z side (cos yaw >= 0.2; they show from -0.18). */
export function wallsYaw(yaw: number): number {
  const c = Math.cos(yaw);
  if (c >= 0.2) return yaw;
  // The two yaws with cos = 0.2 are +-acos(0.2) around 0 (mod 2 pi); pick the nearer in turning distance.
  const edge = Math.acos(0.2);
  const k = Math.round(yaw / (Math.PI * 2));
  const base = k * Math.PI * 2;
  const options = [base - edge, base + edge, base - Math.PI * 2 + edge, base + Math.PI * 2 - edge];
  return options.reduce((best, o) => (Math.abs(o - yaw) < Math.abs(best - yaw) ? o : best));
}

/** The smallest signed difference of two angles, in (-pi, pi]. */
export function angleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

export interface TwistState {
  /** The turning gathered so far inside the dead zone (rad). */
  acc: number;
  engaged: boolean;
}

/**
 * Two fingers moved: `d` = the change of the angle between them (rad, screen angle, clockwise positive). Returns the yaw change to apply:
 * nothing inside the dead zone (a pure pinch wobbles a few degrees), then the turn that went past it, then every later change as it comes.
 * A clockwise twist turns the room clockwise (yaw grows).
 */
export function twistStep(s: TwistState, d: number, dead: number = TWIST_DEAD_RAD): { state: TwistState; applied: number } {
  if (s.engaged) return { state: s, applied: d };
  const acc = s.acc + d;
  if (Math.abs(acc) < dead) return { state: { acc, engaged: false }, applied: 0 };
  return { state: { acc: 0, engaged: true }, applied: acc - Math.sign(acc) * dead };
}

export const TWIST_START: TwistState = { acc: 0, engaged: false };

/** The yaw state: the shown yaw, its goal, the turning speed and a drag / twist in progress. */
export class YawCtl {
  yaw: number;
  goal: number;
  vel = 0;
  dragging = false;
  /** A held rotate button: -1, 0 or +1. */
  spinning: -1 | 0 | 1 = 0;
  private dragged = 0;
  private movedAt = 0;

  constructor(start: number = viewYaw(0)) {
    this.yaw = start;
    this.goal = start;
  }

  /** A gesture turns the room by `d` rad right now (it follows the fingers; the spring takes over on release). */
  rotate(d: number, nowMs: number): void {
    if (!this.dragging) {
      this.dragging = true;
      this.vel = 0;
      this.dragged = 0;
    }
    this.yaw += d;
    this.goal = this.yaw;
    this.dragged += d;
    this.movedAt = nowMs;
  }

  /** The gesture ended: settle (a flick carries on a little; snap picks the nearest quarter). */
  end(nowMs: number, snap: boolean): void {
    if (!this.dragging) return;
    this.dragging = false;
    if (nowMs - this.movedAt > 80) this.vel = 0;
    this.goal = settleGoal(this.yaw, this.vel, snap);
  }

  /** A key or a button tap: one step (a free step, or a whole quarter when snapped). */
  nudge(dir: 1 | -1, snap: boolean): void {
    if (snap) this.goal = viewYaw(Math.round((this.goal - ISO_YAW0) / QUARTER) + dir);
    else this.goal += dir * TURN_STEP_FREE;
  }

  /** A held rotate button; 0 lets go (snapped mode then settles on a quarter). */
  spin(dir: -1 | 0 | 1, snap: boolean): void {
    this.spinning = dir;
    if (dir === 0 && snap) this.goal = nearestQuarter(this.goal);
  }

  /** The settings flipped to 'Snap to quarters': settle on the nearest one. */
  snapNow(): void {
    this.goal = nearestQuarter(this.goal);
  }

  /** ONE SHARED YAW (cameraPrefs.followShared): another camera turned while this one was off screen; jump there, no spin, no drag left. */
  adopt(v: number): void {
    this.yaw = v;
    this.goal = v;
    this.vel = 0;
    this.spinning = 0;
    this.dragging = false;
    this.dragged = 0;
  }

  /** Back to the first view (a compass tap); `home` = that view's yaw (SQ2: the castle square looks north). */
  reset(home: number = ISO_YAW0): void {
    this.goal = nearestStartYaw(this.goal, home);
  }

  /** SQ2: jump (no spin; a room switch hides it under the fade) to the equivalent of `v` nearest the yaw now. */
  face(v: number): void {
    this.adopt(nearestStartYaw(this.goal, v));
  }

  /** Turn to the nearest view where the back walls show (wall items are placed there), the shorter way. */
  showBackWalls(): void {
    this.goal = wallsYaw(this.goal);
  }

  /** One frame (dt in s): the spring toward the goal; while dragging only the flick speed is tracked. */
  update(dtS: number): void {
    if (this.dragging) {
      if (dtS > 0) this.vel += (this.dragged / dtS - this.vel) * Math.min(1, dtS * 20);
      this.dragged = 0;
      return;
    }
    if (this.spinning !== 0) this.goal += this.spinning * SPIN_RAD_PER_S * dtS;
    ({ yaw: this.yaw, vel: this.vel } = springAngle(this.yaw, this.vel, this.goal, dtS));
  }
}
