// F1 + F2 CATCH-RATE GATE (owner 14 Dec: no new money). Hot spots, the quick bite of a streak and the perfect strike make a skilled
// lake fisher faster; rank odds never change (fishSpots.castPool), so the gems of ONE catch stay the same and only the rate can grow.
// The steady-fishing model of balancePond.ts (cast swing + mean bite wait + fastest reel) gives catches per hour: plain, and the BEST
// case (every cast in a hot spot, every strike perfect, a full streak every FISH_STREAK_N + 1 casts). The best may be at most
// FISH_DEPTH_RATE_CAP times the plain rate (balanceFishSpots.test.ts). If it fails: change the numbers, never loosen the test.
import { FISH_BITE_MS, FISH_PERFECT_START, FISH_REEL, FISH_REEL_FULL, FISH_REEL_START, FISH_SPOT_WAIT_MULT, FISH_STREAK_N, FISH_STREAK_WAIT_MULT, RANK_WEIGHTS } from './config.ts';
import { FISH_MODEL_CAST_MS, meanBiteWaitMs } from './balancePond.ts';

/** GATE (PROPOSAL, OWNER OPEN): the best-case lake catches per hour stay under this many times the plain rate. */
export const FISH_DEPTH_RATE_CAP = 1.3;

/** The fastest reel weighted by rank odds from a catch bar start `start`, ms (balancePond.meanFastReelMs with the start open). */
export function meanReelFromMs(start: number): number {
  let sum = 0;
  let w = 0;
  for (const [rank, weight] of Object.entries(RANK_WEIGHTS) as [keyof typeof FISH_REEL, number][]) {
    sum += weight * (((FISH_REEL_FULL - start) / FISH_REEL[rank].gain) * 1000 + FISH_BITE_MS[rank] / 2);
    w += weight;
  }
  return sum / w;
}

/** Lake catches per hour of steady fishing: plain, or the best case of F1 + F2. */
export function lakeFishPerHour(best: boolean): number {
  const wait = meanBiteWaitMs('lake');
  if (!best) return 3_600_000 / (FISH_MODEL_CAST_MS + wait + meanReelFromMs(FISH_REEL_START));
  // A quick bite once every FISH_STREAK_N + 1 casts.
  const streakShare = 1 / (FISH_STREAK_N + 1);
  const bestWait = wait * FISH_SPOT_WAIT_MULT * (1 - streakShare + streakShare * FISH_STREAK_WAIT_MULT);
  return 3_600_000 / (FISH_MODEL_CAST_MS + bestWait + meanReelFromMs(Math.max(FISH_REEL_START, FISH_PERFECT_START)));
}
