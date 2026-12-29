// W6 POND FISHING: the pond fishes with the LAKE rules (fishing.ts: the same bobber dip, the same reel, the same catch table), as one
// 'pond' water type whose only difference is the CATCH-RATE GATE: a bite waits REALM_POND_WAIT_MULT longer, so fish per hour from the
// pond stay under the lakeside's (balancePond.ts + test). Kept apart from pond.ts so the codec never pulls in the fishing rules.
import { REALM_POND_WAIT_MULT } from '../config/realm.ts';
import { newFishSession, type FishSession } from '../fishing.ts';
import type { BaitPull } from '../fishBait.ts';
import type { CatchType } from '../fish.ts';
import type { Bonuses } from '../stats.ts';
import type { Rng } from '../types.ts';

/** The water types a cast can go into. */
export type FishWater = 'lake' | 'pond';

/** A new session for `water`: the lake's session; in the pond the bite waits REALM_POND_WAIT_MULT longer (never shorter). */
export function newWaterSession(water: FishWater, rng: Rng, gear: readonly string[] = [], skill?: Bonuses, pool?: readonly CatchType[], pull?: BaitPull): FishSession {
  const s = newFishSession(rng, gear, skill, pool, pull);
  if (water === 'lake') return s;
  return { ...s, waitMs: Math.round(s.waitMs * Math.max(1, REALM_POND_WAIT_MULT)) };
}
