import { describe, expect, it } from 'vitest';
import { getRecipe } from './crafting.ts';
import { STOVE_BATCH_MAX } from './config.ts';
import { againCookQty, canBrewAgain, maxCookQty, maxCrafts, maxSmelts } from './makeMax.ts';

describe('makeMax (GP3-2)', () => {
  it('maxCookQty is capped by the bag and by the batch cap', () => {
    expect(maxCookQty({ turnip: 3 }, 'roasted_turnip', 4)).toBe(3);
    expect(maxCookQty({ turnip: 99 }, 'roasted_turnip', STOVE_BATCH_MAX)).toBe(STOVE_BATCH_MAX);
    expect(maxCookQty({ turnip: 99 }, 'roasted_turnip', 6)).toBe(6);
    expect(maxCookQty({}, 'roasted_turnip', 4)).toBe(0);
    expect(maxCookQty({ turnip: 5 }, 'not_a_dish', 4)).toBe(0);
  });
  it('maxCookQty respects every input (potato stew: 2 potato + 1 turnip)', () => {
    expect(maxCookQty({ potato: 5, turnip: 1 }, 'potato_stew', 4)).toBe(1);
    expect(maxCookQty({ potato: 5, turnip: 9 }, 'potato_stew', 4)).toBe(2);
  });
  it('againCookQty repeats the last batch, never more than before', () => {
    const last = { food: 'roasted_turnip', qty: 3 };
    expect(againCookQty({ turnip: 10 }, last, 4)).toBe(3);
    expect(againCookQty({ turnip: 2 }, last, 4)).toBe(2);
    expect(againCookQty({}, last, 4)).toBe(0);
    expect(againCookQty({ turnip: 10 }, undefined, 4)).toBe(0);
  });
  it('canBrewAgain needs the crops once more', () => {
    expect(canBrewAgain({ turnip: 2, potato: 1 }, 'root_ale')).toBe(true);
    expect(canBrewAgain({ turnip: 1, potato: 1 }, 'root_ale')).toBe(false);
    expect(canBrewAgain({ turnip: 9, potato: 9 }, undefined)).toBe(false);
  });
  it('maxSmelts is bound by ore (3 each) and by the fee', () => {
    expect(maxSmelts({ copper_ore: 10 }, 100, 'copper_bar')).toBe(3);
    expect(maxSmelts({ copper_ore: 30 }, 5, 'copper_bar')).toBe(2);
    expect(maxSmelts({ copper_ore: 2 }, 100, 'copper_bar')).toBe(0);
    expect(maxSmelts({ iron_ore: 9 }, -5, 'iron_bar')).toBe(0);
  });
  it('maxCrafts counts furniture copies, a style once', () => {
    expect(maxCrafts(getRecipe('plank_stool'), { planks: 7 })).toBe(3);
    expect(maxCrafts(getRecipe('plank_bench'), { planks: 8, cloth: 1 })).toBe(1);
    expect(maxCrafts(getRecipe('plank_stool'), {})).toBe(0);
    expect(maxCrafts(getRecipe('lake_pebbles'), { shell: 30, driftwood: 30 })).toBe(1);
    expect(maxCrafts(getRecipe('lake_pebbles'), { shell: 30, driftwood: 30 }, true)).toBe(0);
  });
});
