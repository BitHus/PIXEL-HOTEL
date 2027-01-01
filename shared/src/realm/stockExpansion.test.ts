import { expect, it } from 'vitest';
import { stockCap, stockExpansion, type PondStockView } from './pondStock.ts';

function pond(surface: number, kinds: string[] = []): PondStockView {
  return { tier: 'Pond', surface, depth: 1, natural: false, cap: stockCap(surface), kinds, bag: [], adrift: [] };
}

it('counts missing surface and depth separately, including shallow natural water', () => {
  expect(stockExpansion(pond(4), 'mudfin')).toEqual({ surface: 2, depth: 0 });
  expect(stockExpansion(pond(15), 'lantern_carp')).toEqual({ surface: 1, depth: 0 });
  expect(stockExpansion(pond(15), 'moonscale_eel')).toEqual({ surface: 25, depth: 1 });
  expect(stockExpansion(pond(40), 'moonscale_eel')).toEqual({ surface: 0, depth: 1 });
  expect(stockExpansion({ ...pond(39), natural: true }, 'moonscale_eel')).toEqual({ surface: 1, depth: 0 });
});

it('accounts for occupied slots and never promises more room at the hard cap', () => {
  const kinds = ['mudfin', 'reed_minnow', 'pebble_perch', 'silver_dace', 'pond_loach', 'stripe_pike'];
  expect(stockExpansion(pond(10, ['mudfin']), 'reed_minnow')).toEqual({ surface: 2, depth: 0 });
  expect(stockExpansion(pond(36, kinds), 'lantern_carp')).toBeNull();
});
