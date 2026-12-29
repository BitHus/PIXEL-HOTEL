import { describe, expect, it } from 'vitest';
import { HAND_WEAPONS, type MaterialId } from '@pixel-hotel/shared';
import { toolCard, toolReadyText, toolReadyToast, toolWorksAt } from './toolCard.ts';

const stock = (have: Record<string, number>) => (id: MaterialId) => have[id] ?? 0;

describe('where a tool works', () => {
  it('the rod works at water places only, a sword everywhere', () => {
    expect(['lakeside', 'land'].every((s) => toolWorksAt('starter_rod', s as 'land'))).toBe(true);
    for (const spot of ['shop', 'hotel', 'town', 'cellar'] as const) expect(toolWorksAt('copper_reel_rod', spot)).toBe(false);
    expect(toolWorksAt('starter_sword', 'shop')).toBe(true);
  });
  it('no block tool goes in the hand in the tavern', () => {
    for (const id of ['starter_axe', 'steel_pickaxe', 'copper_shovel', 'bucket', 'watering_can']) expect(toolWorksAt(id, 'shop')).toBe(false);
    expect(toolWorksAt('starter_pickaxe', 'hotel')).toBe(true);
  });
  it('says what to do with it', () => {
    expect(toolReadyText('starter_axe', 'Basic axe', 'lakeside')).toContain('Tap a tree');
    expect(toolReadyText('starter_rod', 'Fishing rod', 'land')).toContain('Tap water');
    expect(toolReadyText('starter_axe', 'Basic axe', 'hotel')).toContain('matching block');
    // S27c-1: held where it does no work, the line says where it does.
    expect(toolReadyText('starter_axe', 'Basic axe', 'town')).toBe('Basic axe in hand. Use it in the park.');
    expect(toolReadyText('copper_shovel', 'Copper shovel', 'town')).toBe('Copper shovel in hand. Use it on your land.');
    expect(toolReadyText('starter_pickaxe', 'Basic pickaxe', 'town')).toBe('Basic pickaxe in hand. Use it in the mine.');
  });
  it('every weapon says the same line with its own picture', () => {
    for (const w of HAND_WEAPONS) expect(toolReadyToast(w, `${w.id}.png`, 'shop')).toEqual([{ name: w.name, rank: w.rank, icon: `${w.id}.png` }, ' in hand.']);
  });
});

describe('tool card', () => {
  it('shows the ladder and the next piece with what you have', () => {
    const c = toolCard('starter_pickaxe', ['basic_pickaxe'], stock({ copper_bar: 1 }))!;
    expect(c.tiers).toEqual([
      { name: 'Basic', owned: true }, { name: 'Copper', owned: false }, { name: 'Iron', owned: false }, { name: 'Steel', owned: false },
    ]);
    expect(c.next).toBe('Next: Copper pickaxe, 3 copper bars (you have 1). It breaks iron ore in 4 swings instead of 5.');
    expect(c.ready).toBeNull();
  });
  it('is ready with every bar in the bag', () => {
    expect(toolCard('iron_pickaxe', ['iron_pickaxe'], stock({ iron_bar: 5, copper_bar: 1 }))!.ready).toBeNull();
    expect(toolCard('iron_pickaxe', ['iron_pickaxe'], stock({ iron_bar: 5, copper_bar: 2 }))!.ready).toBe('steel_pickaxe');
  });
  it('a replaced tier still counts as owned; the top has no next', () => {
    const c = toolCard('steel_axe', ['steel_axe'], stock({}))!;
    expect(c.tiers.every((t) => t.owned)).toBe(true);
    expect(c.next).toContain('best');
  });
  it('a rod says what the next one gives; after the best rod its fittings follow', () => {
    expect(toolCard('starter_rod', ['basic_rod'], stock({}))!.next).toBe('Next: Copper-reel rod, 4 copper bars (you have 0). The line holds a hard pull 2.2 s instead of 1.8, and rare fish bite more often.');
    expect(toolCard('mithril_rod', ['mithril_rod'], stock({}))!.next).toContain('Next: Whisper line');
  });
  it('an empty slot points at the free one', () => {
    expect(toolCard('copper_axe', [], stock({}))!.next).toContain('free');
  });
  it('is only for tools with tiers', () => {
    for (const id of ['starter_sword', 'leather_armor', 'bucket', 'wood']) expect(toolCard(id, [], stock({}))).toBeNull();
  });
});
