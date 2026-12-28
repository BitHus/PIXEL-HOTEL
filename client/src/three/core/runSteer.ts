// STICK IN THE CRYPT AND THE MINE (owner Q8, 1 Dec; docs/PLAN-CONTROLS-MOBS.md): the floating stick (core/stick3d.ts) or WASD / arrows walk the
// avatar of a run in a screen direction. It feeds the SAME input as the hold-steer: every RUN_RESEND_MS (or at once when the direction
// turns) a goal RUN_LOOK_PX ahead (shared stickGoal: wall slide on the run's nav grid) goes out as a click_point; letting go sends the
// avatar's own spot (it stops). No rules here: the run walks, digs and fights as before.
import * as THREE from 'three';
import { type NavGrid, type Point, stickGoal } from '@pixel-hotel/shared';
import { groundDir, isMoveKey, keysDir, type StickVec } from './moveMode.ts';

/** How often (ms) a held direction sends a new goal. */
export const RUN_RESEND_MS = 100;
/** The goal lies this far ahead (world px): longer than one resend walks (80 px/s * 0.1 s). */
export const RUN_LOOK_PX = 48;
/** A direction this different (radians) sends at once. */
const TURN_RESEND_RAD = 0.35;
/** A goal closer than this is a wall straight ahead. */
const MIN_STEP_PX = 1.5;

/** The angle (radians, 0..PI) between two directions; 0 when one of them is none. */
export function dirTurn(a: Point, b: Point): number {
  const la = Math.hypot(a.x, a.y);
  const lb = Math.hypot(b.x, b.y);
  if (la === 0 || lb === 0) return 0;
  return Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y));
}

/** True when a held direction should send a goal now (first send, the resend beat, or a turn). */
export function steerDue(steering: boolean, now: number, lastSend: number, dir: Point, lastDir: Point): boolean {
  return !steering || now - lastSend >= RUN_RESEND_MS || dirTurn(dir, lastDir) > TURN_RESEND_RAD;
}

/** The goal ahead of `from` along `dir`, or null when a wall is straight ahead. */
export function runSteerGoal(grid: NavGrid, from: Point, dir: Point): Point | null {
  const g = stickGoal(grid, from, dir, RUN_LOOK_PX);
  return Math.hypot(g.x - from.x, g.y - from.y) < MIN_STEP_PX ? null : g;
}

export interface RunSteerHooks {
  stick: () => StickVec;
  camera: () => THREE.Camera;
  /** The run's nav grid, null when none. */
  grid: () => NavGrid | null;
  /** The player's spot in the run (world px). */
  pos: () => Point;
  /** Sends click_point (a goal, or the own spot to stop). */
  send: (p: Point) => void;
  /** The stick and keys may steer now (run live, no panel open). */
  enabled: () => boolean;
  /** A pressed blow still has to land: no goal goes out, it would wipe the blow. */
  wait?: () => boolean;
}

export interface RunSteer {
  update(now: number): void;
  /** The ground direction (world px axes) while steering, else null: the dodge aims along it. */
  readonly dir: Point | null;
  readonly steering: boolean;
  /** The walk was cut short (a blow): the next update sends the goal at once. */
  again(): void;
  /** By-place steering shares the same deferred stop as the floating stick and keys. */
  stop(): void;
  cancelStop(): void;
  /** Forget a steer without sending anything (the run ended). */
  reset(): void;
}

export function createRunSteer(h: RunSteerHooks): RunSteer {
  const keys = new Set<string>();
  const typing = (e: KeyboardEvent): boolean => e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || !isMoveKey(e.code) || !h.enabled()) return;
    e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const toCam = new THREE.Vector3();
  let steering = false;
  let stopping = false;
  let lastSend = -Infinity;
  let lastDir: Point = { x: 0, y: 0 };
  let dir: Point | null = null;
  const stop = (): void => {
    steering = false;
    dir = null;
    lastSend = -Infinity;
    stopping = !!h.wait?.();
    if (!stopping) h.send({ ...h.pos() });
  };
  return {
    stop,
    cancelStop() {
      stopping = false;
    },
    get dir() {
      return dir;
    },
    get steering() {
      return steering;
    },
    again() {
      lastSend = -Infinity;
    },
    reset() {
      stopping = false;
      steering = false;
      dir = null;
      lastSend = -Infinity;
      keys.clear();
    },
    update(now) {
      const grid = h.grid();
      const s = h.stick();
      const k = keysDir(keys);
      const v = s.m > 0 ? s : { x: k.x, y: k.y, m: Math.hypot(k.x, k.y) };
      if (!grid || !h.enabled() || v.m === 0) {
        if (!h.enabled()) keys.clear();
        if (steering || stopping) stop();
        return;
      }
      stopping = false;
      if (h.wait?.()) return;
      h.camera().getWorldDirection(toCam).negate();
      const g = groundDir(v.x, v.y, toCam.x, toCam.z);
      const d = { x: g.x, y: g.z };
      if (!steerDue(steering, now, lastSend, d, lastDir)) return;
      steering = true;
      lastSend = now;
      lastDir = d;
      dir = d;
      const goal = runSteerGoal(grid, h.pos(), d);
      // A wall straight ahead: stand (the walk in progress ends where it is).
      h.send(goal ?? { ...h.pos() });
    },
  };
}
