// D13 PARKOUR (IDEAS-14DEC J1 J3 J5 J7): the pure rules of a practice course. A BODY runs, jumps and falls over the course's pads (stacks
// of blocks on a flat lawn at height 0) in fixed ticks; the RUN on top of it keeps the clock (the sum of the ticks: no clock is read here),
// the last flag and the finish. EDGE FORGIVENESS (J5): a landing counts up to PK_EDGE_GRACE past a pad's edge, you stand there too, and a
// jump still goes PK_COYOTE_MS after walking off (a press just before a landing is kept PK_JUMP_BUFFER_MS). A FALL (J7) is a landing on the
// lawn after you touched a pad: you stand on the last flag at once, the clock runs on, nothing else is lost. Looks only: no money, no
// gems, no save; the best time lives on the device (client). Feel numbers follow the realm jump (config/realm.ts) so both feel the same.
import type { ParkourCourse, ParkourPad } from './parkourCourse.ts';

export * from './parkourCourse.ts';

/** One block of a pad (units; the room's block size, blocks/blockLayout BLOCK_H). */
export const PK_BLOCK = 0.96;
/** Run speed (units/s): the room walk (HOTEL_WALK_SPEED 128 px/s at 32 px a unit). */
export const PK_RUN_SPEED = 4;
/** Jump height (units; a one-block step up clears with room to spare, two never) and gravity (units/s^2), as REALM_JUMP_APEX / GRAVITY. */
export const PK_JUMP_APEX = 1.3;
export const PK_GRAVITY = 30;
export const PK_FALL_MAX = 20;
/** J5: a jump still goes this long after walking off an edge, and a press this long before a landing jumps on landing (ms). */
export const PK_COYOTE_MS = 110;
export const PK_JUMP_BUFFER_MS = 130;
/** J5: a pad still holds you (and catches a landing) this far past its edge (units). */
export const PK_EDGE_GRACE = 0.2;
/** The longest tick (ms): a longer step is cut into ticks, so a slow frame never jumps through a pad. */
export const PK_TICK_MS = 16;
/** Tap-to-hop: the body jumps by itself when the ground this far ahead is gone or a pad stands in the way (units). */
export const PK_AUTO_LOOK = 0.14;
/** A pad side lower than this above the feet is walked onto, not bumped into (units). */
const STEP_UP = 0.05;
const EPS = 1e-6;

export interface PkBody {
  x: number;
  z: number;
  /** Feet height (units; 0 = the lawn). */
  h: number;
  vy: number;
  grounded: boolean;
  /** The pad stood on (-1 = the lawn); in the air the pad last stood on. */
  pad: number;
  coyoteMs: number;
  bufMs: number;
}

export interface PkInput {
  /** Wanted ground direction (units, length 0..1 = the stick's push). */
  dx: number;
  dz: number;
  /** The Jump went down since the last step. */
  jump: boolean;
  /** Tap-to-hop: jump by itself at the edge (PK_AUTO_LOOK). */
  auto?: boolean;
}

export const padTop = (p: ParkourPad): number => p.level * PK_BLOCK;
const halfX = (p: ParkourPad): number => (p.nx * PK_BLOCK) / 2;
const halfZ = (p: ParkourPad): number => (p.nz * PK_BLOCK) / 2;

/** True if (x, z) is on the pad's footprint grown by `grace` (units). */
export function inPad(p: ParkourPad, x: number, z: number, grace = 0): boolean {
  return Math.abs(x - p.x) <= halfX(p) + grace && Math.abs(z - p.z) <= halfZ(p) + grace;
}

/** The highest pad top at or under `maxH` that holds (x, z) (with `grace`), or the lawn: { pad: -1, top: 0 }. */
export function supportAt(c: ParkourCourse, x: number, z: number, maxH: number, grace = PK_EDGE_GRACE): { pad: number; top: number } {
  let best = { pad: -1, top: 0 };
  c.pads.forEach((p, i) => {
    const t = padTop(p);
    if (t <= maxH + EPS && t > best.top && inPad(p, x, z, grace)) best = { pad: i, top: t };
  });
  return best;
}

/** A pad side stands in the way of feet at height h at (x, z) (its real footprint, no grace). */
export function bumps(c: ParkourCourse, x: number, z: number, h: number): boolean {
  return c.pads.some((p) => padTop(p) > h + STEP_UP && inPad(p, x, z));
}

