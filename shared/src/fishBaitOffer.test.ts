import { describe, expect, it } from 'vitest';
import { FISH_FAMILIES, type FishFamily } from './fish.ts';
import { baitDishes } from './fishBait.ts';
import { baitEffectText, baitFishIds, baitOffers, defaultBait, stillOffered } from './fishBaitOffer.ts';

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
      expect(baitDishes(o.family as FishFamily)).toContain(dish);
    }
  });
  it('BAIT 4 DEC: a roasted turnip is ONE offer (pond), not one per family; plain effect words; fish icons cheapest first', () => {
    const offers = baitOffers({ roasted_turnip: 2, grilled_perch: 1, potato_stew: 4 } as never);
    expect(offers.map((o) => `${o.family}:${o.dish}`)).toEqual(['pond:roasted_turnip', 'deep:grilled_perch']);
    expect(baitEffectText('pond')).toBe('Next cast: a rare or better pond fish. Uses 1.');
    expect(baitFishIds('pond')).toEqual(['lantern_carp', 'moss_catfish']);
  });
  it('BAIT 4 DEC: the default is the remembered dish while held, else no bait', () => {
    const offers = baitOffers({ roasted_turnip: 2 } as never);
    expect(defaultBait(offers, null)).toBeNull();
    expect(defaultBait(offers, 'roasted_turnip')?.dish).toBe('roasted_turnip');
    expect(defaultBait(offers, 'grilled_perch')).toBeNull();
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
