import { expect, it } from 'vitest';
import { fishSupper, stoveRecipes } from './fishSupper.ts';

it('suggests a ready dish using the caught species in stove order', () => {
  const bag = { pebble_perch: 1, turnip: 1, potato: 1, mudfin: 1 };
  expect(fishSupper('pebble_perch', bag)).toBe('Grilled perch');
  expect(fishSupper('mudfin', bag)).toBe('Mudfin fritters');
  expect(fishSupper('pebble_perch', { ...bag, turnip: 0 })).toBe('Pebble perch pie');
});

it('requires a complete serving without adding the banked fish twice', () => {
  expect(fishSupper('reed_minnow', { reed_minnow: 1 })).toBeNull();
  expect(fishSupper('reed_minnow', { reed_minnow: 2 })).toBe('Minnow skewers');
  expect(fishSupper('pebble_perch', { turnip: 1 })).toBeNull();
  expect(fishSupper('pebble_perch', { pebble_perch: 1 })).toBeNull();
});

it('keeps off-pool catches, flotsam and crops out of the suggestion', () => {
  expect(fishSupper('dune_goby', { dune_goby: 2 })).toBeNull();
  expect(fishSupper('cork_float', { cork_float: 1 })).toBeNull();
  expect(fishSupper('turnip', { turnip: 1 })).toBeNull();
});

it('keeps fixed recipes visible and hides shadowed or unaffordable variants', () => {
  const { ready, missing } = stoveRecipes({ mudfin: 1, potato: 1, lantern_carp: 1 });
  const visible = [...ready, ...missing].map(f => f.id);
  expect(ready.map(f => f.id)).toEqual(expect.arrayContaining(['mudfin_fritters', 'carp_stew']));
  expect(missing.map(f => f.id)).toContain('grilled_perch');
  expect(visible).not.toContain('fish_pie_mudfin');
  expect(visible).not.toContain('fish_pie_lantern_carp');
  expect(visible).not.toContain('fish_pie_pebble_perch');
});