/** Standing still on pad i (its middle): a start or a respawn on a flag. */
export function pkStandOn(c: ParkourCourse, i: number): PkBody {
  const p = c.pads[i]!;
  return { x: p.x, z: p.z, h: padTop(p), vy: 0, grounded: true, pad: i, coyoteMs: 0, bufMs: 0 };
}

/** Tap-to-hop: jump now (grounded, moving along (dx, dz)): the ground just ahead is lower, or a pad side is just ahead. */
export function autoJumpNow(c: ParkourCourse, b: PkBody, dx: number, dz: number): boolean {
  const l = Math.hypot(dx, dz);
  if (!b.grounded || l < EPS) return false;
  const ax = b.x + (dx / l) * PK_AUTO_LOOK;
  const az = b.z + (dz / l) * PK_AUTO_LOOK;
  return supportAt(c, ax, az, b.h).top < b.h - EPS || bumps(c, ax, az, b.h);
}

export interface PkBodyStep {
  body: PkBody;
  jumped: boolean;
  /** The pad landed on this step (-1 = the lawn), null = no landing. */
  landed: number | null;
}

const takeOff = (): number => Math.sqrt(2 * PK_GRAVITY * PK_JUMP_APEX);

/** One tick (dtMs <= PK_TICK_MS) of the body: move with side bumps per axis, jump (buffer, coyote, auto), fall, land (edge grace). */
export function stepBody(c: ParkourCourse, b0: PkBody, inp: PkInput, dtMs: number): PkBodyStep {
  const dt = dtMs / 1000;
  const b = { ...b0 };
  let jumped = false;
  let landed: number | null = null;
  b.bufMs = inp.jump ? PK_JUMP_BUFFER_MS : Math.max(0, b.bufMs - dtMs);
  if (!b.grounded) b.coyoteMs = Math.max(0, b.coyoteMs - dtMs);
  // Tap-to-hop decides before the move, from where the feet are now.
  if (inp.auto && autoJumpNow(c, b, inp.dx, inp.dz)) b.bufMs = Math.max(b.bufMs, 1);
  if (b.bufMs > 0 && (b.grounded || b.coyoteMs > 0)) {
    b.vy = takeOff();
    b.grounded = false;
    b.coyoteMs = 0;
    b.bufMs = 0;
    jumped = true;
  }
  // Move: the push is at most 1; a pad side stops that axis only (slide along it).
  const m = Math.hypot(inp.dx, inp.dz);
  const k = m > 1 ? 1 / m : 1;
  const nx = b.x + inp.dx * k * PK_RUN_SPEED * dt;
  const nz = b.z + inp.dz * k * PK_RUN_SPEED * dt;
  if (!bumps(c, nx, b.z, b.h)) b.x = nx;
  if (!bumps(c, b.x, nz, b.h)) b.z = nz;
  if (b.grounded) {
    const s = supportAt(c, b.x, b.z, b.h);
    if (s.top < b.h - EPS) {
      // Walked off an edge: fall, a jump still goes for a moment.
      b.grounded = false;
      b.vy = 0;
      b.coyoteMs = PK_COYOTE_MS;
    } else {
      // Walked across onto the next pad (inside the edge grace): that is an arrival too.
      if (s.pad !== b.pad) landed = s.pad;
      b.pad = s.pad;
    }
  }
  if (!b.grounded) {
    const v0 = b.vy;
    b.vy = Math.max(-PK_FALL_MAX, b.vy - PK_GRAVITY * dt);
    const h0 = b.h;
    b.h += ((v0 + b.vy) / 2) * dt;
    if (b.vy <= 0) {
      const s = supportAt(c, b.x, b.z, h0);
      if (b.h <= s.top + EPS) {
        b.h = s.top;
        b.vy = 0;
        b.grounded = true;
        b.coyoteMs = 0;
        b.pad = s.pad;
        landed = s.pad;
      }
    }
  }
  return { body: b, jumped, landed };
}

export type PkPhase = 'ready' | 'running' | 'done';

export interface PkRun {
  phase: PkPhase;
  /** Run time so far (ms): the sum of the ticks since the take-off from the start. */
  ms: number;
  /** The pad you come back to after a fall (the start, then each flag reached). */
  flag: number;
  /** Flags reached this run (pad indexes). */
  flags: number[];
  /** A pad other than the start was touched this run (before that a lawn landing is stepping off, not a fall). */
  touched: boolean;
  falls: number;
}

export type PkEvent = 'jump' | 'land' | 'start' | 'flag' | 'fall' | 'finish' | 'needFlags' | 'leave';

