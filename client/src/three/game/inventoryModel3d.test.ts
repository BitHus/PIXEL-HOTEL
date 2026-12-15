import { describe, expect, it } from 'vitest';
import { CLOTHING, FURNITURE_TYPES, MATERIAL_TYPES, emptyBag, type Inventory, type MaterialId } from '@pixel-hotel/shared';
import { filterEntries, freeHotbarSlot, INV_TABS, inventoryEntries, materialTab, parseTab, seedsApart, tabCounts } from './inventoryModel3d.ts';

const ofGroup = (g: string): MaterialId => MATERIAL_TYPES.find((m) => m.group === g)!.id;
const block = ofGroup('block');
const seed = ofGroup('seed');
const crop = ofGroup('crop');
const wood = ofGroup('material');
const chair = FURNITURE_TYPES[0]!.id;

function inv(): Inventory {
  const bag = emptyBag();
  bag.materials[0] = wood;
  bag.materials[1] = crop;
  bag.materials[2] = seed;
  bag.furniture[3] = chair;
  return {
    furniture: [{ uid: 1, typeId: chair, roomId: null, x: 0, y: 0, facing: 'down' } as Inventory['furniture'][number]],
    materials: { [wood]: 4, [crop]: 2, [seed]: 0, [block]: 7 },
    hotbar: [block, null, null, null, null, null],
    bag,
  };
}

describe('inventory drawer model', () => {
  it('sorts materials into tabs by group', () => {
    expect(materialTab(block)).toBe('blocks');
    expect(materialTab(seed)).toBe('seeds');
    expect(materialTab(crop)).toBe('food');
    expect(materialTab(wood)).toBe('other');
  });

  it('lists the hotbar first, then the bag in slot order; empty bag stacks are left out, spare clothes come last', () => {
    const cloth = CLOTHING[0]!;
    const e = inventoryEntries(inv(), { [cloth.id]: 2, nothing_like_this: 3 });
    expect(e.map((x) => x.id)).toEqual([block, chair, wood, crop, cloth.id]);
    expect(e[0]).toMatchObject({ hotbar: 0, bagSlot: null, count: 7, tab: 'blocks' });
    expect(e[1]).toMatchObject({ kind: 'furniture', count: 1, bagSlot: { area: 'furniture', index: 3 } });
    expect(e[4]).toMatchObject({ kind: 'clothes', tab: 'clothes', count: 2 });
  });

  it('a hotbar stack shows even at zero (the slot keeps its type)', () => {
    const i = inv();
    i.materials[block] = 0;
    expect(inventoryEntries(i)[0]).toMatchObject({ id: block, count: 0 });
  });

  it('filters by tab and by every search word, ignoring case and accents', () => {
    const e = inventoryEntries(inv());
    expect(filterEntries(e, 'all').length).toBe(4);
    expect(filterEntries(e, 'food').map((x) => x.id)).toEqual([crop]);
    const name = e.find((x) => x.id === wood)!.name;
    expect(filterEntries(e, 'all', name.toUpperCase()).map((x) => x.id)).toContain(wood);
    expect(filterEntries(e, 'all', 'zzzz no such')).toEqual([]);
    expect(tabCounts(e)).toMatchObject({ all: 4, blocks: 1, food: 1, furniture: 1, other: 1, seeds: 0, clothes: 0 });
  });

  it('D21: the All tab puts the seeds apart after the rest, keeping the order inside each part; other tabs stay as they are', () => {
    const i = inv();
    i.materials[seed] = 3;
    i.hotbar = [seed, block, null, null, null, null];
    const e = inventoryEntries(i);
    expect(e[0]!.id).toBe(seed);
    const all = seedsApart(e, 'all');
    expect(all.map((x) => x.id)).toEqual([...e.filter((x) => x.tab !== 'seeds').map((x) => x.id), seed]);
    expect(all.length).toBe(e.length);
    expect(seedsApart(e, 'blocks').map((x) => x.id)).toEqual(e.map((x) => x.id));
  });

  it('D21: the last filter chip reads back; nothing or a strange word = All', () => {
    for (const t of INV_TABS) expect(parseTab(t)).toBe(t);
    expect(parseTab(null)).toBe('all');
    expect(parseTab('weapons')).toBe('all');
  });

  it('finds the first free hotbar slot', () => {
    expect(freeHotbarSlot(['a', null, 'b'])).toBe(1);
    expect(freeHotbarSlot(['a', 'b'])).toBeNull();
  });
});
