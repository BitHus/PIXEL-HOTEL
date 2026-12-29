// THE COLOUR SETS (29 Dec 2026): smithy, seafarer, lord's table, lamplighter, wizard, ruins. 36 pieces, only from orders at the Workshop.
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

const SETS = ITEM_SETS.filter((s) => ['smithy', 'sea', 'lord', 'lamps', 'wizard', 'ruin'].includes(s.id));
const RANKS = ['common', 'rare', 'ultra_rare', 'legendary'];
const ALL = SETS.flatMap((s) => s.pieces);
const cost = (id: string): number => Object.entries(getRecipe(id).inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);
const paid = (ids: readonly string[]): GameState => {
  const s = createNewPlayer(undefined, 1_000);
  const bag: Record<string, number> = {};
  for (const id of ids) for (const [m, n] of Object.entries(getRecipe(id).inputs)) bag[m] = (bag[m] ?? 0) + n!;
  return { ...s, player: { ...s.player, materials: bag as GameState['player']['materials'] } };
};

describe('THE COLOUR SETS', () => {
  it('six sets of six, mostly everyday things: 22 common, 9 rare, 4 ultra rare and ONE legendary; the finest piece of a set comes last', () => {
    expect([SETS.length, new Set(ALL).size]).toEqual([6, 36]);
    const of = (rank: string): string[] => ALL.filter((id) => getFurnitureType(id).rank === rank);
    expect(RANKS.map((r) => of(r).length)).toEqual([22, 9, 4, 1]);
    expect(of('legendary')).toEqual(['ruin_crystal']);
    for (const s of SETS) {
      const steps = s.pieces.map((id) => RANKS.indexOf(getFurnitureType(id).rank));
      expect(steps, s.id).toEqual([...steps].sort((x, y) => x - y));
      expect(steps.slice(0, 3), s.id).toEqual([0, 0, 0]);
    }
  });

  it('modest: worth no more than its order takes, no shinier than the rack sets, and a rarer piece costs more', () => {
    const top = { common: [2, 10], rare: [3, 30], ultra_rare: [5, 90], legendary: [10, 300] } as const;
    // Over all six sets: the dearest piece of a rank still costs less than the cheapest of the next.
    const price = RANKS.map((r) => ALL.filter((id) => getFurnitureType(id).rank === r).map(cost));
    for (const [i, p] of price.slice(1).entries()) expect(Math.max(...price[i]!), RANKS[i + 1]).toBeLessThan(Math.min(...p));
    for (const s of SETS) expect(cost(s.pieces[5]!), s.id).toBe(Math.max(...s.pieces.map(cost)));
    for (const id of ALL) {
      const t = getFurnitureType(id);
      for (const m of Object.keys(getRecipe(id).inputs)) expect(isMaterialId(m), `${id}: ${m}`).toBe(true);
      expect(t.baseValue, id).toBeLessThanOrEqual(Math.min(cost(id), top[t.rank][1]));
      expect(t.appeal, id).toBeLessThanOrEqual(top[t.rank][0]);
    }
  });

  it('is earned only: one order each, no stall, no pack, and every part of an order can be had', () => {
    const who = createNewPlayer(undefined, 1_000).player;
    for (const id of ALL) {
      expect([getFurnitureType(id).inCatalog, stallOfItem('furniture', id)], id).toEqual([false, null]);
      expect(JSON.stringify(PACK_TYPES)).not.toContain(`"${id}"`);
      expect(RECIPES.filter((r) => r.makes === id), id).toHaveLength(1);
      for (const m of Object.keys(getRecipe(id).inputs)) expect(whereToFind(m, who), `${id}: ${m}`).not.toBeNull();
    }
  });

  it('the showpiece opens with the five others of its OWN set; an order takes exactly its parts and no money', () => {
    for (const set of SETS) {
      const last = set.pieces[5]!;
      let s = paid([...set.pieces]);
      expect(orderSet(getRecipe(last))).toBe(set);
      const purse = s.player.wallet;
      for (const id of set.pieces.slice(0, 5)) {
        expect([orderOpen(getRecipe(last), s.player.seen), craft(getRecipe(last), s, 2_000)], id).toEqual([false, null]);
        s = craft(getRecipe(id), s, 2_000)!;
      }
      s = craft(getRecipe(last), s, 3_000)!;
      expect(setFound(set, s.player.seen)).toBe(6);
      expect(s.player.wallet).toEqual(purse);
      expect(Object.values(s.player.materials).every((n) => !n)).toBe(true);
    }
  });

  it('never moves the percent of the Book or an older trophy set, and says how to get it', () => {
    const s = paid(['sea_shell']);
    const n = craft(getRecipe('sea_shell'), s, 2_000)!;
    expect(bookEntries('furniture').filter((e) => ALL.includes(e.id))).toHaveLength(36);
    expect(bookProgress(n.player.seen, 'furniture')).toEqual(bookProgress(s.player.seen, 'furniture'));
    for (const set of trophySets()) for (const id of ALL) expect(trophyMembers(set), set.id).not.toContain(id);
    expect(sourceOf('sea_shell')).toBe('Order at the Workshop');
    expect(whereToFind('ruin_crystal', s.player)).toBe('Make it in the Workshop, Carpentry tab. The order opens with 5 other pieces of the Old Ruins.');
  });
});
