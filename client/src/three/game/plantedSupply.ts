import { CROP_TYPES, ripeCount, type Player, type Plant } from '@pixel-hotel/shared';

/** For seed shopping only. Unpicked plants never reach the actual inventory or brewing checks. */
export function afterHarvest(bag: Player['materials'], plants: readonly Pick<Plant,'seed'|'with'>[]) {
  const expected = { ...bag };
  for (const plant of plants) {
    if (plant.with || !CROP_TYPES.some(c => c.seed === plant.seed)) continue;
    const { item, min } = ripeCount(plant);
    if (item) expected[item] = (expected[item] ?? 0) + min;
  }
  return expected;
}
