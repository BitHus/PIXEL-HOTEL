// MUG TOWER (PLAN-FUN-MINIGAMES 2.2): the pure stacking maths. Score only: no money, no items, no rng, no shared/ rule.
// Units: the field is FIELD wide (x right), mugs are stacked from level 0 (the base mug on the bar top); `x` is a mug's centre.
// Time is passed in (ms since the mug started to slide); the view draws what this says.

export const FIELD = 100;
/** The first (base) mug's width and the widest any mug can be. */
export const BASE_W = 30;
/** A landing closer than this to the mug below is PERFECT: the mug snaps on and keeps its width. */
export const PERFECT_TOL = 1.6;
/** Less overlap than this = a miss and the game ends. */
export const MIN_OVERLAP = 2.5;
/** Three perfect drops in a row give the mug back a little width. */
export const REGROW_AFTER = 3;
export const REGROW_BY = 2;
export const SWAY_FROM_LEVEL = 4;
export const SWAY_PER_LEVEL = 0.45;
export const SWAY_MAX = 5;
const SWAY_PERIOD_MS = 650;

export interface TowerMug {
  /** Centre x, WITHOUT sway. */
  x: number;
  w: number;
}

export type DropKind = 'perfect' | 'good' | 'miss';

export interface TowerState {
  /** Level 0 is the base mug on the bar; `mugs.length - 1` is the score. */
  mugs: readonly TowerMug[];
  streak: number;
  over: boolean;
}

export interface DropResult {
  state: TowerState;
  kind: DropKind;
  /** The overhang that falls off: side and width (0 when perfect or a miss). */
  cut: { side: -1 | 1; w: number } | null;
}

export function newTower(): TowerState {
  return { mugs: [{ x: FIELD / 2, w: BASE_W }], streak: 0, over: false };
}

/** The tower's height = mugs stacked on the base (the score). */
export function heightOf(s: TowerState): number {
  return s.mugs.length - 1;
}

/** Sideways sway of one level at `tMs` (the tower leans more the higher it is). `calm` (reduced motion) = none. */
export function swayAt(level: number, tMs: number, calm = false): number {
  if (calm || level < SWAY_FROM_LEVEL) return 0;
  const amp = Math.min(SWAY_MAX, (level - SWAY_FROM_LEVEL + 1) * SWAY_PER_LEVEL);
  return amp * Math.sin(tMs / SWAY_PERIOD_MS + level * 0.35);
}

/** How fast the sliding mug moves (units per second) for the next level. */
export function slideSpeed(level: number): number {
  return Math.min(125, 55 + level * 4);
}

/** The sliding mug's centre `ms` after it started: a triangle wave across the field. */
export function sliderX(ms: number, w: number, speed: number): number {
  const run = FIELD - w;
  if (run <= 0) return FIELD / 2;
  const p = ((ms * speed) / 1000) % (2 * run);
  return w / 2 + (p < run ? p : 2 * run - p);
}

/** Drops the sliding mug (centre `cx`, width = the top mug's width) at time `tMs` of the sway clock. */
export function dropMug(s: TowerState, cx: number, tMs: number, calm = false): DropResult {
  if (s.over) return { state: s, kind: 'miss', cut: null };
  const level = s.mugs.length - 1;
  const top = s.mugs[level]!;
  const topX = top.x + swayAt(level, tMs, calm);
  const w = top.w;
  const lo = Math.max(cx - w / 2, topX - top.w / 2);
  const hi = Math.min(cx + w / 2, topX + top.w / 2);
  const overlap = hi - lo;
  if (overlap < MIN_OVERLAP) return { state: { ...s, streak: 0, over: true }, kind: 'miss', cut: null };
  const newSway = swayAt(level + 1, tMs, calm);
  if (Math.abs(cx - topX) <= PERFECT_TOL) {
    const streak = s.streak + 1;
    const nw = streak >= REGROW_AFTER ? Math.min(BASE_W, w + REGROW_BY) : w;
    return { state: { mugs: [...s.mugs, { x: topX - newSway, w: nw }], streak, over: false }, kind: 'perfect', cut: null };
  }
  const centre = (lo + hi) / 2;
  const cut = { side: (cx > topX ? 1 : -1) as -1 | 1, w: w - overlap };
  return { state: { mugs: [...s.mugs, { x: centre - newSway, w: overlap }], streak: 0, over: false }, kind: 'good', cut };
}

/** The chalk line in the panel. */
export function bestLine(best: number): string {
  return best > 0 ? `Best tower: ${best} mug${best === 1 ? '' : 's'}` : 'No tower yet. Build one!';
}

/** The words under the tower when a game ends. */
export function endLine(height: number, best: number, isNewBest: boolean): string {
  if (isNewBest) return `New best: ${height} mug${height === 1 ? '' : 's'}!`;
  if (height === 0) return 'The first mug missed. Try again!';
  return `${height} mug${height === 1 ? '' : 's'} high. Your best is ${best}.`;
}

/** Records a score: the new best and whether it beat the old one (a first score of 0 is no best). */
export function recordBest(best: number, height: number): { best: number; isNewBest: boolean } {
  return height > best ? { best: height, isNewBest: true } : { best, isNewBest: false };
}
