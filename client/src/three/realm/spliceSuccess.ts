import { getMaterialType, pairKey, splice, type Plant } from '@pixel-hotel/shared';

/** Only a discovery of this exact pair lets the success toast name its result. */
export function spliceSuccess(plant: Pick<Plant, 'seed' | 'with'> | null | undefined, found: readonly string[]): string {
  if (plant?.with && found.includes(pairKey(plant.seed, plant.with))) {
    const result = splice(plant.seed, plant.with);
    if (result) return `Growing ${getMaterialType(result).name}. Punch when ripe.`;
  }
  return 'Seeds mixed. Punch when ripe to discover the result.';
}
