// D17. Build once when the floor opens. Only the marker positions are new. No collision,
// chest, secrets, enemy, wisp or RNG changes. Skip floors without enough safe space.
import { DUNGEON_BLOCK as U, LANDMARK_PICK_BLOCKS, SHRINE_PICK_BLOCKS } from '../config.ts';
import type { Point } from '../types.ts';
import type { DungeonRun } from './run.ts';
import { blockAt, blockCenter } from './grid.ts';
import { floorLandmark } from './landmarkWake.ts';
import { wispCourse } from './wispTrail.ts';
import { offerWing, stepWing, wingDoors, type Altar, type BellWing, type WingAction, type WingExit } from './bellWing.ts';

const symbols: Altar[] = ['brazier', 'statue', 'basin'];
type Gate = 'guarded' | 'short' | 'long';
type Escape = Record<Gate, Point>;
export interface WingMap {
  seed: number;
  floor: number;
  bell: Point;
  altars: Record<Altar, Point>;
  paths: Record<Altar, Escape>;
}

export function mapWing(run: DungeonRun): WingMap | null {
  return wingLayout(run)?.map ?? null;
}

export function wingLayout(run: DungeonRun) {
  if (!offerWing(run)) return null;
  const { map } = run;
  const decor = map.decor ?? [];
  const arch = decor.find(d => d.kind === 'vault_arch');
  if (!arch || !map.extras?.some(e => e.w === 1 && e.h === 1 && e.x === arch.c && e.y === arch.r)) return null;
  const { cols, blocks } = map;
  const key = ({ c, r }: { c: number; r: number }) => r * cols + c;
  const cell = (p: Point) => key(blockAt(p));
  const centre = (n: number) => blockCenter(n % cols, Math.floor(n / cols));
  const landmark = floorLandmark(map);
  const mark = landmark && blockCenter(landmark.c, landmark.r);
  const avoid = new Set([key(map.exit), ...decor.filter(d => d.solid).map(key),
    ...(run.traps?.items ?? []).map(key), ...(run.smash?.items ?? []).map(cell), ...(run.runes?.items ?? []).map(cell), ...run.chests.map(cell)]);
  const occupied = new Set(decor.map(key));
  const race = wispCourse(run);
  if (race) for (const i of race.stops) avoid.add(cell(race.path[i]!));
  // Cardinal paths, matching the crypt's one-block corridors. Never cut a corner through a wall.
  function distances(start: number) {
    const d = new Int32Array(blocks.length).fill(-1);
    if (avoid.has(start) || blocks[start] !== 'floor') return d;
    const queue = [start];
    d[start] = 0;
    for (let i = 0; i < queue.length; i++) {
      const n = queue[i]!;
      for (const m of [n - cols, n + cols, n - 1, n + 1]) {
        if (d[m] !== -1 || blocks[m] !== 'floor' || avoid.has(m) || Math.abs(n % cols - m % cols) > 1) continue;
        d[m] = d[n]! + 1;
        queue.push(m);
      }
    }
    return d;
  }
  const near = (a: Point, b: Point, radius: number) => Math.hypot(a.x - b.x, a.y - b.y) <= radius * U;
  const bell = blockCenter(arch.c, arch.r);
  if ((mark && near(bell, mark, LANDMARK_PICK_BLOCKS + 1)) || (run.shrine && near(bell, run.shrine, SHRINE_PICK_BLOCKS + 1))) return null;
  if (distances(cell(map.spawn))[key(arch)]! < 1) return null;
  const back = distances(key(arch));
  // One reverse search per chosen destination. Each subsequent step simply walks downhill.
  let previous = -1;
  let to = back;
  function route(from: Point, goal: Point): Point[] {
    const end = cell(goal);
    if (previous !== end) {
      previous = end;
      to = distances(end);
    }
    const result: Point[] = [];
    let n = cell(from);
    while (n !== end && result.length < 14) {
      let next = -1;
      let best = to[n]! < 0 ? Infinity : to[n]!;
      for (const m of [n - cols, n + cols, n - 1, n + 1]) {
        if (to[m]! >= 0 && to[m]! < best && Math.abs(n % cols - m % cols) <= 1) {
          next = m;
          best = to[m]!;
        }
      }
      if (next === -1) break;
      result.push(centre(next));
      n = next;
    }
    return result;
  }
  const rooms = new Map<number, number>();
  const gates: number[] = [];
  for (let n = 0; n < blocks.length; n++) {
    const steps = back[n]!;
    if (steps < 2 || steps > 14 || occupied.has(n)) continue;
    const p = centre(n);
    if ((mark && near(p, mark, LANDMARK_PICK_BLOCKS + 1)) || (run.shrine && near(p, run.shrine, SHRINE_PICK_BLOCKS + 1))) continue;
    if (steps <= 4) gates.push(n);
    if (steps < 5) continue;
    const { c, r } = blockAt(p);
    const room = map.rooms.findIndex(q => c >= q.x && c < q.x + q.w && r >= q.y && r < q.y + q.h);
    if (room <= 0) continue;
    const prev = rooms.get(room);
    if (prev === undefined || back[prev]! > steps) rooms.set(room, n);
  }
  if (rooms.size < 3 || gates.length < 3) return null;
  const altars = {} as Record<Altar, Point>;
  const paths = {} as Record<Altar, Escape>;
  let count = 0;
  for (const id of [...rooms.values()].sort((a, b) => back[a]! - back[b]!)) {
    const out = distances(id);
    const cost = (g: number) => out[g]! + back[g]!;
    const sorted = [...gates].sort((a, b) => cost(a) - cost(b));
    const fast = sorted[0]!;
    // Leave at least 3 seconds of slack at 80 px/s, with a genuine detour.
    const slow = sorted.reverse().find(n => cost(n) <= 22 && cost(n) >= cost(fast) + 2 && !near(centre(fast), centre(n), 1));
    if (slow === undefined) continue;
    const dark = gates.find(n => !near(centre(fast), centre(n), 1) && !near(centre(slow), centre(n), 1));
    if (dark === undefined) continue;
    const symbol = symbols[count++]!;
    altars[symbol] = centre(id);
    paths[symbol] = { short: centre(fast), long: centre(slow), guarded: centre(dark) };
    if (count === 3) return { route, map: { seed: run.seed, floor: run.floor, bell, altars, paths } };
  }
  return null;
}

// The shade and both return gates appear when the final altar lights. Match the open
// windows against the current run clock again on contact, even after a slow frame.
export function wingGates(map: WingMap, w: BellWing): { door: WingExit; point: Point; open: boolean }[] {
  const last = w.lit[2];
  if (!last || w.phase !== 'chase') return [];
  return wingDoors(w).map(g => ({ door: g.door, open: g.open, point: map.paths[last][g.route as Gate] }));
}

export function touchWing(map: WingMap, w: BellWing, run: DungeonRun, action: WingAction) {
  if (map.seed !== w.seed || map.floor !== w.floor) return stepWing(w, run, 'disconnect');
  if (action === 'retreat' || action === 'disconnect' || action === 'tick') return stepWing(w, run, action);
  const target = typeof action === 'string' ? map.bell : 'light' in action ? map.altars[action.light]
    : wingGates(map, w).find(g => g.door === action.cross)?.point;
  // Radius below half a block requires standing inside the marked walkable tile.
  const close = target && Math.hypot(target.x - run.player.x, target.y - run.player.y) <= U * 0.48;
  return stepWing(w, run, close ? action : 'tick');
}
