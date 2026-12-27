import { afterEach, describe, expect, it } from 'vitest';
import { MATERIAL_TYPES, RARE_FINDS, RECIPE_PAGES, createNewPlayer, getMaterialType, setRecipesOn, type MaterialId } from '@pixel-hotel/shared';
import { findUse, isFirstFind, tellOnce } from './findUse.ts';
import { itemLinks, itemName } from './itemLinks.ts';

const p = createNewPlayer(undefined, 0).player;

describe('findUse (R21-LOOP-3)', () => {
  afterEach(() => setRecipesOn());
  it('names the first thing a find makes', () => {
    expect(findUse('copper_ore', p)).toBe('for Copper bar');
    expect(findUse('wheat', p)).toBe('for Flour');
    expect(findUse('dirt_seed', p)).toBe('grows into Dirt block');
    for (const r of RARE_FINDS) expect(findUse(r.find, p)).toBe(`for ${itemName(r.piece)}`);
  });
  it('says to show or for building when nothing uses it, and nothing for a dish, a ticket or furniture', () => {
    expect(findUse('old_king_barbel', p)).toBe('to show');
    expect(findUse('wicker', p)).toBe('for building');
    for (const id of ['bread', 'root_ale', 'carnival_ticket', 'table', 'nonsense']) expect(findUse(id, p), id).toBeNull();
  });
  it('every seed, crop, block, fish and fished-up thing has a line that fits on a phone', () => {
    for (const m of MATERIAL_TYPES) {
      const { group, name } = getMaterialType(m.id as MaterialId);
      if (group === 'material' || group === 'food' || group === 'drink') continue;
      const use = findUse(m.id, p);
      expect(use, m.id).toBeTruthy();
      expect(`${name}: ${use}.`.length, m.id).toBeLessThanOrEqual(72);
    }
  });
  it('never names a dish the player has not learned, nor a splice not found', () => {
    setRecipesOn(true);
    const knowsNone = { ...p, recipes: [] };
    const locked = new Set(RECIPE_PAGES.filter((r) => r.way !== 'start').map((r) => `for ${itemName(r.id)}`));
    expect(findUse('sugar', knowsNone)).toBe('for a recipe you can still learn');
    for (const m of MATERIAL_TYPES) {
      const use = findUse(m.id, knowsNone);
      if (use) expect(locked.has(use), `${m.id} ${use}`).toBe(false);
      for (const l of itemLinks(m.id).usedIn) if (l.discovery) expect(use, m.id).not.toBe(`for ${l.text}`);
    }
  });
  it('speaks once per kind, and only for a thing that is new', () => {
    expect(tellOnce('test_id')).toBe(true);
    expect(tellOnce('test_id')).toBe(false);
    expect(isFirstFind(undefined, 50_000)).toBe(true);
    expect(isFirstFind({ firstSeenAt: 49_000 }, 50_000)).toBe(true);
    expect(isFirstFind({ firstSeenAt: 1_000 }, 50_000)).toBe(false);
  });
});
