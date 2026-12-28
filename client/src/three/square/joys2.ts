// D27 SMALL JOYS 2 + D25 LITTLE SECRETS on the castle square (docs/IDEAS-14DEC.md F2, F8; ROADMAP D25 'the gate guards salute at a
// high rank'): the pure parts. The town clock strikes the real local hour; the plaza lamps light one by one at dusk; the pigeons burst up
// when you walk through them; the gate guards hail a famous keeper. Time is passed in, nothing random, nothing saved, nothing pays.

/** How many strikes the clock gives at a local hour (0..23): 1..12, midnight and noon = 12. */
export function clockStrikes(hour: number): number {
  const h = ((Math.floor(hour) % 12) + 12) % 12;
  return h === 0 ? 12 : h;
}

const HOUR_MS = 3_600_000;

/** The local hour (0..23) that began in (prevMs, nowMs], or null. `eastMin` = minutes east of UTC (-Date#getTimezoneOffset()). A jump of
 *  more than one hour (a tab asleep, a clock change) strikes nothing: the clock never rattles off a backlog. */
export function hourStruck(prevMs: number, nowMs: number, eastMin: number): number | null {
  const off = eastMin * 60_000;
  const a = Math.floor((prevMs + off) / HOUR_MS);
  const b = Math.floor((nowMs + off) / HOUR_MS);
  if (b - a !== 1) return null;
  return ((b % 24) + 24) % 24;
}

const WORDS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'] as const;

/** The line the clock's strike shows ("The town clock strikes six."). */
export function clockLine(hour: number): string {
  return `The town clock strikes ${WORDS[clockStrikes(hour)]}.`;
}

/** LAMPS ONE BY ONE (F8): the plaza lamps light in turn once the town is this dark (0 day .. 1 night), and go out together below OFF. */
export const LAMPS_ON_DARK = 0.45;
export const LAMPS_OFF_DARK = 0.3;
/** Seconds between two lamps lighting, and the fade of one lamp. */
export const LAMP_GAP_S = 0.8;
export const LAMP_FADE_S = 0.5;

/** The lamps' round: lit or not, and seconds since the round began (Infinity = all lit at once: the square opened after dark). */
export interface LampRound {
  lit: boolean;
  since: number;
}

/** One frame of the round. `first` = the square just opened: a dark town starts with every lamp lit, no round. */
export function stepLampRound(r: LampRound, dark: number, dt: number, first: boolean): LampRound {
  if (!r.lit && dark >= LAMPS_ON_DARK) return { lit: true, since: first ? Number.POSITIVE_INFINITY : 0 };
  if (r.lit && dark < LAMPS_OFF_DARK) return { lit: false, since: 0 };
  return r.lit ? { lit: true, since: r.since + Math.max(0, dt) } : r;
}

/** How lit lamp number `order` (0 = first in the round) is now: 0..1. Reduced motion: all at once. `from` = the second of the round it
 *  lights at (Infinity = it waits for the lamplighter). */
export function lampLevel(r: LampRound, order: number, reduced: boolean, from = order * LAMP_GAP_S): number {
  if (!r.lit) return 0;
  if (reduced) return 1;
  return Math.max(0, Math.min(1, (r.since - from) / LAMP_FADE_S));
}

/** THE LAMPLIGHTER trims a lamp that burns already: its glow sinks and comes up again in this many seconds. */
export const LAMP_TRIM_S = 1.4;
export const LAMP_TRIM_LOW = 0.2;
/** The glow's share, `age` seconds after the lamplighter took it in hand. */
export const lampTrim = (age: number): number => (age >= 0 && age < LAMP_TRIM_S ? 1 - (1 - LAMP_TRIM_LOW) * Math.sin((age / LAMP_TRIM_S) * Math.PI) : 1);

