// D20 MIDWINTER NOW (ROADMAP D20, IDEAS-14DEC R6): snow play on the castle square while a season brings snow (Midwinter, January). LOOK ONLY: a snowball does
// nothing but fun (no damage, no reward, no money, nothing saved) and the snowman is gone when you leave the square. Pure: time is passed
// in, no rng. Numbers: config/snow.ts. The client (client/src/three/square/snow3d.ts) draws what these say.
import {
  SNOW_BURST,
  SNOW_BURST_WINDOW_MS,
  SNOW_CHARGE_MS,
  SNOW_FLIGHT_MAX_MS,
  SNOW_FLIGHT_MIN_MS,
  SNOW_FOLK_HEIGHT_PX,
  SNOW_GAP_MS,
  SNOW_HAND_PX,
  SNOW_HIT_PX,
  SNOW_MAX_PX,
  SNOW_MIN_PX,
  SNOW_PEAK_MAX_PX,
  SNOW_PEAK_MIN_PX,
  SNOW_PILE_SEARCH_CELLS,
  SNOWMAN_STAGES,
} from './config/snow.ts';
import { getClothing } from './clothing.ts';
import type { NavGrid } from './nav.ts';
import { seasonLookAt } from './seasons.ts';
import type { Point } from './types.ts';

/** True while snow play is on: the season of `atMs` brings snow (the season helper; `force` = the ?season= override, never past the kill switch). */
export function snowPlayOn(atMs: number, force: string | null = null): boolean {
  return (seasonLookAt(atMs, force)?.snow ?? 0) > 0;
}

/** How charged a throw is (0..1) after holding for `heldMs`. */
export function snowCharge(heldMs: number): number {
  if (!(heldMs > 0)) return 0;
  return Math.min(1, heldMs / SNOW_CHARGE_MS);
}

/** One throw: from the hand's ground spot toward `to` (px), with its arc height and flight time. */
export interface SnowArc {
  from: Point;
  to: Point;
  /** px above the straight line at the middle of the flight. */
  peakPx: number;
  ms: number;
}

/** A throw from `from` along `dir` (any length; zero = down the screen) with `charge` 0..1. */
export function snowArc(from: Point, dir: Point, charge: number): SnowArc {
  const c = Math.max(0, Math.min(1, Number.isFinite(charge) ? charge : 0));
  const len = Math.hypot(dir.x, dir.y);
  const [ux, uy] = len > 1e-9 ? [dir.x / len, dir.y / len] : [0, 1];
  const dist = SNOW_MIN_PX + (SNOW_MAX_PX - SNOW_MIN_PX) * c;
  return {
    from: { x: from.x, y: from.y },
    to: { x: from.x + ux * dist, y: from.y + uy * dist },
    peakPx: SNOW_PEAK_MIN_PX + (SNOW_PEAK_MAX_PX - SNOW_PEAK_MIN_PX) * c,
    ms: Math.round(SNOW_FLIGHT_MIN_MS + (SNOW_FLIGHT_MAX_MS - SNOW_FLIGHT_MIN_MS) * c),
  };
}

/** Where the ball is at flight progress k (0..1): ground spot (px) and height above the ground (px). Lands at height 0 when k = 1. */
export function snowArcAt(arc: SnowArc, k: number): { x: number; y: number; h: number } {
  const t = Math.max(0, Math.min(1, k));
  return {
    x: arc.from.x + (arc.to.x - arc.from.x) * t,
    y: arc.from.y + (arc.to.y - arc.from.y) * t,
    h: SNOW_HAND_PX * (1 - t) + 4 * arc.peakPx * t * (1 - t),
  };
}

/** Where a throw ends: on a townsperson (index into `folk`), against something solid (a stall, a wall, a house), or on the ground. */
export type SnowHit =
  | { kind: 'folk'; index: number; at: { x: number; y: number; h: number }; k: number }
  | { kind: 'solid'; at: { x: number; y: number; h: number }; k: number }
  | { kind: 'ground'; at: { x: number; y: number; h: number }; k: 1 };

/**
 * Follows the arc in `steps` samples: the first townsperson within SNOW_HIT_PX while the ball is below their head, or the first solid spot
 * (the splat stays on the last open sample), else the landing. Only a look: a hit changes nothing for anyone.
 */
