import { GEAR_PIECES, isMaterialId } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { anyItemIconUrl } from './itemCard.ts';
import { useFamilyIcons } from './itemIcon.ts';
import { itemFacts, itemLinks, itemName } from './itemLinks.ts';
import { starterTool, starterTools } from './starterTools.ts';

const ids = ['starter_rod', 'starter_sword', 'starter_pickaxe', 'starter_axe'];
const icons = ['copper_reel_rod', 'copper_sword', 'copper_pickaxe', 'copper_axe'];

it('shows only built-in tools for missing slots, including after a later upgrade', () => {
  useFamilyIcons(new Map(icons.map(id => [id, 'icons/' + id])));
  expect(starterTools([], false).map(t => t.icon)).toEqual(icons.map(id => 'icons/' + id));
  expect(starterTools(['leather_armor', 'bucket', 'steel_shovel'], false).map(t => t.id)).toEqual(ids);
  expect(starterTools(['steel_pickaxe', 'iron_sword'], false).map(t => t.id)).toEqual(['starter_rod', 'starter_axe']);
  expect(starterTools(['copper_reel_rod', 'copper_sword', 'copper_pickaxe', 'copper_axe'], false)).toEqual([]);
  // TOOLS 21 DEC: with tools required, a rod, pickaxe or axe row shows only while its basic tier is owned (the sword stays)
  expect(starterTools([], true).map(t => t.id)).toEqual(['starter_sword']);
  expect(starterTools(['basic_rod', 'basic_pickaxe', 'basic_axe'], true).map(t => t.id)).toEqual(ids);
  expect(starterTools(['basic_rod', 'copper_axe'], true).map(t => t.id)).toEqual(['starter_rod', 'starter_sword']);
  expect(starterTool('starter_shovel')).toBeUndefined();
});

it('shares starter artwork and facts with the card without granting any real items or prices', () => {
  useFamilyIcons(new Map(ids.map(id => [id, 'wood/' + id])));
  const tools = starterTools(['basic_rod', 'basic_pickaxe', 'basic_axe']);
  expect(tools.map(t => t.name)).toEqual(['Fishing rod', 'Starting sword', 'Basic pickaxe', 'Basic axe']);
  expect(tools.map(t => starterTool(t.id)?.slot)).toEqual(['rod', 'weapon', 'pickaxe', 'axe']);
  for (const { id, name, icon, title } of tools) {
    expect(icon).toBe('wood/' + id);
    expect(anyItemIconUrl(id)).toBe(icon);
    expect(itemName(id)).toBe(name);
    expect(itemFacts(id)).toEqual({ name, rank: 'common', value: null, line: title });
    expect(itemLinks(id)).toEqual({ madeFrom: [], usedIn: [], foundIn: [] });
    expect(isMaterialId(id)).toBe(false);
    expect(GEAR_PIECES.some(g => g.id === id)).toBe(false);
  }
});
