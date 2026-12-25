// BARREL BOWLING (PLAN-FUN-MINIGAMES item 1, owner Q51): the pure scoring and knock-over maths. Score only: no money, no items, no rng, no shared/ rule.
// Units: the lane is LANE_W wide (x right) and LANE_L long (y from the foul line at 0 towards the tankards). Everything is deterministic:
// the same swipe on the same standing tankards gives the same frames. Own tiny circle physics (no engine in the repo): the barrel hits
// tankards, a tankard that is hit hard enough falls, and a falling tankard knocks the next one (the chain).

export const LANE_W = 56;
export const LANE_L = 112;
export const PIN_COUNT = 6;
export const FRAMES = 3;
export const BALL_R = 3.4;
export const PIN_R = 3;
/** Between two neighbours in a row. */
export const PIN_GAP = 9.6;
export const BALL_START = { x: LANE_W / 2, y: 6 } as const;
/** The biggest aim angle (rad) from straight ahead. */
export const MAX_AIM = 0.3;
export const MIN_SPEED = 26;
export const MAX_SPEED = 118;
/** Sideways pull (units/s^2) of a full bend. */
export const CURVE_ACCEL = 13;
const STEP = 1 / 120;
/** One recorded frame per this many steps (the view plays them at 60 fps). */
const REC_EVERY = 2;
const MAX_STEPS = 120 * 5;
const KNOCK_BALL = 14;
/** How hard one tankard must hit the next to tip it. These numbers were picked by sweeping them (25 Dec): one clean strike window of about
 *  0.03 rad either side of the front tankard at a good power, fewer down step by step beside it, no strike when rolled softly or too hard. */
const KNOCK_PIN = 16;
/** Harder than this and the tankards fly off before they tip each other: every bit of power above it asks HARD_KNOCK more. */
export const GOOD_POWER = { from: 0.7, to: 0.88 } as const;
const HARD_FROM = 0.85;
const HARD_KNOCK = 260;
const PIN_FRICTION = 2.4;
const BALL_FRICTION = 0.05;
const BALL_MASS = 1.5;

export interface Vec {
  x: number;
  y: number;
}

/**
 * SPEELTEST 25 DEC (one straight swipe, repeated, was five strikes): every new set-up of tankards has its own lane. `shift` = how far the
 * tankards stand beside the middle, `lean` = the sideways pull of the leaning floor (units/s^2, + = to the right). Both are DRAWN before the
 * roll and follow a fixed list: no luck. A slow barrel is pulled further off its line than a fast one, so aim and power belong together.
 */
export interface LaneSet {
  shift: number;
  lean: number;
}
/** The set-ups of a game in order (a game has at most FRAMES + 2 fresh ones); the next game takes the next list. */
export const LANES: readonly (readonly LaneSet[])[] = [
  [{ shift: 0, lean: 32 }, { shift: 11, lean: 0 }, { shift: -12, lean: 14 }, { shift: 2, lean: -14 }, { shift: 6, lean: -30 }],
  [{ shift: 8, lean: 0 }, { shift: 0, lean: 34 }, { shift: 8, lean: -30 }, { shift: -9, lean: 12 }, { shift: 3, lean: 16 }],
  [{ shift: -9, lean: 0 }, { shift: 0, lean: -34 }, { shift: -8, lean: 28 }, { shift: 9, lean: 14 }, { shift: -4, lean: -14 }],
];
/** The lane of set-up `rack` (0 = the first) in game number `game` of this visit. */
export function laneOf(game: number, rack: number): LaneSet {
  const g = LANES[((game % LANES.length) + LANES.length) % LANES.length]!;
  return g[rack % g.length]!;
}
/** What the player reads before the first roll at a set-up. */
export function laneLine(l: LaneSet): string {
  if (l.lean !== 0) return `The floor leans ${l.lean > 0 ? 'right' : 'left'}. Aim against it.`;
  if (l.shift !== 0) return `The tankards stand to the ${l.shift > 0 ? 'right' : 'left'}.`;
  return 'A level lane. Aim at the front tankard.';
}

/** The six tankards as a triangle: 1 in front, 2, then 3 at the back. Ids 0..5. */
export function pinSpots(shift = 0): Vec[] {
  const c = LANE_W / 2 + shift;
  const d = PIN_GAP;
  return [
    { x: c, y: 80 },
    { x: c - d / 2, y: 86 },
    { x: c + d / 2, y: 86 },
    { x: c - d, y: 92 },
    { x: c, y: 92 },
    { x: c + d, y: 92 },
  ];
}

