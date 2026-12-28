import { expect, it } from 'vitest';
import { pairKey, type SeedId } from '@pixel-hotel/shared';
import { discoverySheet, keptMix, knownMixes, mixChecklist, nextMixOf, relatedMixes } from './bookMixes.ts';

it('the Book keeps the pair the card named (its seed still lay on the ground), until it is found', () => {
  const p = { splicesFound: [] as string[], seen: {}, materials: { potato_seed: 1, carrot_seed: 1 } };
  const card = nextMixOf('beet_seed', p, true)!;
  expect([card.a, card.b]).toContain('beet_seed');
  expect(keptMix(card, p)).toEqual(card);
  expect(keptMix(card, { ...p, splicesFound: [pairKey(card.a, card.b)] })).toBeNull();
  const bare = nextMixOf('beet_seed', { ...p, materials: {} })!;
  expect(bare.missing).toHaveLength(2);
  const other = bare.missing.find((s) => s !== 'beet_seed') as SeedId;
  expect(keptMix(bare, { splicesFound: [], materials: { [other]: 1 } })!.missing).toEqual(['beet_seed']);
});

it('opens only the exact harvested mix, even without a bonus seed', () => {
  const clay = pairKey('turnip_seed', 'dirt_seed');
  const brick = pairKey('clay_seed', 'stone_seed');
  const player = { splicesFound: [clay], seen: {} };
  expect(discoverySheet(clay, player)).toBe(clay);
  expect(discoverySheet(brick, { ...player, seen: { brick_seed: {} } })).toBeNull();
  expect(discoverySheet('unknown+key', { ...player, splicesFound: ['unknown+key'] })).toBeNull();
});

it('follows a known starter pair into a second block without revealing other recipes', () => {
  const clay = pairKey('turnip_seed', 'dirt_seed');
  const brick = pairKey('clay_seed', 'stone_seed');
  expect(relatedMixes('clay_seed', knownMixes([clay])).next).toEqual([]);
  const path = relatedMixes('clay_seed', knownMixes([clay, brick, clay, 'bogus+key']));
  expect(path.parents.map(p => p.result)).toEqual(['clay_seed']);
  expect(path.next.map(p => p.result)).toEqual(['brick_seed']);
  expect(path.drinks).toEqual([]);
});

it('counts both uses of a shared seed and refreshes the shortage from bag stock', () => {
  const keys = [pairKey('dirt_seed', 'turnip_seed'), pairKey('dirt_seed', 'planks_seed')];
  const plan = knownMixes([...keys, keys[0]!]);
  expect(mixChecklist(plan, { dirt_seed: 1, planks_seed: 8 })).toEqual([
    { seed: 'dirt_seed', have: 1, need: 2, missing: 1 },
    { seed: 'turnip_seed', have: 0, need: 1, missing: 1 },
    { seed: 'planks_seed', have: 8, need: 1, missing: 0 },
  ]);
  expect(mixChecklist(plan, { dirt_seed: 2 })[0]?.missing).toBe(0);
  expect(mixChecklist([], {})).toEqual([]);
});

it('links a harvest to tavern drinks without assuming any parent was discovered', () => {
  const route = relatedMixes('butter_squash_seed', []);
  expect(route.parents).toEqual([]);
  expect(route.next).toEqual([]);
  expect(route.drinks.map(d => d.id)).toContain('harvest_porter');
});
