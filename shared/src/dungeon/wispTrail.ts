// A voluntary, floor-local race. No inventory, progression, random stream or saved run changes.
import { DUNGEON_BLOCK as U } from '../config.ts';
import { blockAt, blockCenter } from './grid.ts';
import type { DungeonRun } from './run.ts';
import type { Point } from '../types.ts';

export const WISP_TIME_MS = 25_000;
export type WispCourse = { path: Point[]; stops: number[] };
export type WispRace = { taken: number; start: number; finish?: number };
export const freshWisps = (): WispRace => ({ taken: 0, start: 0 });

/** Walkable shortest route, starting near the player. Never put a light on a chest, prop or trap. */
export function wispCourse(run: Pick<DungeonRun, 'map' | 'chests' | 'smash' | 'traps' | 'daily' | 'place' | 'floor' | 'maxFloors'>): WispCourse | null {
  if (run.place !== 'crypt' || run.daily || run.floor === run.maxFloors) return null;
  const { map, chests, smash, traps } = run;
  const { cols, blocks } = map;
  const key = ({ c, r }: { c: number; r: number }) => r * cols + c;
  const start = key(blockAt(map.spawn));
  const blocked = new Set([key(map.exit), ...(map.decor ?? []).filter(d => d.solid).map(key),
    ...(traps?.items ?? []).filter(t => t.kind === 'spikes').map(key)]);
  const occupied = new Set([...(map.decor ?? []).map(key), ...(traps?.items ?? []).map(key),
    ...[...chests, ...(smash?.items ?? [])].map(p => key(blockAt(p)))]);
  const queue = [start];
  const prev = new Int32Array(blocks.length).fill(-1);
  const dist = new Int32Array(blocks.length);
  prev[start] = start;
  const goals: number[] = [];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    if (dist[at]! >= 12 && !occupied.has(at)) goals.push(at);
    if (dist[at]! >= 17) continue;
    for (const n of [at - cols, at + cols, at - 1, at + 1]) {
      if (blocks[n] !== 'floor' || prev[n] !== -1 || blocked.has(n) || Math.abs(n % cols - at % cols) > 1) continue;
      prev[n] = at;
      dist[n] = dist[at]! + 1;
      queue.push(n);
    }
  }
  for (let i = 0; i < goals.length; i++) {
    const route = [];
    for (let n = goals[(i + (map.seed >>> 0)) % goals.length]!; n !== start; n = prev[n]!) route.push(n);
    route.push(start);
    route.reverse();
    const first = route.findIndex((n, j) => j >= 2 && j <= 4 && !occupied.has(n));
    const middle = route.findIndex((n, j) => j >= first + 4 && j <= route.length - 5 && !occupied.has(n));
    if (first < 0 || middle < 0) continue;
    return { path: route.map(n => blockCenter(n % cols, Math.floor(n / cols))), stops: [first, middle, route.length - 1] };
  }
  return null;
}

export function chaseWisp(course: WispCourse, race: WispRace, player: Point, timeMs: number): WispRace {
  if (race.finish !== undefined) return race;
  if (race.taken && timeMs - race.start > WISP_TIME_MS) return freshWisps();
  const p = course.path[course.stops[race.taken]!]!;
  if (Math.hypot(player.x - p.x, player.y - p.y) > U * 0.62) return race;
  const taken = race.taken + 1;
  return { taken, start: race.taken ? race.start : timeMs, ...(taken === course.stops.length ? { finish: timeMs } : {}) };
}
