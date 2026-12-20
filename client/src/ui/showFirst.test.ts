import { describe, expect, it } from 'vitest';
import { getFoodType, getDrinkType, regularKey } from '@pixel-hotel/shared';
import { cropWarning } from './showFirst.ts';

describe('Cooking before showing a find', () => {
  const fenna = 'fenna_dibble';
  const ask = 'world_ask:fenna_dibble:turnip';
  const entry = { count: 1, firstSeenAt: 1 };
  const memory = { [regularKey(fenna)]: { ...entry, count: 2 }, [ask]: entry };
  const dish = getFoodType('roasted_turnip').inputs;
  const ale = getDrinkType('root_ale').inputs;

  it('uses the actual batch and shows a warning for either station only at the last unit', () => {
    const bag = Object.freeze({ turnip: 2, potato: 1 });
    const hint = cropWarning(memory, bag);
    const mealThenDrink = cropWarning(memory, { turnip: 3, potato: 1 });
    expect(mealThenDrink(dish, 1, ale)).toBe('Last turnip for Fenna');
    expect(cropWarning(memory, { turnip: 4 })(dish, 1, ale)).toBe('');
    expect(hint(dish, 2)).toBe('Last turnip for Fenna');
    expect(hint(dish, 1)).toBe('');
    expect(hint(ale)).toBe('Last turnip for Fenna');
    expect(hint(getFoodType('carrot_soup').inputs)).toBe('');
    expect(cropWarning(memory, { ...bag, turnip: 3 })(ale)).toBe('');
    expect(cropWarning(memory, {})(dish)).toBe('');
    expect(bag.turnip).toBe(2);
  });

  it('leaks no unseen guest and clears immediately after thanks or a new find', () => {
    const bag = { turnip: 1 };
    expect(cropWarning(undefined, bag)(dish)).toBe('');
    expect(cropWarning({ [ask]: entry }, bag)(dish)).toBe('');
    expect(cropWarning({ ...memory, [ask]: { ...entry, count: 0 } }, bag)(dish)).toBe('');
    expect(cropWarning({ [regularKey(fenna)]: entry, 'world_ask:fenna_dibble:carrot': entry }, bag)(dish)).toBe('');
  });
});
