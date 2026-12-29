import { describe, expect, it } from 'vitest';
import { CROP_TYPES, seedsForSale, type CropType } from '@pixel-hotel/shared';
import { seedPlans } from './seedPlans.ts';

const crop = (id: CropType['id']) => CROP_TYPES.find(c => c.id === id)!;

describe('seed barrow recipe planning', () => {
  it('covers every sale seed and skips splice-only crops', () => {
    for (const c of seedsForSale()) expect(seedPlans(c, {}).length).toBeGreaterThan(0);
    expect(seedPlans(crop('beet'), {})).toEqual([]);
  });

  it('wheat goes into no dish itself: the plan is flour from the hand mill', () => {
    expect(seedPlans(crop('wheat'), {})).toMatchObject([{ name: 'Flour', missing: [] }]);
  });

  it('budgets carrot cider from minimum harvest and rounds up', () => {
    const carrot = crop('carrot');
    expect(seedPlans(carrot, {})[1]).toMatchObject({ need: 3, output: '6 mugs', plant: 2, buy: 2, cost: 16, missing: [] });
    expect(seedPlans(carrot, { carrot: 1, carrot_seed: 1 })[1]).toMatchObject({ plant: 1, buy: 0, cost: 0 });
    expect(seedPlans(carrot, { carrot: 4 })[1]).toMatchObject({ plant: 0, buy: 0 });
  });

  it('subtracts bag seeds only once and keeps other ingredients separate', () => {
    const potato = crop('potato');
    expect(seedPlans(potato, { potato: 3, potato_seed: 1, turnip: 2 })[0])
      .toMatchObject({ need: 8, plant: 3, buy: 2, cost: 12, missing: ['Turnip x2'] });
    expect(seedPlans(potato, { turnip: 4 })[0]!.missing).toEqual([]);
  });

  it('prefers a recipe with all the other ingredients in stock', () => {
    expect(seedPlans(crop('potato'), { pumpkin: 1 })[1]).toMatchObject({ need: 2, output: '8 mugs', missing: [] });
  });

  it('offers enough for two root ale batches, counting guaranteed yield, crops and seeds in the bag', () => {
    expect(seedPlans(crop('potato'), { turnip: 3 })[1]).toMatchObject({
      name: 'Root ale x2', need: 2, output: '14 mugs', plant: 1, buy: 1, cost: 6, missing: ['Turnip x1'],
    });
    expect(seedPlans(crop('turnip'), { potato: 2 })[1]).toMatchObject({ need: 4, buy: 2, cost: 8, missing: [] });
    expect(seedPlans(crop('turnip'), { turnip: 2, turnip_seed: 1 })[1]).toMatchObject({ plant: 1, buy: 0 });
  });
});
