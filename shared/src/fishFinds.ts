// RARE FINDS OF THE WATER (config/fishFinds.ts): what comes up with a landed catch, now and then. Pure: the rng is passed in.
import { DROWNED_STAR_CHANCE, MERROW_SCALE_CHANCE } from './config/fishFinds.ts';
import findData from '../data/fishFinds.json';
import type { FishFindId, Rank, Rng } from './types.ts';

/** Their data (materials.ts makes them bag items). */
export const WATER_FINDS: readonly { id: string; name: string; line: string }[] = findData;

export type WaterFind = FishFindId;

/** The find on a landed catch, or null. One roll: the very top of it is the Drowned Star, under it the merrow scale. */
export function rollWaterFind(rank: Rank, rng: Rng): WaterFind | null {
  const r = 1 - rng();
  if (r <= DROWNED_STAR_CHANCE) return 'drowned_star';
  return r <= DROWNED_STAR_CHANCE + MERROW_SCALE_CHANCE[rank] ? 'merrow_scale' : null;
}
