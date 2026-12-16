import { describe, expect, it } from 'vitest';
import { handTool, hotbarToolTaps } from './inventory3d.ts';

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

  it.each(['@can', '@bucket'])('uses %s on one tap without putting it away on the second', id => {
    const tap = hotbarToolTaps();
    expect(tap(id, 10)).toBe(true);
    expect(tap(id, 250)).toBe(false);
    expect(tap(id, 800)).toBe(true);
  });

  it('requires two consecutive taps on the same hand tool, including after an upgrade', () => {
    const tap = hotbarToolTaps();
    expect(tap('starter_rod', 0)).toBe(false);
    expect(tap('copper_reel_rod', 100)).toBe(false);
    expect(tap('copper_reel_rod', 480)).toBe(true);
    expect(tap('starter_axe', 600)).toBe(false);
    tap(null, 650);
    expect(tap('starter_axe', 700)).toBe(false);
    expect(tap('starter_axe', 1081)).toBe(false);
    expect(tap('starter_axe', 1170)).toBe(true);
  });
});
