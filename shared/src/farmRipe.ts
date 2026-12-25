// W-B8 RIPE COUNT (research Growtopia row 4: "a ripe plant shows how many blocks it will drop"): what a grown plant WILL give, for the small
// number tag over a ripe plant (rooms and realm). The harvest itself rolls (farm.ts harvestPlant), so this is the honest RANGE of that roll:
// SEED_YIELD by rank, +1 at the top with Bountiful; basic terrain also shows its guaranteed seeds. Spliced plants give their one new seed.
// Pure; reads the same data as harvestPlant, so the tag can never promise more than the roll gives.
import { BASIC_SEED_GUARANTEED, SEED_YIELD } from './config.ts';
import { isBasicTerrain } from './blockTypes.ts';
import { seedGrows, seedRank } from './seeds.ts';
import type { Plant } from './room.ts';
import type { Bonuses } from './stats.ts';
import type { MaterialId } from './types.ts';

export interface RipeCount {
  /** The item the tag shows (a block, crop or good; a spliced plant: its result seed is unknown until harvest, so null). */
  item: MaterialId | null;
  /** Items the harvest gives, both ends included (furniture, clothes and splices: 1..1). */
  min: number;
  max: number;
  /** Seeds that ALWAYS come back (basic terrain: BASIC_SEED_GUARANTEED; others 0, their seed-back is a chance). */
  seedsSure: number;
}

/** What harvesting this plant gives (independent of ripeness: the client shows it only on ripe plants). */
export function ripeCount(plant: Pick<Plant, 'seed' | 'with'>, skills?: Bonuses): RipeCount {
  if (plant.with) return { item: null, min: 1, max: 1, seedsSure: 0 };
  const g = seedGrows(plant.seed);
  if (g.kind !== 'material') return { item: null, min: 1, max: 1, seedsSure: 0 };
  const y = SEED_YIELD[seedRank(plant.seed)];
  const bonus = (skills?.harvestBonusPct ?? 0) > 0 ? 1 : 0; // Bountiful: +1 with a chance (skillRules harvestQtyOf)
  return { item: g.id, min: y.min, max: y.max + bonus, seedsSure: isBasicTerrain(g.id) ? BASIC_SEED_GUARANTEED : 0 };
}

/** The tag text: "x3" when fixed, else "2 to 4" ("x2-4" read as x8-4). */
export function ripeCountText(rc: Pick<RipeCount, 'min' | 'max'>): string {
  return rc.min === rc.max ? `x${rc.min}` : `${rc.min} to ${rc.max}`;
}
