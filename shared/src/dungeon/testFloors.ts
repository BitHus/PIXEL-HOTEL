// TEST KIT: one crypt floor is made once per test file, however many tests look at it (making them is most of the time of those files).
// The floors are frozen: a test that would change one fails instead of quietly changing it for the next. A test of the generator itself
// being repeatable must call generateFloor for its second floor.
import { generateFloor } from './generate.ts';
import type { LayoutStats } from './layout.ts';
import type { FloorPlan } from './layoutCommon.ts';
import type { DungeonRoundId } from './run.ts';

const made = new Map<string, { plan: FloorPlan; stats: LayoutStats }>();

function freeze(v: unknown): void {
  if (typeof v !== 'object' || v === null || Object.isFrozen(v)) return;
  Object.freeze(v);
  for (const x of Object.values(v)) freeze(x);
}

/** A floor with the work it took to make it. */
export function floorWork(seed: number, n: number, round: DungeonRoundId, varied = false): { plan: FloorPlan; stats: LayoutStats } {
  const key = `${seed},${n},${round},${varied}`;
  let hit = made.get(key);
  if (!hit) {
    const stats: LayoutStats = { attempts: 0, placeRetries: 0, legacy: false, fallback: false };
    hit = { plan: generateFloor(seed, n, round, stats, varied), stats };
    freeze(hit);
    made.set(key, hit);
  }
  return hit;
}

/** The same floor as generateFloor(seed, n, round, undefined, varied), made once. */
export const floorOf = (seed: number, n: number, round: DungeonRoundId, varied = false): FloorPlan => floorWork(seed, n, round, varied).plan;
