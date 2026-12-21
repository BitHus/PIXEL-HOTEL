import { expect, it } from 'vitest';
import { cropSupper, fishNeed, fishSupper, heldStoveCrops, stoveRecipes } from './fishSupper.ts';

it('matches the first cookable dish for the crop, including available variants', () => {
  const stock = (id: string) => id === 'turnip' || id === 'potato' ? 1 : 0;
  expect(cropSupper('turnip', stock)).toBe('At the stove: Roasted turnip.');
  expect(cropSupper('potato', stock)).toBe('At the stove: Roast potato.');
  expect(cropSupper('potato', id => id === 'potato' ? 2 : stock(id))).toBe('At the stove: Potato stew.');
});

it('counts only the missing ingredients of one fixed serving', () => {
  expect(cropSupper('parsnip', id => id === 'parsnip' ? 1 : 0)).toBe('Parsnip mash needs 1 more parsnip.');
  expect(cropSupper('barley', id => id === 'barley' ? 1 : 0)).toBe('Barley broth needs 1 more barley and 1 more leek.');
  expect(cropSupper('barley', id => id === 'barley' ? 4 : 0)).toBe('Barley broth needs 1 more leek.');
});

it('skips unowned crops and non-crop item cards', () => {
  expect(cropSupper('turnip', () => 0)).toBeNull();
  for (const id of ['turnip_seed', 'pebble_perch', 'last_table_cap', 'roasted_turnip']) {
    expect(cropSupper(id, () => 4)).toBeNull();
  }
});

it('filters ready and short recipes by the selected crop without exposing hidden variants', () => {
  const bag = { potato: 1, turnip: 1, pebble_perch: 1 };
  expect(heldStoveCrops(bag)).toEqual(['turnip', 'potato']);
  const turnip = stoveRecipes(bag, 'turnip');
  expect(turnip.ready.map(f => f.id)).toEqual(['roasted_turnip', 'grilled_perch']);
  expect(turnip.missing.map(f => f.id)).toContain('potato_stew');
  expect(turnip.missing.every(f => Object.hasOwn(f.inputs, 'turnip'))).toBe(true);
  expect(turnip.missing.map(f => f.id)).not.toContain('root_pot_turnip');
  const potato = stoveRecipes(bag, 'potato');
  expect(potato.ready.map(f => f.id)).toContain('fish_pie_pebble_perch');
  expect([...potato.ready, ...potato.missing].every(f => Object.hasOwn(f.inputs, 'potato'))).toBe(true);
  expect(stoveRecipes({ ...bag, potato: 2 }, 'turnip').ready.map(f => f.id)).toContain('potato_stew');
});

it('offers a held crop even if short for a fixed recipe, excluding seeds, fish and empty stacks', () => {
  expect(heldStoveCrops({})).toEqual([]);
  expect(heldStoveCrops({ potato: 0, turnip_seed: 3, pebble_perch: 1, parsnip: 1 })).toEqual(['parsnip']);
  expect(stoveRecipes({ parsnip: 1 }, 'parsnip').ready).toEqual([]);
  expect(stoveRecipes({ turnip_seed: 2 }, 'turnip_seed')).toEqual({ ready: [], missing: [] });
});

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

it('names the missing item when the catch has no ready dish', () => {
  expect(fishNeed('pebble_perch', { pebble_perch: 1 })).toBe('Grilled perch needs 1 more turnip');
  expect(fishNeed('pebble_perch', { pebble_perch: 1, turnip: 1 })).toBeNull();
  expect(fishNeed('pebble_perch', {})).toBeNull();
  expect(fishNeed('turnip', { turnip: 1 })).toBeNull();
});
