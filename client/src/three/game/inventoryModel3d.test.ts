import { describe, expect, it } from 'vitest';
import { CLOTHING, FURNITURE_TYPES, MATERIAL_TYPES, baitOffers, emptyBag, type Inventory, type MaterialId } from '@pixel-hotel/shared';
import { bagGrid, ownedBlockKits, filterEntries, freeHotbarSlot, INV_TABS, inventoryEntries, inventorySections, materialTab, parseTab, groupBagEntries, tabCounts } from './inventoryModel3d.ts';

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
  it('shows every kind there is, far past the first 36 slots (owner 24 Dec)', () => {
    const all = MATERIAL_TYPES.map(m => m.id);
    const i = { ...inv(), materials: Object.fromEntries(all.map(id => [id, 1])) as Inventory['materials'], hotbar: Array(6).fill(null) };
    i.bag = { ...i.bag, materials: all };
    const shown = bagGrid(inventoryEntries(i)).map(e => e.id);
    expect(shown).toHaveLength(all.length + 1); // + the chair
    expect(new Set(shown)).toEqual(new Set([...all, chair]));
  });

  it('filters owned blocks for a bridge or cabin without changing stacks, slots, search or tab counts', () => {
    const i = inv();
    i.hotbar = ['dock_planks', 'rope_post', 'lantern_block', 'slate_roof', 'landing_stairs', 'dirt'];
    const extra = ['roof_tiles', 'wood_shingles', 'oak_stairs', 'plank_stairs', 'glass'] as const;
    extra.forEach((id, index) => { i.bag.materials[index] = id; });
    for (const id of [...i.hotbar, ...extra]) if (id) i.materials[id as MaterialId] = 3;
    const entries = inventoryEntries(i);
    const all = tabCounts(entries);
    expect(ownedBlockKits(entries)).toEqual(['Bridge', 'Cabin']);
    const bridge = filterEntries(entries, 'blocks', '', 'Bridge');
    expect(bridge.map(e => e.id)).toEqual(['dock_planks', 'rope_post', 'lantern_block', 'landing_stairs', 'oak_stairs', 'plank_stairs']);
    expect(bridge[0]).toMatchObject({ hotbar: 0, count: 3 });
    expect(filterEntries(entries, 'blocks', 'ROpe post', 'Bridge')).toEqual([entries[1]]);
    expect(filterEntries(entries, 'blocks', 'rope', 'Cabin')).toEqual([]);
    expect(filterEntries(entries, 'blocks', '', 'Cabin').map(e => e.id)).toEqual(['lantern_block', 'slate_roof', 'landing_stairs', ...extra]);
    expect(filterEntries(entries, 'all', '', 'Cabin')).toEqual(entries);
    expect(tabCounts(entries)).toEqual(all);
  });

  it('hides presets as their last matching stack is used', () => {
    const i = inv();
    i.hotbar = ['dirt', 'rope_post', 'wood_shingles', null, null, null];
    Object.assign(i.materials, { dirt: 3, rope_post: 0, wood_shingles: 1 });
    expect(ownedBlockKits(inventoryEntries(i))).toEqual(['Cabin']);
    i.materials.wood_shingles = 0;
    expect(ownedBlockKits(inventoryEntries(i))).toEqual([]);
  });

  it('shows the fishing offers as a searchable view of the same Food stacks', () => {
    const i = inv();
    i.hotbar = ['grilled_perch', 'turnip_seed', 'potato_stew', 'root_ale', 'leek_broth', 'pickled_beets'];
    i.bag.materials[3] = 'roasted_turnip';
    Object.assign(i.materials, { grilled_perch: 1, turnip_seed: 2, potato_stew: 4, root_ale: 1, leek_broth: 3, pickled_beets: 1, roasted_turnip: 5 });
    const entries = inventoryEntries(i);
    const bait = filterEntries(entries, 'bait');
    expect(bait.map(e => e.id).sort()).toEqual(baitOffers(i.materials).map(o => o.dish).sort());
    expect(tabCounts(entries)).toMatchObject({ all: 10, food: 7, seeds: 1, bait: 4 });
    expect(filterEntries(entries, 'bait', 'turn ROAST')).toEqual([expect.objectContaining({ id: 'roasted_turnip', count: 5 })]);
    expect(filterEntries(entries, 'bait', 'potato')).toEqual([]);
    expect(filterEntries(entries, 'seeds').map(e => e.id)).toEqual(['turnip_seed']);
    expect(inventorySections(bait, 'bait')).toEqual([{ label: 'Bait', entries: bait }]);
    const all = inventorySections(entries, 'all').flatMap(s => s.entries);
    for (const stack of bait) {
      expect(filterEntries(entries, 'food')).toContain(stack);
      expect(all.filter(e => e.id === stack.id)).toEqual([stack]);
    }
    i.materials.grilled_perch = 0;
    expect(tabCounts(inventoryEntries(i))).toMatchObject({ all: 9, food: 6, bait: 3 });
    expect(tabCounts(inventoryEntries(inv())).bait).toBe(0);
    expect(inventorySections([], 'bait')).toEqual([]);
  });

  it('sorts materials into tabs by group', () => {
    expect(materialTab(block)).toBe('blocks');
    expect(materialTab(seed)).toBe('seeds');
    expect(materialTab(crop)).toBe('food');
    expect(materialTab(wood)).toBe('other');
  });

  it('lists the hotbar first, then the bag in slot order, then all owned clothing', () => {
    const cloth = CLOTHING[0]!;
    const e = inventoryEntries(inv(), { [cloth.id]: 2, nothing_like_this: 3 });
    expect(e.map((x) => x.id)).toEqual([block, chair, wood, crop, cloth.id]);
    expect(e[0]).toMatchObject({ hotbar: 0, bagSlot: null, count: 7, tab: 'blocks' });
    expect(e[1]).toMatchObject({ kind: 'furniture', count: 1, bagSlot: { area: 'furniture', index: 3 } });
    expect(e[4]).toMatchObject({ kind: 'clothes', tab: 'clothes', count: 2 });
  });

  it('hides depleted material and furniture stacks even when the hotbar still has their ids', () => {
    const i = inv();
    i.materials[block] = 0;
    i.hotbar[1] = chair;
    i.furniture.length = 0;
    expect(inventoryEntries(i).map(e => e.id)).toEqual([wood, crop]);
  });

  it('includes single clothing pieces, tools and positive potion stock without bag or hotbar slots', () => {
    const tool = { id: 'watering_can', name: 'Watering can', icon: 'can.png', title: 'Water a young plant' };
    const entries = inventoryEntries(inv(), { lute: 1, apron: 0 }, [tool], 2);
    expect(tabCounts(entries)).toMatchObject({ all: 7, clothes: 1, tools: 1, food: 2 });
    expect(filterEntries(entries, 'tools', 'water')[0]).toMatchObject({
      id: tool.id, kind: 'tool', icon: tool.icon, description: tool.title, count: 1, hotbar: null, bagSlot: null,
    });
    expect(entries.at(-1)).toMatchObject({ id: 'health_potion', kind: 'potion', count: 2, tab: 'food', hotbar: null, bagSlot: null });
    expect(inventoryEntries(inv(), {}, [], 0).some(e => e.kind === 'potion')).toBe(false);
  });

  it('keeps sorted stacks within seed families and clothing slots in All and in their own tabs', () => {
    const i = inv();
    i.hotbar = ['dirt_seed', 'potato_seed', block, 'turnip_seed', 'hurdy_gurdy_seed', null];
    Object.assign(i.materials, { dirt_seed: 1, potato_seed: 1, turnip_seed: 1, hurdy_gurdy_seed: 1 });
    const entries = inventoryEntries(i, { lute: 1, tunic: 2, straw_hat: 1, apron: 1 });
    const all = inventorySections(entries, 'all');
    expect(all.flatMap(s => s.entries.map(e => e.id)).sort()).toEqual(entries.map(e => e.id).sort());
    for (const tab of ['seeds', 'clothes'] as const) {
      const groups = inventorySections(filterEntries(entries, tab), tab);
      expect(groups).toEqual(all.filter(s => s.entries[0]!.tab === tab));
      expect(groups.map(s => s.entries.map(e => e.id))).toEqual(tab === 'seeds'
        ? [['potato_seed', 'turnip_seed'], ['hurdy_gurdy_seed'], ['dirt_seed']]
        : [['lute'], ['tunic'], ['straw_hat'], ['apron']]);
    }
    expect(all.at(-1)?.label).toBe('Blocks');
    expect(inventorySections([], 'all')).toEqual([]);
  });

  it('separates catches, drinks, dishes and materials without reordering a group', () => {
    const i = inv();
    i.hotbar = ['mudfin', 'root_ale', 'message_bottle', 'eel_pie', 'copper_ore', 'iron_bar'];
    for (const id of i.hotbar) if (id) i.materials[id as MaterialId] = 1;
    const groups = inventorySections(inventoryEntries(i), 'all');
    expect(groups.map(g => g.label)).toEqual(expect.arrayContaining(['Fish', 'Drinks', 'Dishes', 'Crops', 'Flotsam', 'Materials']));
    expect(groups.find(g => g.label === 'Ores, bars & gems')?.entries.map(e => e.id)).toEqual(['copper_ore', 'iron_bar']);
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

  it('keeps the input order within each of the four bag groups without moving hotbar slots', () => {
    const i = inv();
    i.hotbar = ['stone', 'mudfin', 'hurdy_gurdy_seed', 'turnip_seed', 'stone_seed', 'root_ale'];
    for (const id of i.hotbar) if (id) i.materials[id as MaterialId] = 1;
    const tools = ['watering_can', 'iron_sword'].map(id => ({ id, name: id, title: id, icon: id }));
    const before = structuredClone(i);
    const entries = Object.freeze(inventoryEntries(i, { lute: 1 }, tools));
    const grouped = groupBagEntries(entries);
    expect(grouped.map(e => e.id)).toEqual([
      'watering_can', 'iron_sword', 'mudfin', 'turnip_seed', 'root_ale', crop,
      'hurdy_gurdy_seed', chair, wood, 'lute', 'stone', 'stone_seed',
    ]);
    expect(bagGrid(entries)).toEqual(grouped);
    expect(inventorySections(entries, 'all').flatMap(section => section.entries)).toEqual(grouped);
    expect(grouped.filter(e => e.hotbar !== null).map(e => e.hotbar)).toEqual([1, 3, 5, 2, 0, 4]);
    expect(i).toEqual(before);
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

it('puts blocks and block seeds last in slot order and keeps all other stacks, slots and search intact', () => {
  const i = inv();
  i.hotbar = ['stone', 'turnip_seed', 'dirt_seed', 'dirt', 'stone_seed', null];
  Object.assign(i.materials, { stone: 3, dirt: 4, dirt_seed: 5, stone_seed: 6, turnip_seed: 7 });
  const entries = inventoryEntries(i);
  const items = bagGrid(entries);
  expect(items.slice(-4).map(e => e.id)).toEqual(['stone', 'dirt_seed', 'dirt', 'stone_seed']);
  expect(items.map(e => e.id).sort()).toEqual(entries.map(e => e.id).sort());
  expect(bagGrid(entries, 'Dirt').map(e => e.hotbar)).toEqual([2, 3]);
});
