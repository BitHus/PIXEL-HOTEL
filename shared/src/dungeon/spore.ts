// The glowcap spore roll (step 9b): its OWN derived stream, a pure hash of (run seed, chest id), so no other rng() call
// (loot, gems, enemies) can reshuffle which chests give a spore (docs/REVIEW-CODE-HEALTH.md section 4). Same pattern as drops.ts.
import { GLOWCAP_SPORE_CHANCE } from '../config.ts';

/** A number in [0, 1) from the run seed and the chest id (murmur-style integer mix; deterministic, no rng, no clock). */
export function sporeRoll(seed: number, chestId: number): number {
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (chestId | 0), 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 0x100000000;
}

/** True when this chest also holds a glowcap spore. `chance` is passed so tests can pin the threshold. */
export function chestHasSpore(seed: number, chestId: number, chance: number = GLOWCAP_SPORE_CHANCE): boolean {
  return sporeRoll(seed, chestId) < chance;
}