/** What the player's swipe says: aim (rad, + = right), power 0..1, curve -1..1 (+ = pulls right). */
export interface RollInput {
  angle: number;
  power: number;
  curve: number;
}

export interface PinFrame {
  x: number;
  y: number;
  fallen: boolean;
}

export interface RollFrame {
  ball: Vec;
  pins: PinFrame[];
}

export interface RollResult {
  frames: RollFrame[];
  /** Ids of tankards that were standing before and are down now. */
  knocked: number[];
  gutter: boolean;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** A swipe in screen px (dx right, dy DOWN; a roll goes up the screen) plus the bend of its path -> a roll input; null = too short. */
export function swipeToInput(dx: number, dy: number, bend: number, fullPx: number): RollInput | null {
  const len = Math.hypot(dx, dy);
  if (len < 14 || dy > -4) return null; // a roll needs an upward swipe
  const angle = clamp(Math.atan2(dx, -dy), -MAX_AIM, MAX_AIM);
  const power = clamp(len / fullPx, 0.25, 1);
  return { angle, power, curve: clamp(bend, -1, 1) };
}

/** Signed bend of a finger path, -1..1: + when the path bows to the LEFT of the straight line (so it ends up bending right). 0 = straight enough. */
export function pathBend(pts: readonly Vec[]): number {
  if (pts.length < 3) return 0;
  const a = pts[0]!;
  const b = pts[pts.length - 1]!;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 14) return 0;
  let best = 0;
  for (const p of pts) {
    // signed distance of p from the chord, + = LEFT of an upward travel (screen y is down)
    const dev = ((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len;
    if (Math.abs(dev) > Math.abs(best)) best = dev;
  }
  const v = clamp(best / (len * 0.25), -1, 1);
  return Math.abs(v) < 0.12 ? 0 : v;
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  m: number;
}

type Pin = Body & { fallen: boolean; alive: boolean };

/** The roll: simulate until everything rests; frames are for the view. `standing` marks which tankards (ids 0..5) are up. */
export function simulateRoll(standing: readonly boolean[], input: RollInput, spotsIn?: readonly Vec[], lean = 0): RollResult {
  const spots = spotsIn ?? pinSpots();
  const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * input.power;
  const ball: Body = { x: BALL_START.x, y: BALL_START.y, vx: Math.sin(input.angle) * speed, vy: Math.cos(input.angle) * speed, r: BALL_R, m: BALL_MASS };
  const pins: Pin[] = spots.map((s, i) => ({ x: s.x, y: s.y, vx: 0, vy: 0, r: PIN_R, m: 1, fallen: false, alive: standing[i] === true }));
  const knockPin = KNOCK_PIN + Math.max(0, input.power - HARD_FROM) * HARD_KNOCK;
  let gutter = false;
  let ballOn = true;
  const frames: RollFrame[] = [];
  const snap = (): void => {
    frames.push({ ball: { x: ball.x, y: ball.y }, pins: pins.map((p) => ({ x: p.x, y: p.y, fallen: p.fallen })) });
  };
  snap();
  for (let step = 1; step <= MAX_STEPS; step++) {
    if (ballOn) {
      if (!gutter) {
        // the bend and the leaning floor pull sideways
        ball.vx += (input.curve * CURVE_ACCEL + lean) * STEP;
        if (ball.x < BALL_R * 0.4 || ball.x > LANE_W - BALL_R * 0.4) gutter = true;
      }
      if (gutter) {
        ball.vx = 0;
        ball.x = ball.x < LANE_W / 2 ? -BALL_R : LANE_W + BALL_R;
      }
      ball.x += ball.vx * STEP;
      ball.y += ball.vy * STEP;
      const k = Math.exp(-BALL_FRICTION * STEP);
      ball.vx *= k;
      ball.vy *= k;
      if (Math.hypot(ball.vx, ball.vy) < 6 || ball.y > LANE_L + 8) ballOn = false;
    }
    let moving = ballOn;
    for (const p of pins) {
      if (!p.alive) continue;
      const k = Math.exp(-PIN_FRICTION * STEP);
      p.vx *= k;
      p.vy *= k;
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      // swept into the pit or the side gutters = down
      if (p.y > LANE_L + 2 || p.x < -1 || p.x > LANE_W + 1) {
        p.fallen = true;
        p.alive = false;
      }
      if (Math.hypot(p.vx, p.vy) > 2) moving = true;
    }
    if (ballOn && !gutter) {
      for (const p of pins) {
        if (!p.alive) continue;
        if (p.fallen && Math.hypot(p.vx, p.vy) < 2) continue;
        if (collide(ball, p, KNOCK_BALL, 0.55)) p.fallen = true;
      }
    }
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i]!;
      if (!a.alive) continue;
      for (let j = i + 1; j < pins.length; j++) {
        const b = pins[j]!;
        if (!b.alive) continue;
        // a tankard at rest that has fallen is out of the game; two at rest do not touch
        const sa = Math.hypot(a.vx, a.vy);
        const sb = Math.hypot(b.vx, b.vy);
        if ((a.fallen && sa < 2) || (b.fallen && sb < 2) || (sa < 2 && sb < 2)) continue;
        // the knock needs a real hit; both tankards of a hard hit fall (the chain)
        if (collide(a, b, knockPin, 0.2)) {
          a.fallen = true;
          b.fallen = true;
        }
      }
    }
    if (step % REC_EVERY === 0) snap();
    if (!moving) break;
  }
  snap();
  const knocked: number[] = [];
  for (let i = 0; i < pins.length; i++) if (standing[i] === true && pins[i]!.fallen) knocked.push(i);
  return { frames, knocked, gutter };
}

