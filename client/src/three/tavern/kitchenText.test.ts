import { describe, expect, it, vi } from 'vitest';
import { DRINK_TYPES, FOOD_TYPES, shopGoods, townPin, type MaterialId } from '@pixel-hotel/shared';
import { dishCollectedText, ingredientHint } from './kitchenText.ts';

describe('dishCollectedText', () => {
  it('one dish reads as one and names the serving hatch', () => {
    expect(dishCollectedText(1, 'Roasted turnip')).toBe('Roasted turnip is in your bag. Tap the food counter and put it out for guests.');
  });
  it('more dishes read as many', () => {
    expect(dishCollectedText(3, 'Roasted turnip')).toBe('3 x Roasted turnip are in your bag. Tap the food counter and put them out for guests.');
  });
});

describe('ingredientHint', () => {
  it('names both grains for flour', () => {
    expect(ingredientHint('flour')).toBe('Grind 2 wheat or 2 barley on the hand mill.');
  });
  it('points to the named stall until seeds are in the bag, then to the land', () => {
    expect(townPin('seed_barrow')).toMatchObject({ name: 'The Seed Barrow', stall: 'seed_barrow' });
    expect(ingredientHint('turnip', { turnip_seed: 0 })).toBe('Buy seeds at The Seed Barrow, castle square.');
    expect(ingredientHint('turnip', { turnip_seed: 1 })).toBe('Turnip seeds in bag: 1. Plant on your land, out the garden door.');
    expect(ingredientHint('turnip', { turnip_seed: 1 }, false)).toBe('Turnip seeds in bag: 1. Serve guests to open your land.');
    expect(ingredientHint('beet')).toBe('Splice seeds on your land.');
  });

  it('knows a source for every ingredient of every dish and drink', () => {
    for (const r of [...FOOD_TYPES, ...DRINK_TYPES]) {
      for (const id of Object.keys(r.inputs) as MaterialId[]) expect(ingredientHint(id), `${r.id}: ${id}`).toBeTruthy();
    }
  });

  it('offers the catalog when a local preview disables the square', async () => {
    vi.stubGlobal('location', { hostname: 'localhost', search: '?square=0' });
    vi.resetModules();
    try {
      const { ingredientHint: localHint } = await import('./kitchenText.ts');
      expect(shopGoods().some(g => g.kind === 'seed' && g.id === 'turnip_seed')).toBe(true);
      expect(localHint('turnip')).toBe('Buy seeds in Catalog → Seeds.');
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });

  it('distinguishes unsold spores, ordinary catches, land conditions and seasonal ingredients', () => {
    expect(ingredientHint('glowcap')).toBe('Grow a glowcap spore from a crypt chest.');
    expect(ingredientHint('pebble_perch')).toBe('Fish in the park pond.');
    expect(ingredientHint('glowgill')).toContain('on your land, at night');
    expect(ingredientHint('pine_bough')).toContain('Midwinter Lights');
  });
});
