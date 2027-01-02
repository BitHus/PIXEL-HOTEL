import { createNewPlayer, wieldWeapon, type GearId } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { barTakesHand, canAddShortcut, handTool, holdableTool, hotbarToolTaps, shownTools, slotToGive, toolNow } from './inventory3d.ts';

describe('tools in hand', () => {
  it.each([
    ['starter_rod', 'copper_reel_rod', 'rod', false],
    ['starter_sword', 'copper_sword', 'sword', false],
    ['starter_pickaxe', 'copper_pickaxe', 'pickaxe', true],
    ['starter_axe', 'copper_axe', 'axe', true],
  ] as const)('uses the same model and Punch setting for %s and its upgrade', (starter, upgrade, model, punch) => {
    expect(handTool(starter)).toEqual({ model, punch });
    expect(handTool(upgrade)).toEqual(handTool(starter));
  });

  it('only offers a shovel once forged, and leaves automatic armour alone', () => {
    expect(handTool('starter_shovel')).toBeNull();
    expect(handTool('copper_shovel')).toEqual({ model: 'shovel', punch: true });
    expect(handTool('leather_armor')).toBeNull();
  });

  it('every tool with a hand model is taken by a bar tap; armour keeps its card (S27c-1)', () => {
    for (const id of ['starter_rod', 'starter_axe', 'starter_pickaxe', 'starter_sword', 'copper_shovel', 'bucket']) expect(holdableTool(id)).toBe(true);
    expect(holdableTool('leather_armor')).toBe(false);
  });

  it('hides the retired tool from old saves while keeping the bucket', () => {
    const gear = ['watering_can', 'bucket'] as GearId[];
    expect(shownTools(gear).map(g => g.id)).toEqual(['bucket']);
    expect(holdableTool('watering_can')).toBe(false);
  });

  it('uses the bucket on one tap without putting it away on the second', () => {
    const id = '@bucket';
    const tap = hotbarToolTaps();
    expect(tap(id, 10)).toBe(true);
    expect(tap(id, 250)).toBe(false);
    expect(tap(id, 800)).toBe(true);
  });

  it('one tap takes a tool or puts it away; the second tap of a quick pair does not undo it', () => {
    const tap = hotbarToolTaps();
    expect(tap('starter_rod', 0)).toBe(true);
    expect(tap('starter_rod', 200)).toBe(false);
    expect(tap('starter_rod', 900)).toBe(true);
    expect(tap('starter_axe', 1000)).toBe(true);
    expect(tap(null, 1050)).toBe(false);
    expect(tap('starter_axe', 1100)).toBe(true);
  });
});

describe('the hand stays (owner 27 Dec)', () => {
  it('Hold rod adds a shortcut only if there is room beside the existing weapons and tools', () => {
    const bar = ['dirt', 'boar_spear', 'starter_axe', 'iron_sword', 'starter_sword', 'starter_pickaxe'].map(id => ({ id }));
    expect(canAddShortcut(bar, 'starter_rod')).toBe(false);
    const withGap = [null, ...bar.slice(1)];
    expect(canAddShortcut(withGap, 'starter_rod')).toBe(true);
    expect(canAddShortcut(withGap, 'starter_axe')).toBe(false);
  });

  it('a stack that lands on the bar only fills an empty hand; a double tap always takes it', () => {
    expect(barTakesHand(false, null, null)).toBe(true);
    expect(barTakesHand(false, 'starter_axe', null)).toBe(false);
    expect(barTakesHand(false, null, 'dirt')).toBe(false);
    expect(barTakesHand(true, 'starter_axe', null)).toBe(true);
  });

  it('a full bar never pushes off what is in the hand', () => {
    expect(slotToGive(['dirt', 'stone', 'turnip_seed'], 'turnip_seed')).toBe(1);
    expect(slotToGive(['dirt', 'stone', 'turnip_seed'], null)).toBe(2);
    expect(slotToGive([null, 'dirt'], 'dirt')).toBeNull();
  });

  it('a newly forged tool takes over from the one in the hand', () => {
    const rows = [{ id: 'copper_axe', kind: 'tool' }, { id: 'starter_pickaxe', kind: 'tool' }];
    expect(toolNow('starter_axe', rows)).toBe('copper_axe');
    expect(toolNow('starter_pickaxe', rows)).toBe('starter_pickaxe');
    expect(toolNow('starter_rod', rows)).toBe('starter_rod');
  });
});

describe('an old save with several swords', () => {
  it('shows only the sword that wieldWeapon takes, and an old shortcut moves to it', () => {
    const base = createNewPlayer(undefined, 1_000);
    const gear: GearId[] = ['copper_sword', 'iron_sword', 'copper_axe', 'boar_spear'];
    const state = { ...base, player: { ...base.player, gear } };
    const rows = shownTools(gear).map((g) => ({ id: g.id, kind: 'tool' }));
    expect(rows.map((r) => r.id)).toEqual(expect.arrayContaining(['iron_sword', 'copper_axe']));
    expect(rows).toHaveLength(2);
    expect(wieldWeapon(state, 'iron_sword')).not.toBeNull();
    expect(wieldWeapon(state, 'copper_sword')).toBeNull();
    expect(toolNow('copper_sword', rows)).toBe('iron_sword');
  });
});