/** Circle collision with a mass-weighted bounce. Returns true when the hit was hard enough to knock (impact speed >= knockAt). */
function collide(a: Body, b: Body, knockAt: number, e: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (d >= min) return false;
  const nx = d > 1e-6 ? dx / d : 0;
  const ny = d > 1e-6 ? dy / d : 1;
  const over = min - d;
  const wa = b.m / (a.m + b.m);
  a.x -= nx * over * wa;
  a.y -= ny * over * wa;
  b.x += nx * over * (1 - wa);
  b.y += ny * over * (1 - wa);
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; // < 0 = closing
  if (rv >= 0) return false;
  const j = (-(1 + e) * rv) / (1 / a.m + 1 / b.m);
  a.vx -= (j * nx) / a.m;
  a.vy -= (j * ny) / a.m;
  b.vx += (j * nx) / b.m;
  b.vy += (j * ny) / b.m;
  return -rv >= knockAt;
}

// ---- scoring: 3 frames of 2 rolls, strike = all 6 on the first roll (bonus: the next 2 rolls), spare = all 6 in 2 (bonus: the next roll);
// the last frame gives a fill roll after a strike (2) or a spare (1); the tankards are set up again after a clean sweep.

export interface BowlState {
  /** Tankards knocked per roll, in order. */
  rolls: readonly number[];
}

export const newBowl = (): BowlState => ({ rolls: [] });

export interface Pos {
  frame: number; // 0-based
  roll: number; // 0-based within the frame
  /** Tankards standing before the next roll. */
  up: number;
  done: boolean;
}

/** Where the game is after the rolls so far. */
export function position(rolls: readonly number[]): Pos {
  let i = 0;
  for (let f = 0; f < FRAMES; f++) {
    const a = rolls[i];
    if (a === undefined) return { frame: f, roll: 0, up: PIN_COUNT, done: false };
    const last = f === FRAMES - 1;
    if (!last && a === PIN_COUNT) {
      i += 1;
      continue;
    }
    const b = rolls[i + 1];
    if (b === undefined) return { frame: f, roll: 1, up: a === PIN_COUNT ? PIN_COUNT : PIN_COUNT - a, done: false };
    if (!last) {
      i += 2;
      continue;
    }
    const clean = a === PIN_COUNT || a + b === PIN_COUNT;
    if (!clean) return { frame: f, roll: 2, up: 0, done: true };
    const c = rolls[i + 2];
    if (c === undefined) return { frame: f, roll: 2, up: a === PIN_COUNT && b < PIN_COUNT ? PIN_COUNT - b : PIN_COUNT, done: false };
    return { frame: f, roll: 3, up: 0, done: true };
  }
  return { frame: FRAMES - 1, roll: 3, up: 0, done: true };
}

export const isDone = (rolls: readonly number[]): boolean => position(rolls).done;

/** Adds one roll (clamped to what stood). A finished game ignores it. */
export function addRoll(s: BowlState, knocked: number): BowlState {
  const p = position(s.rolls);
  if (p.done) return s;
  return { rolls: [...s.rolls, clamp(Math.floor(knocked), 0, p.up)] };
}

