import { expect, it } from 'vitest';
import { pairKey } from '@pixel-hotel/shared';
import { knownMixes, relatedMixes } from './bookMixes.ts';

it('follows a known starter pair into a second block without revealing other recipes', () => {
  const clay = pairKey('turnip_seed', 'dirt_seed');
  const brick = pairKey('clay_seed', 'stone_seed');
  expect(relatedMixes('clay_seed', knownMixes([clay])).next).toEqual([]);
  const path = relatedMixes('clay_seed', knownMixes([clay, brick, clay, 'bogus+key']));
  expect(path.parents.map(p => p.result)).toEqual(['clay_seed']);
  expect(path.next.map(p => p.result)).toEqual(['brick_seed']);
  expect(path.drinks).toEqual([]);
});

it('links a harvest to tavern drinks without assuming any parent was discovered', () => {
  const route = relatedMixes('butter_squash_seed', []);
  expect(route.parents).toEqual([]);
  expect(route.next).toEqual([]);
  expect(route.drinks.map(d => d.id)).toContain('harvest_porter');
});
