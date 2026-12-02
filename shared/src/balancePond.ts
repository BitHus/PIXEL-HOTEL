// W6 POND CATCH-RATE GATE (docs/PLAN-WORLD-BLEND.md W6): fish per hour from the pond by the tavern may never be higher than from the
// lakeside. Both use the same rules (fishing.ts); the pond's one difference is the longer bite wait (REALM_POND_WAIT_MULT, realm/pondFish.ts).
// The model is one cast cycle of steady fishing: walk to the cast cell + the bite wait (mean of the roll; the nibbles are inside it) + a
// clean strike + the fastest reel (the catch bar from start to full at the rank's gain, weighted by RANK_WEIGHTS) + the cast swing.
// Walks are a parameter: the gate takes the worst case for it (the pond fisher never walks, the lake fisher never walks either).
import { FISH_BITE_MS, FISH_REEL, FISH_REEL_FULL, FISH_REEL_START, FISH_WAIT_MAX_MS, FISH_WAIT_MIN_MS, RANK_WEIGHTS } from './config.ts';
import { REALM_POND_WAIT_MULT } from './config/realm.ts';
import type { FishWater } from './realm/pondFish.ts';

/** MODEL (not a game number): the cast swing and the line settling before the wait starts, ms (the client's CAST_MS is 420). */
export const FISH_MODEL_CAST_MS = 500;

/** The mean bite wait of a cast into `water`, ms. */
export function meanBiteWaitMs(water: FishWater): number {
  const lake = (FISH_WAIT_MIN_MS + FISH_WAIT_MAX_MS) / 2;
  return water === 'pond' ? lake * Math.max(1, REALM_POND_WAIT_MULT) : lake;
}

/** The fastest reel weighted by rank odds, ms (the same in every water). */
export function meanFastReelMs(): number {
  let sum = 0;
  let w = 0;
  for (const [rank, weight] of Object.entries(RANK_WEIGHTS) as [keyof typeof FISH_REEL, number][]) {
    sum += weight * (((FISH_REEL_FULL - FISH_REEL_START) / FISH_REEL[rank].gain) * 1000 + FISH_BITE_MS[rank] / 2);
    w += weight;
  }
  return sum / w;
}

/** Catches per hour of steady fishing in `water` (walkMs = the walk to the cast cell per cast). */
export function fishPerHour(water: FishWater, walkMs = 0): number {
  return 3_600_000 / (walkMs + FISH_MODEL_CAST_MS + meanBiteWaitMs(water) + meanFastReelMs());
}
