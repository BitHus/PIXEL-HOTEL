import { pairKey } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { cardPair, knownPair, notMetLine } from './knownPair.ts';

const result = 'gilded_chair_seed';
const first = pairKey('pumpkin_seed', 'lantern_block_seed');
const other = pairKey('baggy_seed', 'glass_seed');
const ready = { pumpkin_seed: 1, lantern_block_seed: 1 };

it('keeps undiscovered parents hidden even when the result and both parents are in stock', () => {
  const stock = { ...ready, [result]: 1 };
  expect(knownPair(result, [], stock)).toBeNull();
  expect(knownPair(result, ['bad+key', first + '+extra', pairKey('dirt_seed', 'turnip_seed')], stock)).toBeNull();
  expect(knownPair('unknown', [first], stock)).toBeNull();
});

it('prefers a ready discovery, then the discovery missing just one parent', () => {
  expect(knownPair(result, [other, first], ready)).toEqual({ a: 'pumpkin_seed', b: 'lantern_block_seed', missing: [] });
  expect(knownPair(result, [other, first], { pumpkin_seed: 1, lantern_block_seed: 0 })?.missing).toEqual(['lantern_block_seed']);
});

it('keeps journal order on ties and never suggests a better stocked undiscovered pair', () => {
  expect(knownPair(result, [first, first], { baggy_seed: 1, glass_seed: 2 })?.missing).toEqual(['pumpkin_seed', 'lantern_block_seed']);
  const both = { ...ready, baggy_seed: 1, glass_seed: 1 };
  const pair = knownPair(result, [other, first], both)!;
  expect(pairKey(pair.a, pair.b)).toBe(other);
});

it('offers the named Dirt and Stone experiment from either parent without revealing the result', () => {
  const both = { dirt_seed: 1, stone_seed: 1 };
  for (const id of Object.keys(both)) {
    expect(cardPair(id, [], both)).toEqual({ a: 'dirt_seed', b: 'stone_seed', missing: [], experiment: true });
    expect(cardPair(id, [], { dirt_seed: 1 })?.missing).toEqual(['stone_seed']);
    expect(knownPair(id, [], both)).toBeNull();
  }
  expect(cardPair('mossy_stone_seed', [], both)).toBeNull();
  expect(cardPair(result, [first], ready)).toEqual(knownPair(result, [first], ready));
});

it('writes the seed tip in plain English', () => {
  expect(notMetLine('Turnip seeds', ['Carrot seeds', 'Dirt seed', 'Wheat seeds'])).toBe(' have not met Carrot seeds or Dirt seed yet. Tap a young plant with it.');
  expect(notMetLine('Dirt seed', ['Carrot seeds'])).toMatch(/^ has not met Carrot seeds/);
});