export function snowFlight(arc: SnowArc, solid: (p: Point) => boolean, folk: readonly Point[], steps = 24): SnowHit {
  let last = snowArcAt(arc, 0);
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const p = snowArcAt(arc, k);
    if (p.h <= SNOW_FOLK_HEIGHT_PX) {
      for (let f = 0; f < folk.length; f++) {
        const q = folk[f]!;
        if (Math.hypot(q.x - p.x, q.y - p.y) <= SNOW_HIT_PX) return { kind: 'folk', index: f, at: p, k };
      }
    }
    if (solid(p)) return { kind: 'solid', at: last, k: (i - 1) / steps };
    last = p;
  }
  return { kind: 'ground', at: snowArcAt(arc, 1), k: 1 };
}

/** A solid test from a nav grid: off the grid or a blocked cell is solid. */
export function gridSolid(grid: NavGrid): (p: Point) => boolean {
  return (p) => {
    const c = Math.floor(p.x / grid.cell);
    const r = Math.floor(p.y / grid.cell);
    if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return true;
    return grid.blocked[r * grid.cols + c] === true;
  };
}

/** RATE LIMIT: may a throw go now, given the times (ms) of the throws before? */
export function snowCanThrow(times: readonly number[], now: number): boolean {
  const last = times.length > 0 ? times[times.length - 1]! : -Infinity;
  if (now - last < SNOW_GAP_MS) return false;
  return times.filter((t) => now - t < SNOW_BURST_WINDOW_MS).length < SNOW_BURST;
}

/** The throw times after a throw at `now` (only the ones the burst window still needs). */
export function snowThrown(times: readonly number[], now: number): number[] {
  return [...times.filter((t) => now - t < SNOW_BURST_WINDOW_MS), now];
}

/** THE SNOWMAN: 0 = the pile, 1 = big ball, 2 = + body, 3 = + head. A tap adds the next part; a finished snowman stays finished. */
export type SnowmanStage = 0 | 1 | 2 | 3;
export function snowmanTap(stage: SnowmanStage): SnowmanStage {
  return Math.min(SNOWMAN_STAGES, stage + 1) as SnowmanStage;
}

/** The hat a finished snowman may wear: the one the player wears, else the first hat they own (a look only: nothing leaves the bag). */
export function snowmanHat(owned: readonly string[], worn: string | null | undefined): string | null {
  if (worn && getClothing(worn)?.slot === 'hat') return worn;
  return owned.find((id) => getClothing(id)?.slot === 'hat') ?? null;
}

/** The hats a finished snowman can try on, one per colour (only the colour shows on him): the worn one first, then as owned. */
export function snowmanHats(owned: readonly string[], worn?: string | null): string[] {
  const first = snowmanHat(owned, worn);
  if (!first) return [];
  const colours = new Set<string>();
  return [first, ...owned].filter((id) => {
    const t = getClothing(id);
    const colour = t?.icon.colors?.[0] ?? '';
    if (t?.slot !== 'hat' || colours.has(colour)) return false;
    colours.add(colour);
    return true;
  });
}

/** The hat after `now` in the round (null = none on yet: the first); null when there is no hat at all. */
export function nextSnowmanHat(hats: readonly string[], now: string | null): string | null {
  return hats.length === 0 ? null : hats[(now === null ? 0 : hats.indexOf(now) + 1) % hats.length]!;
}

/**
 * Where the snow pile lies: the free cell nearest `near` (px) whose east neighbour (the snowman) and south neighbour (where you stand to
 * build) are free too, at most SNOW_PILE_SEARCH_CELLS away, nearest first, then top-left first. Null = no room (no pile this visit).
 */
export function snowPileSpot(grid: NavGrid, near: Point): { pile: Point; man: Point; stand: Point } | null {
  const free = (c: number, r: number): boolean => c >= 0 && r >= 0 && c < grid.cols && r < grid.rows && grid.blocked[r * grid.cols + c] !== true;
  const c0 = Math.floor(near.x / grid.cell);
  const r0 = Math.floor(near.y / grid.cell);
  const mid = (c: number, r: number): Point => ({ x: c * grid.cell + grid.cell / 2, y: r * grid.cell + grid.cell / 2 });
  for (let d = 0; d <= SNOW_PILE_SEARCH_CELLS; d++) {
    for (let r = r0 - d; r <= r0 + d; r++)
      for (let c = c0 - d; c <= c0 + d; c++) {
        if (Math.max(Math.abs(c - c0), Math.abs(r - r0)) !== d) continue;
        if (free(c, r) && free(c + 1, r) && free(c, r + 1)) return { pile: mid(c, r), man: mid(c + 1, r), stand: mid(c, r + 1) };
      }
  }
  return null;
}
