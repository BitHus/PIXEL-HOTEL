import { describe, expect, it } from 'vitest';
import { FISH_FAMILIES } from './fish.ts';
import { baitDishes } from './fishBait.ts';
import { baitOffers, stillOffered } from './fishBaitOffer.ts';

const dish = FISH_FAMILIES.flatMap((f) => baitDishes(f))[0];

describe('bait offers (GP3-9 client)', () => {
  it('an empty bag offers nothing', () => expect(baitOffers({})).toEqual([]));
  it('some dish is valid bait', () => expect(dish).toBeTruthy());
  it('offers only valid dishes held, with counts', () => {
    const offers = baitOffers({ [dish!]: 3, wood: 9 } as never);
    expect(offers.length).toBeGreaterThan(0);
    for (const o of offers) {
      expect(o.dish).toBe(dish);
      expect(o.count).toBe(3);
      expect(baitDishes(o.family)).toContain(dish);
    }
  });
  it('zero count is not offered; stillOffered drops a used-up pick', () => {
    expect(baitOffers({ [dish!]: 0 } as never)).toEqual([]);
    const offers = baitOffers({ [dish!]: 1 } as never);
    const o = offers[0]!;
    expect(stillOffered(offers, { family: o.family, dish: dish! })).toBe(o);
    expect(stillOffered([], { family: o.family, dish: dish! })).toBeNull();
    expect(stillOffered(offers, null)).toBeNull();
  });
});
