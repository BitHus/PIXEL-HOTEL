import { expect, it } from 'vitest';
import type { RunBag } from '@pixel-hotel/shared';
import { lanternPlan } from './lanternPlan.ts';

const bag: RunBag = { gold: 0, gems: 0, slots: [
  { kind: 'material', id: 'copper_ore', qty: 1 },
  { kind: 'material', id: 'copper_ore', qty: 1 },
] };

it('counts two carried stacks and home supplies once without guessing what the next break will drop', () => {
  expect(lanternPlan('copper', {}, bag)).toBe('Ore 2/3 · Coal 0/1');
  expect(lanternPlan('coal', { copper_ore: 1 }, bag)).toBe('Forge + coal + glass');
  expect(lanternPlan('copper', { copper_ore: 1, coal: 4, glass: 1 }, bag)).toBe('Forge · 2 coins');
  expect(lanternPlan('coal', { copper_bar: 1, coal: 1 }, bag)).toBe('Need glass');
  expect(lanternPlan('coal', { copper_bar: 1, coal: 1, glass: 2 }, bag)).toBe('Carpentry at home');
});

it('keeps ordinary hits and locked workshops unchanged', () => {
  expect(lanternPlan('stone', {}, bag)).toBeNull();
  expect(lanternPlan('iron', {}, bag)).toBeNull();
  expect(lanternPlan('copper', null, bag)).toBeNull();
});
