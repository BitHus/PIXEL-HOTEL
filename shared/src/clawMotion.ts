// F1b THE TAVERN CLAW, SKILL TRY (owner 4 Dec: "much too easy, there is no game element"): the claw MOVES and the player times three presses.
// Stage 1 the claw runs along the rail left-right-left (STOP), stage 2 back-front-back (STOP), stage 3 the stop sets the head swinging
// front-back with a slow decay (DROP when it hangs straight). Every press is a time in ms since its stage began; the landing point is a pure
// function of those three times (the client draws the same motion from these functions, a server can replay it). No rng, no clock.

import {
  CLAW_CASE_D,
  CLAW_CASE_W,
  CLAW_STAGE_MAX_MS,
  CLAW_SWEEP_X,
  CLAW_SWEEP_Z,
  CLAW_SWING_A,
  CLAW_SWING_MS,
  CLAW_SWING_TAU_MS,
} from './config.ts';

/** One try: when each press came, in ms since its stage began (stage 2 begins at the stage 1 press, stage 3 at the stage 2 press). */
export interface ClawInput {
  /** Day of the visible pile, when playing from the cabinet. */
  pileDay?: string;
  xMs: number;
  zMs: number;
  dropMs: number;
}

/** The motion numbers (cells, cells per second, ms) the client needs to draw the same claw. */
export interface ClawMotion {
  caseW: number;
  caseD: number;
  sweepX: number;
  sweepZ: number;
  swingA: number;
  swingMs: number;
  swingTauMs: number;
  stageMaxMs: number;
}

export const CLAW_MOTION: ClawMotion = {
  caseW: CLAW_CASE_W,
  caseD: CLAW_CASE_D,
  sweepX: CLAW_SWEEP_X,
  sweepZ: CLAW_SWEEP_Z,
  swingA: CLAW_SWING_A,
  swingMs: CLAW_SWING_MS,
  swingTauMs: CLAW_SWING_TAU_MS,
  stageMaxMs: CLAW_STAGE_MAX_MS,
};

/** A stage time clamped to 0..stageMaxMs (null for a non-number or a negative time). */
export function stageMs(ms: number, m: ClawMotion = CLAW_MOTION): number | null {
  if (!Number.isFinite(ms) || ms < 0) return null;
  return Math.min(ms, m.stageMaxMs);
}

/** A ping-pong run from 0 to len and back at speed (per second): the position and the direction (+1 / -1) at ms. */
export function pingPong(ms: number, speed: number, len: number): { pos: number; dir: 1 | -1 } {
  if (!(len > 0) || !(speed > 0)) return { pos: 0, dir: 1 };
  const p = ((Math.max(0, ms) * speed) / 1000) % (2 * len);
  return p <= len ? { pos: p, dir: 1 } : { pos: 2 * len - p, dir: -1 };
}

/** Stage 1: the claw's x on the rail ms after the stage began (starts at the left wall, moving right). */
export function clawRailX(ms: number, m: ClawMotion = CLAW_MOTION): number {
  return pingPong(ms, m.sweepX, m.caseW).pos;
}

/** Stage 2: the claw's z ms after the stage began (starts at the back, moving to the front) and its direction. */
export function clawRailZ(ms: number, m: ClawMotion = CLAW_MOTION): { pos: number; dir: 1 | -1 } {
  return pingPong(ms, m.sweepZ, m.caseD);
}

/**
 * Stage 3: the head's swing offset along z, ms after the stop. It starts at full swing on the side it was trailing (against the last
 * direction `dir`), swings through straight (0) every half period and slowly calms (e^-t/tau): waiting helps a little, never fully.
 */
export function clawSwing(ms: number, dir: 1 | -1, m: ClawMotion = CLAW_MOTION): number {
  const t = Math.max(0, ms);
  return -dir * m.swingA * Math.exp(-t / m.swingTauMs) * Math.cos((2 * Math.PI * t) / m.swingMs);
}

/** Where the claw lands for a try (clamped into the case), or null for a bad input. Same input = same point. */
export function clawLanding(input: ClawInput, m: ClawMotion = CLAW_MOTION): { x: number; z: number } | null {
  const xMs = stageMs(input?.xMs, m);
  const zMs = stageMs(input?.zMs, m);
  const dropMs = stageMs(input?.dropMs, m);
  if (xMs === null || zMs === null || dropMs === null) return null;
  const x = clawRailX(xMs, m);
  const z = clawRailZ(zMs, m);
  const sz = z.pos + clawSwing(dropMs, z.dir, m);
  return { x: Math.max(0, Math.min(m.caseW, x)), z: Math.max(0, Math.min(m.caseD, sz)) };
}

/** The ideal press times to land on (x, z): first pass of each rail, drop at the first straight moment (for the skill gate and a demo). */
export function idealInput(x: number, z: number, m: ClawMotion = CLAW_MOTION): ClawInput {
  return { xMs: (x / m.sweepX) * 1000, zMs: (z / m.sweepZ) * 1000, dropMs: m.swingMs / 4 };
}