/** THE BENCH CAT notices you this near (cells) and forgets you a bit further off; how far its head turns; its one flick of the tail. */
export const CAT_NEAR = 2.8;
export const CAT_FAR = 3.6;
export const CAT_TURN = 1;
export const CAT_FLICK_S = 0.7;
export interface CatNotice {
  near: boolean;
  /** 0 = its own slow look round .. 1 = it looks at you. */
  mix: number;
  /** Where its head is turned to (radians from straight ahead). */
  turn: number;
  /** Seconds since it saw you come. */
  age: number;
}
export const catAsleep = (): CatNotice => ({ near: false, mix: 0, turn: 0, age: Infinity });
/** One frame: you are `dist` cells away, at `angle` from the way it faces. */
export function stepCat(c: CatNotice, dist: number, angle: number, dt: number): CatNotice {
  const near = dist < (c.near ? CAT_FAR : CAT_NEAR);
  const k = Math.min(1, dt * 6);
  const to = Math.max(-CAT_TURN, Math.min(CAT_TURN, Math.atan2(Math.sin(angle), Math.cos(angle))));
  return { near, mix: c.mix + ((near ? 1 : 0) - c.mix) * k, turn: near ? c.turn + (to - c.turn) * k : c.turn, age: near && !c.near ? 0 : c.age + dt };
}
/** The tail's extra swing: once out and back, then nothing. */
export const catFlick = (age: number): number => (age < CAT_FLICK_S ? Math.sin((age / CAT_FLICK_S) * Math.PI * 2) * 0.8 : 0);

/** The round's order: the lamps by their angle round `centre`, starting north and going clockwise (seen from above, z = south). */
export function lampOrder(points: readonly { x: number; z: number }[], centre: { x: number; z: number }): number[] {
  const ang = (p: { x: number; z: number }): number => {
    const a = Math.atan2(p.x - centre.x, -(p.z - centre.z));
    return a < 0 ? a + Math.PI * 2 : a;
  };
  const byAngle = points.map((p, i) => ({ i, a: ang(p) })).sort((u, v) => u.a - v.a || u.i - v.i);
  const order = new Array<number>(points.length);
  byAngle.forEach((o, k) => (order[o.i] = k));
  return order;
}

/** PIGEONS (F2): walking through the flock at this speed or faster (px/s; the avatar walks 128) bursts every pigeon within FLOCK_RADIUS up
 *  into the air; a slow step closer only makes the nearest one hop away (as before). */
export const FLOCK_RUN_PX_S = 80;
export const FLOCK_SCARE_CELLS = 2.6;
export const FLOCK_RADIUS = 5;
/** A burst flight: seconds, peak height (units) and how far it swings sideways (cells). */
export const FLOCK_FLIGHT_S = 2.1;
export const FLOCK_UP = 2.4;
export const FLOCK_SWING = 1.4;

/** True when the player startles the flock: moving fast enough and close to a pigeon. */
export function flockStartles(speedPxS: number, nearestCells: number): boolean {
  return speedPxS >= FLOCK_RUN_PX_S && nearestCells < FLOCK_SCARE_CELLS;
}

/** A burst flight at progress k (0..1): height and the sideways swing (cells). Up fast, a long glide down. */
export function flockArc(k: number, side: 1 | -1): { up: number; swing: number } {
  const t = Math.max(0, Math.min(1, k));
  const up = Math.sin(Math.sqrt(t) * Math.PI) * FLOCK_UP;
  return { up, swing: Math.sin(t * Math.PI) * FLOCK_SWING * side };
}

/** GATE GUARDS (D25): from this renown rank the guard who salutes you also hails you by your tavern. */
export const GUARD_HAIL_RANK = 4;

/** The guard's hail at renown rank `rank` (null below GUARD_HAIL_RANK), `n` picks one of the lines. */
export function guardHail(rank: number, tavern: string, n: number): string | null {
  if (rank < GUARD_HAIL_RANK) return null;
  const name = tavern.trim() || 'the tavern';
  const lines = rank >= 6
    ? [`Make way! The keeper of ${name}!`, `An honour, keeper. All the town knows ${name}.`]
    : [`Hail, keeper of ${name}!`, `Good day to you, keeper. ${name} is the talk of the guard room.`];
  return lines[((n % lines.length) + lines.length) % lines.length]!;
}
