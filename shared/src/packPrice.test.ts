// CS6 PRICE LINE: the card line shows the pack's own price, only on the Common Seeds pack; the seed seller says a price line.
import { describe, expect, it } from 'vitest';
import { PACK_TYPES, getPack } from './packs.ts';
import { PRICE_LINE_PACK, samePriceLine } from './packPrice.ts';
import { SQUARE_LINES } from './squareLife.ts';

describe('the Common Seeds pack price line', () => {
  it('shows the pack price on the Common Seeds pack card', () => {
    const seeds = getPack(PRICE_LINE_PACK)!;
    expect(samePriceLine(seeds)).toBe(`Same price for everyone today: ${seeds.gemPrice} gems`);
  });

  it('follows the price in the pack data, not a number of its own', () => {
    expect(samePriceLine({ id: 'basic_seeds', gemPrice: 999 })).toBe('Same price for everyone today: 999 gems');
  });

  it('uses the money word the client passes (the card says coins, FIXLIST tester 3 Dec evening #3)', () => {
    expect(samePriceLine({ id: 'basic_seeds', gemPrice: 240 }, (n) => `${n} gems`)).toBe('Same price for everyone today: 240 gems');
  });

  it('is shown on no other pack card', () => {
    for (const p of PACK_TYPES.filter((x) => x.id !== PRICE_LINE_PACK)) expect(samePriceLine(p)).toBeNull();
  });

  it('the seed seller has a plain price line (no hurry, no cut, no end time)', () => {
    const lines = SQUARE_LINES.seed_barrow.filter((l) => l.when === undefined || l.when === 'always');
    const priceLine = lines.find((l) => /same for everyone/i.test(l.text));
    expect(priceLine).toBeDefined();
    for (const bad of ['last chance', 'today only', 'hurry', 'sold out', '% off', 'discount', 'sale', 'cheap', 'deal', 'limited']) {
      expect(priceLine!.text.toLowerCase()).not.toContain(bad);
    }
  });
});