export interface FrameView {
  /** The roll marks: 'X' strike, '/' spare, '-' none, a digit, '' not rolled. 2 marks (3 in the last frame). */
  marks: string[];
  /** Running total through this frame, or null while it or its bonus is still open. */
  total: number | null;
}

const mk = (v: number): string => (v === 0 ? '-' : String(v));

export function frameViews(rolls: readonly number[]): FrameView[] {
  const out: FrameView[] = [];
  let i = 0;
  let run = 0;
  for (let f = 0; f < FRAMES; f++) {
    const last = f === FRAMES - 1;
    const a = rolls[i];
    const b = rolls[i + 1];
    const c = rolls[i + 2];
    if (last) {
      const marks = ['', '', ''];
      if (a !== undefined) marks[0] = a === PIN_COUNT ? 'X' : mk(a);
      if (b !== undefined) marks[1] = b === PIN_COUNT ? 'X' : a !== PIN_COUNT && a! + b === PIN_COUNT ? '/' : mk(b);
      if (c !== undefined) marks[2] = c === PIN_COUNT ? 'X' : b !== PIN_COUNT && a === PIN_COUNT ? (b! + c === PIN_COUNT ? '/' : mk(c)) : mk(c);
      if (isDone(rolls)) {
        run += (a ?? 0) + (b ?? 0) + (c ?? 0);
        out.push({ marks, total: run });
      } else out.push({ marks, total: null });
      break;
    }
    const marks = ['', ''];
    if (a === undefined) {
      out.push({ marks, total: null });
      continue;
    }
    if (a === PIN_COUNT) {
      marks[1] = 'X';
      const n1 = rolls[i + 1];
      const n2 = rolls[i + 2];
      if (n1 !== undefined && n2 !== undefined) {
        run += PIN_COUNT + n1 + n2;
        out.push({ marks, total: run });
      } else out.push({ marks, total: null });
      i += 1;
      continue;
    }
    marks[0] = mk(a);
    if (b === undefined) {
      out.push({ marks, total: null });
      i += 2;
      continue;
    }
    marks[1] = a + b === PIN_COUNT ? '/' : mk(b);
    if (a + b === PIN_COUNT) {
      const n = rolls[i + 2];
      if (n === undefined) out.push({ marks, total: null });
      else {
        run += PIN_COUNT + n;
        out.push({ marks, total: run });
      }
    } else {
      run += a + b;
      out.push({ marks, total: run });
    }
    i += 2;
  }
  while (out.length < FRAMES) out.push({ marks: out.length === FRAMES - 1 ? ['', '', ''] : ['', ''], total: null });
  return out;
}

/** The score so far; open bonuses count what has rolled already, so the board never looks stuck. */
export function totalOf(rolls: readonly number[]): number {
  let i = 0;
  let sum = 0;
  for (let f = 0; f < FRAMES; f++) {
    const a = rolls[i];
    if (a === undefined) break;
    if (f === FRAMES - 1) {
      sum += rolls.slice(i, i + 3).reduce((x, y) => x + y, 0);
      break;
    }
    if (a === PIN_COUNT) {
      sum += a + (rolls[i + 1] ?? 0) + (rolls[i + 2] ?? 0);
      i += 1;
    } else {
      const b = rolls[i + 1];
      sum += a + (b ?? 0) + (b !== undefined && a + b === PIN_COUNT ? (rolls[i + 2] ?? 0) : 0);
      i += 2;
    }
  }
  return sum;
}

/** The best possible total (every roll a strike). */
export const MAX_TOTAL = totalOf(Array.from({ length: FRAMES + 2 }, () => PIN_COUNT));

export function bestLine(best: number): string {
  return best > 0 ? `Best game: ${best} point${best === 1 ? '' : 's'}` : 'No game yet. Roll one!';
}

export type RollKind = 'strike' | 'spare' | 'plain' | 'miss';

/** What a roll was, for the cheer: the tankards standing before it, the ones it knocked and whether it was the first roll at this set-up. */
export function rollKind(upBefore: number, knocked: number, firstAtSetup: boolean): RollKind {
  if (knocked === 0) return 'miss';
  if (knocked === upBefore) return firstAtSetup ? 'strike' : 'spare';
  return 'plain';
}

export function endLine(total: number, best: number, isNewBest: boolean): string {
  if (isNewBest) return `New best: ${total} points!`;
  return `${total} point${total === 1 ? '' : 's'}. Your best is ${best}.`;
}

export function recordBest(best: number, total: number): { best: number; isNewBest: boolean } {
  return total > best ? { best: total, isNewBest: true } : { best, isNewBest: false };
}
