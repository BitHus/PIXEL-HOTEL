// THE OLD BAKEHOUSE (28 Dec 2026): the first item set. Eight pieces from kitchen orders, never for sale; the set opens two extras and the bread oven.
import { describe, expect, it } from 'vitest';
import { bookEntries, bookProgress, sourceOf } from './book.ts';
import { canCraft, craft, getRecipe, orderOpen, orderSet, RECIPES, recipeQty, recipesAt } from './crafting.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { howToGet } from './howToGet.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { BAKEHOUSE_PIECES, bakehouseFound, ITEM_SETS } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { PACK_TYPES } from './packs.ts';
import { stallOfItem } from './square.ts';
import { trophyMembers, trophySets } from './trophies.ts';
import type { MaterialId } from './types.ts';
import { whereToFind } from './whereToFind.ts';

const rich = (n = 200): GameState => {
  const s = createNewPlayer(undefined, 1_000);
  const bag = Object.fromEntries(['flour', 'bread', 'sukerbole', 'planks', 'glass'].map((id) => [id, n]));
  return { ...s, player: { ...s.player, materials: { ...s.player.materials, ...bag } } };
};
const make = (s: GameState, ids: readonly string[]): GameState => ids.reduce((a, id) => craft(getRecipe(id), a, 2_000)!, s);
const OVEN = 'bakehouse_oven';
const ORDERS = recipesAt('order').filter((r) => orderSet(r) === ITEM_SETS[0]);

describe('THE OLD BAKEHOUSE', () => {
  it('eight pieces with their ranks and places, each from one order of things that exist, worth no more than they take', () => {
    expect(BAKEHOUSE_PIECES.map((id) => getFurnitureType(id).rank)).toEqual(['common', 'common', 'common', 'common', 'rare', 'rare', 'ultra_rare', 'legendary']);
    expect(BAKEHOUSE_PIECES.filter((id) => getFurnitureType(id).onSurface)).toEqual(['bakehouse_board', 'bakehouse_loaf', 'bakehouse_crock']);
    expect(BAKEHOUSE_PIECES.filter((id) => getFurnitureType(id).wall)).toEqual(['bakehouse_peels']);
    expect(ORDERS.filter((r) => r.makesKind === 'furniture').map((r) => r.makes)).toEqual(BAKEHOUSE_PIECES);
    for (const r of ORDERS) {
      for (const id of Object.keys(r.inputs)) expect(isMaterialId(id), id).toBe(true);
      const cost = Object.entries(r.inputs).reduce((a, [id, n]) => a + getMaterialType(id as MaterialId).baseValue * (n ?? 0), 0);
      if (r.makesKind === 'furniture') expect(getFurnitureType(r.makes).baseValue, r.id).toBeLessThanOrEqual(cost);
      if (r.makesKind === 'material') expect(getMaterialType(r.makes as MaterialId).baseValue * recipeQty(r), r.id).toBeLessThanOrEqual(cost);
    }
  });

  it('is earned only: no stall, no pack', () => {
    for (const id of BAKEHOUSE_PIECES) {
      expect([getFurnitureType(id).inCatalog, stallOfItem('furniture', id)], id).toEqual([false, null]);
      expect(JSON.stringify(PACK_TYPES)).not.toContain(id);
      expect(RECIPES.filter((r) => r.makes === id), id).toHaveLength(1);
    }
  });

  it('an order takes exactly its baking through the ledger, no money', () => {
    const s = rich();
    const n = make(s, ['bakehouse_chest']);
    expect(n.player.wallet).toEqual(s.player.wallet);
    expect([n.player.materials.bread, n.player.materials.flour, n.player.materials.planks]).toEqual([196, 196, 196]);
    expect(n.items.filter((i) => i.typeId === 'bakehouse_chest')).toHaveLength(1);
    expect(craft(getRecipe('bakehouse_chest'), createNewPlayer(undefined, 1_000), 2_000)).toBeNull();
  });

  it('copies never count: 2 pieces open white dye from flour, 4 the wall, the other 7 open the oven', () => {
    let s = make(rich(), ['bakehouse_loaf', 'bakehouse_loaf', 'bakehouse_loaf']);
    expect(bakehouseFound(s.player.seen)).toBe(1);
    expect(canCraft(getRecipe('flour_white_dye'), s)).toBe(false);
    s = make(s, ['bakehouse_sack']);
    const dyed = craft(getRecipe('flour_white_dye'), s, 2_500)!;
    expect(dyed.player.materials.white_dye).toBe(1);
    expect(craft(getRecipe('bakery_check'), dyed, 2_500)).toBeNull();
    s = make(dyed, ['bakehouse_chest', 'bakehouse_crock']);
    s = craft(getRecipe('bakery_check'), s, 2_600)!;
    expect(s.player.unlockedStyles).toContain('wall:bakery_check');
    s = make(s, ['bakehouse_peels', 'bakehouse_board']);
    expect([orderOpen(getRecipe(OVEN), s.player.seen), craft(getRecipe(OVEN), s, 2_700)]).toEqual([false, null]);
    s = make(s, ['bakehouse_trough', OVEN]);
    expect(bakehouseFound(s.player.seen)).toBe(8);
    expect(canCraft(getRecipe(OVEN), s)).toBe(true); // a second one for another room
  });

  it('never moves the percent of the Book or an older trophy set, and says how to get it', () => {
    const s = rich();
    const n = make(s, ['bakehouse_loaf']);
    expect(bookEntries('furniture').filter((e) => BAKEHOUSE_PIECES.includes(e.id))).toHaveLength(8);
    expect(bookProgress(n.player.seen, 'furniture')).toEqual(bookProgress(s.player.seen, 'furniture'));
    for (const set of trophySets()) for (const id of BAKEHOUSE_PIECES) expect(trophyMembers(set), set.id).not.toContain(id);
    expect(sourceOf('bakehouse_loaf')).toBe('Kitchen order at the Workshop');
    expect(howToGet('bakehouse_loaf')).toBe('Make it in the Workshop');
    expect(whereToFind(OVEN, s.player)).toBe('Make it in the Workshop, Carpentry tab. The order opens with 7 other pieces of the Old Bakehouse.');
  });
});
