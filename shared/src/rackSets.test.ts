// THE RACK SETS (28 Dec 2026): the Hunter's Lodge, the Old Armoury and the Alchemist's Corner. 24 pieces, only from orders at the Workshop.
import { describe, expect, it } from 'vitest';
import { bookEntries, bookProgress, sourceOf } from './book.ts';
import { craft, getRecipe, orderOpen, orderSet, RECIPES } from './crafting.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { ITEM_SETS, setFound } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { PACK_TYPES } from './packs.ts';
import { stallOfItem } from './square.ts';
import { trophyMembers, trophySets } from './trophies.ts';
import type { MaterialId } from './types.ts';
import { whereToFind } from './whereToFind.ts';

const SETS = ITEM_SETS.filter((s) => ['lodge', 'armoury', 'alchemy'].includes(s.id)); // the Bakehouse and the Velvet Parlour have their own tests
const ALL = SETS.flatMap((s) => s.pieces);
const cost = (id: string): number => Object.entries(getRecipe(id).inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);
/** Everything the orders of these pieces take, exactly. */
const paid = (ids: readonly string[]): GameState => {
  const s = createNewPlayer(undefined, 1_000);
  const bag: Record<string, number> = {};
  for (const id of ids) for (const [m, n] of Object.entries(getRecipe(id).inputs)) bag[m] = (bag[m] ?? 0) + n!;
  return { ...s, player: { ...s.player, materials: bag as GameState['player']['materials'] } };
};

describe('THE RACK SETS', () => {
  it('three sets of eight: mostly everyday things, one very rare and one showpiece each', () => {
    expect(new Set(ALL).size).toBe(24);
    for (const s of SETS) {
      const ranks = s.pieces.map((id) => getFurnitureType(id).rank);
      expect([ranks.filter((r) => r === 'common' || r === 'rare').length, ranks[6], ranks[7]], s.id).toEqual([6, 'ultra_rare', 'legendary']);
    }
  });

  it('modest: a piece is never worth more than its order takes, nor makes a room shine more than the Bakehouse does', () => {
    const top = { common: [2, 10], rare: [3, 30], ultra_rare: [5, 90], legendary: [10, 300] } as const;
    for (const id of ALL) {
      const t = getFurnitureType(id);
      for (const m of Object.keys(getRecipe(id).inputs)) expect(isMaterialId(m), `${id}: ${m}`).toBe(true);
      expect(t.baseValue, id).toBeLessThanOrEqual(cost(id));
      expect(t.appeal, id).toBeLessThanOrEqual(top[t.rank][0]);
      expect(t.baseValue, id).toBeLessThanOrEqual(top[t.rank][1]);
    }
  });

  it('is earned only: one order each, no stall, no pack, and every part of an order can be had', () => {
    const who = createNewPlayer(undefined, 1_000).player;
    for (const id of ALL) {
      expect([getFurnitureType(id).inCatalog, stallOfItem('furniture', id)], id).toEqual([false, null]);
      expect(JSON.stringify(PACK_TYPES)).not.toContain(id);
      expect(RECIPES.filter((r) => r.makes === id), id).toHaveLength(1);
      for (const m of Object.keys(getRecipe(id).inputs)) expect(whereToFind(m, who), `${id}: ${m}`).not.toBeNull();
    }
  });

  it('the last piece opens with the seven others of its OWN set; an order takes exactly its parts and no money', () => {
    for (const set of SETS) {
      const last = set.pieces[7]!;
      let s = paid([...set.pieces]);
      expect(orderSet(getRecipe(last))).toBe(set);
      const purse = s.player.wallet;
      for (const id of set.pieces.slice(0, 7)) {
        expect([orderOpen(getRecipe(last), s.player.seen), craft(getRecipe(last), s, 2_000)], id).toEqual([false, null]);
        s = craft(getRecipe(id), s, 2_000)!;
      }
      s = craft(getRecipe(last), s, 3_000)!;
      expect(setFound(set, s.player.seen)).toBe(8);
      expect(s.player.wallet).toEqual(purse);
      expect(Object.values(s.player.materials).every((n) => !n)).toBe(true);
      for (const other of SETS.filter((x) => x !== set)) expect(orderOpen(getRecipe(other.pieces[7]!), s.player.seen)).toBe(false);
    }
  });

  it('never moves the percent of the Book or an older trophy set, and says how to get it', () => {
    const s = paid(['lodge_mug']);
    const n = craft(getRecipe('lodge_mug'), s, 2_000)!;
    expect(bookEntries('furniture').filter((e) => ALL.includes(e.id))).toHaveLength(24);
    expect(bookProgress(n.player.seen, 'furniture')).toEqual(bookProgress(s.player.seen, 'furniture'));
    for (const set of trophySets()) for (const id of ALL) expect(trophyMembers(set), set.id).not.toContain(id);
    expect(sourceOf('lodge_mug')).toBe('Order at the Workshop');
    expect(whereToFind('alchemy_egg', s.player)).toBe("Make it in the Workshop, Carpentry tab. The order opens with 7 other pieces of the Alchemist's Corner.");
  });
});