export const newPkRun = (): PkRun => ({ phase: 'ready', ms: 0, flag: 0, flags: [], touched: false, falls: 0 });

export const flagPads = (c: ParkourCourse): number[] => c.pads.flatMap((p, i) => (p.kind === 'flag' ? [i] : []));

export interface PkStep {
  run: PkRun;
  body: PkBody;
  events: PkEvent[];
}

/**
 * The run over dtMs (cut into ticks). ready: on the start; leaving it starts the clock. running: a lawn landing before any other pad =
 * 'leave' (stepped off the start), after = 'fall' (stand on the last flag); a flag pad = 'flag'; the finish with every flag = 'finish'
 * (else 'needFlags'). done: a lawn landing = 'leave'. 'leave' stops the step (the client takes the avatar back to the room).
 */
export function stepCourse(c: ParkourCourse, run0: PkRun, body0: PkBody, inp: PkInput, dtMs: number): PkStep {
  let run = { ...run0, flags: [...run0.flags] };
  let body = body0;
  const events: PkEvent[] = [];
  let left = Math.max(0, dtMs);
  let jump = inp.jump;
  const start = c.pads.findIndex((p) => p.kind === 'start');
  const finish = c.pads.findIndex((p) => p.kind === 'finish');
  while (left > EPS) {
    const d = Math.min(PK_TICK_MS, left);
    left -= d;
    const s = stepBody(c, body, { ...inp, jump }, d);
    jump = false;
    body = s.body;
    if (s.jumped) events.push('jump');
    if (run.phase === 'running') run.ms += d;
    if (run.phase === 'ready' && !(body.grounded && body.pad === start)) {
      run = { ...newPkRun(), phase: 'running', flag: start };
      events.push('start');
    }
    if (s.landed === null) continue;
    events.push('land');
    const at = s.landed;
    if (at === -1) {
      if (run.phase !== 'running' || !run.touched) {
        events.push('leave');
        return { run: { ...run, phase: run.phase === 'done' ? 'done' : 'ready' }, body, events };
      }
      run.falls++;
      body = pkStandOn(c, run.flag);
      events.push('fall');
      continue;
    }
    if (run.phase !== 'running') continue;
    if (at === start) {
      // Back on the start before any other pad: not started yet.
      if (!run.touched) run = newPkRun();
      continue;
    }
    run.touched = true;
    const pad = c.pads[at]!;
    if (pad.kind === 'flag' && !run.flags.includes(at)) {
      run.flags.push(at);
      run.flag = at;
      events.push('flag');
    } else if (at === finish) {
      if (flagPads(c).every((f) => run.flags.includes(f))) {
        run.phase = 'done';
        events.push('finish');
      } else if (!events.includes('needFlags')) events.push('needFlags');
    }
  }
  return { run, body, events };
}

export type PkMedal = 'gold' | 'silver' | 'bronze';

/** J3: the medal a finished time earns (null = slower than bronze). */
export function pkMedal(c: ParkourCourse, ms: number): PkMedal | null {
  if (ms <= c.medals.gold) return 'gold';
  if (ms <= c.medals.silver) return 'silver';
  if (ms <= c.medals.bronze) return 'bronze';
  return null;
}

/** A run time as shown: "9.84 s" (hundredths, cut not rounded, so a shown time is never better than the real one). */
export function pkTime(ms: number): string {
  const cs = Math.floor(Math.max(0, ms) / 10);
  return `${Math.floor(cs / 100)}.${String(cs % 100).padStart(2, '0')} s`;
}

/** The line at the finish. `best` = the best on this device BEFORE this run (null = none). */
export function pkFinishLine(c: ParkourCourse, ms: number, best: number | null): string {
  const medal = pkMedal(c, ms);
  const word = medal ? `${medal[0]!.toUpperCase()}${medal.slice(1)}! ` : '';
  const t = pkTime(ms);
  const newBest = best === null || ms < best;
  const tail = newBest ? (best === null ? '' : ' A new best.') : ` Your best is ${pkTime(best)}.`;
  if (medal === 'gold') return `${word}${t}.${tail}`;
  const next = medal === 'silver' ? c.medals.gold : medal === 'bronze' ? c.medals.silver : c.medals.bronze;
  const nextWord = medal === 'silver' ? 'gold' : medal === 'bronze' ? 'silver' : 'bronze';
  return `${word}${t}.${tail} ${nextWord[0]!.toUpperCase()}${nextWord.slice(1)} is ${pkTime(next)} or better.`;
}
