// D25 LITTLE SECRETS on the castle square (ROADMAP D25, IDEAS F5-8): the pure parts. Never advertised, no toast, no reward, nothing saved
// in the game (the morning greeting remembers its day on THIS DEVICE only). Time is passed in; nothing random here.
//  - THE LANTERN: a tap on a plaza / street lamp post sets its lantern head rocking (a damped wobble) for a moment.
//  - THE CRUMB: a tap on a pigeon from a few steps away tosses it a crumb (no item, nothing spent); the pigeons near it waddle up and peck.
//  - GOOD MORNING: on your first square visit of the local day the first seller you pass waves and wishes you a good morning / day.

/** THE LANTERN: a tap within this many units of a lamp post's line (foot to knob) hits it; the knob top is LAMP_TOP_Y up. */
export const LAMP_TAP_RADIUS = 0.42;
export const LAMP_TOP_Y = 2.7;
/** The lantern head's pivot (where it hangs from the arm) and how far you may stand to set it rocking (cells; farther = walk up first). */
export const LAMP_PIVOT_Y = 2.5;
export const LAMP_REACH_CELLS = 5;
/** The wobble: peak angle (radians), its swing rate (radians per second) and how long it lasts (seconds). */
export const LAMP_SWING_RAD = 0.12;
export const LAMP_SWING_RATE = 9;
export const LAMP_SWING_S = 2.2;

/** The lantern's tilt `age` seconds after the tap (0 when done or under reduced motion). Starts at 0, eases out to nothing. */
export function lampSwing(age: number, reduced: boolean): number {
  if (reduced || age < 0 || age >= LAMP_SWING_S) return 0;
  const fade = (1 - age / LAMP_SWING_S) ** 2;
  return LAMP_SWING_RAD * fade * Math.sin(age * LAMP_SWING_RATE);
}

/** THE CRUMB: a tap within this many cells of a grounded pigeon means the pigeon. */
export const CRUMB_TAP_CELLS = 0.8;
/** You toss from at least this far (cells; nearer they would hop away from you anyway) and at most this far (farther = the tap walks). */
export const CRUMB_MIN_CELLS = 3;
export const CRUMB_MAX_CELLS = 9;
/** The crumb lands this far in front of the pigeon, toward you (cells, never nearer to you than CRUMB_MIN_CELLS). */
export const CRUMB_LEAD_CELLS = 1.2;
/** Pigeons within this many cells of the crumb waddle to it, at this speed (cells per second), and stop this far from it. */
export const CRUMB_PULL_CELLS = 4.5;
export const CRUMB_WADDLE = 1.1;
export const CRUMB_PECK_CELLS = 0.26;
/** The crumb's flight (seconds) and how long it lies there being pecked (seconds, from the toss). */
export const CRUMB_FLY_S = 0.55;
export const CRUMB_LIFE_S = 6;

export interface Cell2 {
  x: number;
  z: number;
}

/** Where the crumb lands for a pigeon at `pigeon` when you stand at `me` (cells), or null (too near or too far: the tap does what it did). */
export function crumbSpot(me: Cell2, pigeon: Cell2): Cell2 | null {
  const dx = me.x - pigeon.x;
  const dz = me.z - pigeon.z;
  const d = Math.hypot(dx, dz);
  if (d < CRUMB_MIN_CELLS || d > CRUMB_MAX_CELLS) return null;
  const lead = Math.max(0, Math.min(CRUMB_LEAD_CELLS, d - CRUMB_MIN_CELLS));
  return { x: pigeon.x + (dx / d) * lead, z: pigeon.z + (dz / d) * lead };
}

/** One waddle step toward the crumb: the new spot and whether it is there (pecking). Never overshoots, never closer than `stop`. */
export function waddleStep(at: Cell2, crumb: Cell2, dt: number, stop: number = CRUMB_PECK_CELLS): { at: Cell2; there: boolean } {
  const dx = crumb.x - at.x;
  const dz = crumb.z - at.z;
  const d = Math.hypot(dx, dz);
  if (d <= stop) return { at, there: true };
  const step = Math.min(d - stop, CRUMB_WADDLE * Math.max(0, dt));
  const next = { x: at.x + (dx / d) * step, z: at.z + (dz / d) * step };
  return { at: next, there: d - step <= stop + 1e-9 };
}

/** The crumb's toss at progress k (0..1): how far along and how high (units) it is. */
export function crumbArc(k: number): { along: number; up: number } {
  const t = Math.max(0, Math.min(1, k));
  return { along: t, up: Math.sin(t * Math.PI) * 0.9 };
}

/** GOOD MORNING: the local day number for `nowMs` at `eastMin` minutes east of UTC (-Date#getTimezoneOffset()). */
export function localDayKey(nowMs: number, eastMin: number): number {
  return Math.floor((nowMs + eastMin * 60_000) / 86_400_000);
}

/** True when `today` is a new day for this device (`last` = the stored day, null / junk = never). */
export function firstVisitToday(last: string | null, today: number): boolean {
  const n = last === null ? Number.NaN : Number(last);
  return !Number.isFinite(n) || n !== today;
}

/** The seller's greeting by the local hour (0..23); `n` picks one of the lines. */
export function morningLine(hour: number, n: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const lines = h >= 4 && h < 12
    ? ['Good morning! First on the square today?', 'Morning, keeper! The kettle is on.']
    : h >= 12 && h < 18
      ? ['Good day to you, keeper!', 'There you are! Good day.']
      : ['Evening, keeper! Out late today.', 'Good evening! Lamps are lit for you.'];
  return lines[((n % lines.length) + lines.length) % lines.length]!;
}

/** The greeting waits until you pass within this many world px of a seller (5 cells), so you see it. */
export const MORNING_GREET_PX = 160;

/** The seller nearest `from` within `maxPx` (world px), or null. */
export function nearestSeller<T extends { at: { x: number; y: number } }>(sellers: readonly T[], from: { x: number; y: number }, maxPx = Infinity): T | null {
  let best: T | null = null;
  let bd = maxPx;
  for (const s of sellers) {
    const d = Math.hypot(s.at.x - from.x, s.at.y - from.y);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}
