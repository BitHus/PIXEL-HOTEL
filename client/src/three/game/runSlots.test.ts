import { describe, expect, it } from 'vitest';
import { RUN_FOOD, RUN_POTION, runExtras, runSlots, usableRunTool } from './runSlots.ts';

const slotOf = (id: string): string | null => /^(pickaxe|weapon|net|rod|axe|shovel)/.exec(id)?.[1] ?? null;
const need = { pickaxe: 'pickaxe', weapon: 'weapon', net: 'net' };
const both = [RUN_POTION, RUN_FOOD];

describe('the bar in a run', () => {
  it('lets you hold exactly the tools lit on each bar', () => {
    const tools = ['net', 'pickaxe', 'weapon', 'rod', null];
    expect(tools.filter(slot => usableRunTool('mine', slot))).toEqual(['net', 'pickaxe']);
    expect(tools.filter(slot => usableRunTool('crypt', slot))).toEqual(['weapon']);
  });

  it('keeps your slots and fills the free ones', () => {
    expect(runSlots(['dirt', null, 'pickaxe', null, null, null], need, 'crypt', slotOf, both)).toEqual(['dirt', 'weapon', 'pickaxe', RUN_POTION, RUN_FOOD, null]);
  });

  it('the mine adds a pickaxe and the insect net (no weapon: it is calm), the crypt does not', () => {
    const bare = [null, null, null, null, null, null];
    expect(runSlots(bare, need, 'mine', slotOf, [RUN_POTION])).toEqual(['pickaxe', 'net', RUN_POTION, null, null, null]);
    expect(runSlots(bare, need, 'crypt', slotOf)).toEqual(['weapon', null, null, null, null, null]);
  });

  it('a full bar gives up what has no use there, last first, tools as the last', () => {
    expect(runSlots(['axe', 'dirt', 'stone', 'seed', 'rod', 'chair'], need, 'crypt', slotOf, both)).toEqual(['axe', 'dirt', RUN_FOOD, RUN_POTION, 'rod', 'weapon']);
    expect(runSlots(['axe', 'rod', 'shovel', 'pickaxe', 'a', 'b'], need, 'mine', slotOf, [RUN_POTION])).toEqual(['axe', 'rod', 'shovel', 'pickaxe', RUN_POTION, 'net']);
  });

  it('every weapon on the bar stays in its slot, whichever one you hold', () => {
    const own = ['ice', 'weapon_spear', 'weapon_axe', 'weapon_mace', 'weapon_sword', null];
    for (const held of own.slice(1, 5)) {
      const bar = runSlots(own, { ...need, weapon: held! }, 'crypt', slotOf, both);
      expect(bar.slice(1, 5)).toEqual(own.slice(1, 5));
      expect(bar).toEqual(runSlots(own, need, 'crypt', slotOf, both));
    }
    const six = ['weapon_1', 'weapon_2', 'weapon_3', 'weapon_4', 'weapon_5', 'weapon_6'];
    expect(runSlots(six, need, 'crypt', slotOf, both)).toEqual(six);
  });

  it('a bar full of weapons still gets a pickaxe and the net in the mine', () => {
    const six = ['weapon_1', 'weapon_2', 'weapon_3', 'weapon_4', 'weapon_5', 'weapon_6'];
    expect(runSlots(six, need, 'mine', slotOf, both)).toEqual([...six.slice(0, 2), RUN_FOOD, RUN_POTION, 'net', 'pickaxe']);
  });

  it('an empty lunch box or potion takes no slot; one you drank up keeps its own until the end', () => {
    expect(runExtras(null, { place: 'crypt', potions: 0, food: 0 })).toEqual([]);
    const food = runExtras(null, { place: 'crypt', potions: 0, food: 2 });
    expect(food).toEqual([RUN_FOOD]);
    const found = runExtras(food, { place: 'crypt', potions: 1, food: 0 }); // eaten up, a potion found: the food slot does not move
    expect(found).toEqual([RUN_FOOD, RUN_POTION]);
    expect(runExtras(found, { place: 'crypt', potions: 0, food: 0 })).toEqual(found);
    expect(runExtras(null, { place: 'mine', potions: 0, food: 3 })).toEqual([]);
  });

  it('leaves the saved bar alone', () => {
    const own = ['dirt', null, null, null, null, null];
    runSlots(own, need, 'crypt', slotOf, both);
    expect(own).toEqual(['dirt', null, null, null, null, null]);
  });
});
