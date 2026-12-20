import { describe, expect, it, vi } from 'vitest';
import { shopGoods, townPin } from '@pixel-hotel/shared';
import { dishCollectedText, ingredientHint } from './kitchenText.ts';

describe('dishCollectedText', () => {
  it('one dish reads as one and names the serving hatch', () => {
    expect(dishCollectedText(1, 'Roasted turnip')).toBe('Roasted turnip is in your bag. Tap the serving hatch and put it out for guests.');
  });
  it('more dishes read as many', () => {
    expect(dishCollectedText(3, 'Roasted turnip')).toBe('3 x Roasted turnip are in your bag. Tap the serving hatch and put them out for guests.');
  });
});

describe('ingredientHint', () => {
  it('only names the first shortage, moving on when it is filled', () => {
    const turnip = { id: 'turnip', have: 1, need: 2 } as const;
    const beet = { id: 'beet', have: 0, need: 1 } as const;
    expect(ingredientHint([turnip, beet])).toBe('Turnip seeds at The Seed Barrow. Tap Worlds outside the front door.');
    expect(ingredientHint([{ ...turnip, have: 2 }, beet])).toBe('Splice seeds for beet.');
    expect(ingredientHint([{ ...turnip, have: 2 }])).toBeNull();
  });

  it('points to the named stall only until seeds are in the bag', () => {
    const inputs = [{ id: 'turnip', have: 0, need: 2 }] as const;
    expect(townPin('seed_barrow')).toMatchObject({ name: 'The Seed Barrow', stall: 'seed_barrow' });
    expect(ingredientHint(inputs, { turnip_seed: 0 })).toContain('Tap Worlds outside the front door.');
    expect(ingredientHint(inputs, { turnip_seed: 1 })).toBe('Turnip seeds in bag: 1. Plant on dirt or grass.');
    expect(ingredientHint([{ id: 'beet', have: 0, need: 1 }], {})).toBe('Splice seeds for beet.');
  });

  it('offers the catalog when a local preview disables the square', async () => {
    vi.stubGlobal('location', { hostname: 'localhost', search: '?square=0' });
    vi.resetModules();
    try {
      const { ingredientHint: localHint } = await import('./kitchenText.ts');
      expect(shopGoods().some(g => g.kind === 'seed' && g.id === 'turnip_seed')).toBe(true);
      expect(localHint([{ id: 'turnip', have: 0, need: 2 }])).toBe('Turnip seeds in Catalog → Seeds.');
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });

  it('distinguishes unsold spores, ordinary catches, land conditions and seasonal ingredients', () => {
    expect(ingredientHint([{ id: 'glowcap', have: 0, need: 1 }])).toContain('glowcap spore');
    expect(ingredientHint([{ id: 'pebble_perch', have: 0, need: 1 }])).toContain('pond fishing');
    expect(ingredientHint([{ id: 'glowgill', have: 0, need: 1 }])).toContain('land water, at night');
    expect(ingredientHint([{ id: 'pine_bough', have: 0, need: 1 }])).toContain('Midwinter Lights');
    expect(ingredientHint([{ id: 'wood', have: 0, need: 1 }])).toBeNull();
  });
});
