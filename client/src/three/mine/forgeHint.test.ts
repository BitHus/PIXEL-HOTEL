import { expect, it, vi } from 'vitest';
import type { MaterialId, Player, RunBag } from '@pixel-hotel/shared';
import { barLeadNote, forgeHint, nextPickNote } from './forgeHint.ts';

const haul = (...ids: MaterialId[]): RunBag => ({
  slots: ids.map(id => ({ kind: 'material', id, qty: 1 })), gold: 0, gems: 0,
});
const player = (materials: Player['materials'], gems: number) => async () => ({ materials, wallet: { gems, gold: 0 } });

it('uses current inventory without counting banked ore twice or suggesting ore from an earlier trip', async () => {
  const read = player({ copper_ore: 12, iron_ore: 2 }, 9);
  expect(await forgeHint(haul('coal', 'iron_ore'), true, read))
    .toBe('Workshop → Forge · Iron bar needs 1 more iron ore. Smelting costs 4 gems.');
});

it('prefers one affordable bar and explains a short wallet when none is affordable', async () => {
  const read = player({ copper_ore: 1, iron_ore: 3 }, 4);
  expect(await forgeHint(haul('copper_ore', 'iron_ore'), true, read))
    .toBe('Workshop → Forge · Iron bar ready to smelt for 3 iron ore and 4 gems.');
  expect(await forgeHint(haul('mithril_ore'), true, player({ mithril_ore: 3 }, 7)))
    .toBe('Workshop → Forge · Mithril bar costs 8 gems. You need 1 gem more.');
});

it('skips locked workshops and non-smeltable hauls and tolerates a failed read', async () => {
  const read = vi.fn(async () => { throw new Error('unavailable'); });
  expect(await forgeHint(haul('iron_ore'), false, read)).toBeNull();
  expect(await forgeHint(haul('coal'), true, read)).toBeNull();
  expect(read).not.toHaveBeenCalled();
  expect(await forgeHint(haul('iron_ore'), true, read)).toBeNull();
});

it('names the next pickaxe after a trip, until the best one is yours', async () => {
  const read = (gear: Player['gear']) => async () => ({ materials: { copper_bar: 1 }, gear });
  expect(await nextPickNote(true, read(['basic_pickaxe']))).toMatch(/^Next: Copper pickaxe .+ 2 copper bars\.$/);
  expect(await nextPickNote(true, read(['steel_pickaxe']))).toBeNull();
  expect(await nextPickNote(false, read([]))).toBeNull();
});

it('names what the bar of the haul is for, from the bag, and stays quiet when locked', async () => {
  const read = async () => ({ materials: { copper_bar: 1 }, gear: [], wardrobe: {} });
  expect(await barLeadNote(haul('copper_ore'), true, read)).toMatch(/^Copper bar: for .+ \((Forge|Carpentry)\), /);
  expect(await barLeadNote(haul('copper_ore'), false, read)).toBeNull();
  expect(await barLeadNote(haul('coal'), true, read)).toBeNull();
});
