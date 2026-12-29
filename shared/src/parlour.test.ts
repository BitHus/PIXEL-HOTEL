// THE VELVET PARLOUR (28 Dec 2026): the rich red set beside the plain tavern furniture. Eight pieces from Workshop orders, never for sale, clearly dearer.
import { describe, expect, it } from 'vitest';
import { bookEntries, bookProgress, sourceOf } from './book.ts';
import { canCraft, craft, getRecipe, orderSet, RECIPES, recipesAt } from './crafting.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { toggleUseText } from './itemUse.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { ITEM_SETS, itemSetOf, PARLOUR_PIECES, setFound } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { PACK_TYPES } from './packs.ts';
import { stallOfItem } from './square.ts';
import { trophyMembers, trophySets } from './trophies.ts';
import type { MaterialId } from './types.ts';
import { whereToFind } from './whereToFind.ts';

const SET = ITEM_SETS.find((s) => s.id === 'parlour')!;
const SEAT = 'parlour_high_seat';
const costOf = (id: string): number => Object.entries(getRecipe(id).inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);
const rich = (): GameState => applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', materials: { planks: 200, cloth: 200, red_dye: 60, copper_bar: 60, gold_bar: 60, gold_nugget: 10 } }, 1_500)!;
const make = (s: GameState, ids: readonly string[]): GameState => ids.reduce((a, id) => craft(getRecipe(id), a, 2_000)!, s);

describe('THE VELVET PARLOUR', () => {
  it('eight pieces, each from one order of things that exist, worth no more than they take', () => {
    expect(PARLOUR_PIECES.map((id) => getFurnitureType(id).rank)).toEqual(['rare', 'rare', 'rare', 'rare', 'rare', 'ultra_rare', 'ultra_rare', 'legendary']);
    expect(recipesAt('order').filter((r) => orderSet(r) === SET).map((r) => r.makes)).toEqual(PARLOUR_PIECES);
    for (const id of PARLOUR_PIECES) {
      for (const m of Object.keys(getRecipe(id).inputs)) expect(isMaterialId(m), m).toBe(true);
      expect(getFurnitureType(id).baseValue, id).toBeLessThanOrEqual(costOf(id));
    }
  });

  it('costs at least seven times its plain twin, and stands, seats and serves just like it', () => {
    for (const [id, twin] of [['parlour_stool', 'bar_stool'], ['parlour_chair', 'chair'], ['parlour_rug', 'rug'], ['parlour_bench', 'bench'], ['parlour_table', 'table'], ['parlour_settle', 'sofa']] as const) {
      const [a, b] = [getFurnitureType(id), getFurnitureType(twin)];
      expect(costOf(id) / b.baseValue, id).toBeGreaterThanOrEqual(7);
      expect([a.w, a.d, a.surface, a.blocks, a.seats.length, a.facings], id).toEqual([b.w, b.d, b.surface, b.blocks, b.seats.length, b.facings]);
    }
  });

  it('is earned only: no stall, no pack, no money', () => {
    for (const id of PARLOUR_PIECES) {
      expect([getFurnitureType(id).inCatalog, stallOfItem('furniture', id)], id).toEqual([false, null]);
      expect(JSON.stringify(PACK_TYPES)).not.toContain(id);
      expect(RECIPES.filter((r) => r.makes === id), id).toHaveLength(1);
    }
    const s = rich();
    const n = make(s, ['parlour_chair']);
    expect(n.player.wallet).toEqual(s.player.wallet);
    expect(craft(getRecipe('parlour_chair'), createNewPlayer(undefined, 1_000), 2_000)).toBeNull();
  });

  it('the high seat opens with the other seven; copies never count, nor does another set', () => {
    let s = make(rich(), ['parlour_chair', 'parlour_chair', 'parlour_stool', 'parlour_rug', 'parlour_bench', 'parlour_table', 'parlour_settle']);
    expect(setFound(SET, s.player.seen)).toBe(6);
    expect([canCraft(getRecipe(SEAT), s), craft(getRecipe(SEAT), s, 2_500)]).toEqual([false, null]);
    s = make(s, ['parlour_candelabrum', SEAT]);
    expect(setFound(SET, s.player.seen)).toBe(8);
    expect(setFound(ITEM_SETS[0]!, s.player.seen)).toBe(0);
  });

  it('never moves the percent of the Book or an older trophy set, and says how to get it', () => {
    const s = rich();
    expect(bookEntries('furniture').filter((e) => itemSetOf(e.id) === SET)).toHaveLength(8);
    expect(bookProgress(make(s, ['parlour_rug']).player.seen, 'furniture')).toEqual(bookProgress(s.player.seen, 'furniture'));
    for (const t of trophySets()) for (const id of PARLOUR_PIECES) expect(trophyMembers(t), t.id).not.toContain(id);
    expect(sourceOf('parlour_rug')).toBe('Order at the Workshop');
    expect(whereToFind(SEAT, s.player)).toBe('Make it in the Workshop, Carpentry tab. The order opens with 7 other pieces of the Velvet Parlour.');
    expect(toggleUseText(getFurnitureType('parlour_candelabrum').name, true)).toBe('You light the gilt standing candelabrum.');
  });
});
