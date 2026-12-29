// THE AQUARIUMS (30 Dec 2026): four more fish tanks from orders at the Workshop, beside the plain fish tank.
import { describe, expect, it } from 'vitest';
import { bookProgress, sourceOf } from './book.ts';
import { craft, getRecipe, orderOpen, orderSet, RECIPES } from './crafting.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { AQUARIUM_PIECES, itemSetOf } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { stallOfItem } from './square.ts';
import { trophyMembers, trophySets } from './trophies.ts';
import type { MaterialId } from './types.ts';
import { whereToFind } from './whereToFind.ts';

const cost = (id: string): number => Object.entries(getRecipe(id).inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);

describe('THE AQUARIUMS', () => {
  it('something for everyone: a small one, one for the wall, a tall one on a single cell, and a wide one', () => {
    expect(AQUARIUM_PIECES.map((id) => { const t = getFurnitureType(id); return [t.rank, t.wall, t.w / 32]; })).toEqual([['common', false, 1], ['rare', true, 36 / 32], ['rare', false, 1], ['ultra_rare', false, 2]]);
  });
  it('a bigger tank asks more, none is worth more than its order takes, and the plain tank stays the easy first one', () => {
    const c = AQUARIUM_PIECES.map(cost);
    expect(c[0]).toBeLessThan(Math.min(c[1]!, c[2]!));
    expect(c[3]).toBeGreaterThan(2 * Math.max(c[1]!, c[2]!));
    for (const id of AQUARIUM_PIECES) expect(getFurnitureType(id).baseValue, id).toBeLessThanOrEqual(cost(id));
    for (const id of AQUARIUM_PIECES) expect(getFurnitureType(id).appeal, id).toBeLessThan(getFurnitureType('pearl_chandelier').appeal);
  });
  it('is earned only: one open order each, no stall, every part can be had, and the order takes exactly its parts and no money', () => {
    const s = createNewPlayer(undefined, 1_000);
    for (const id of AQUARIUM_PIECES) {
      const r = getRecipe(id);
      expect([getFurnitureType(id).inCatalog, stallOfItem('furniture', id), RECIPES.filter((x) => x.makes === id).length, orderOpen(r, {})], id).toEqual([false, null, 1, true]);
      for (const m of Object.keys(r.inputs)) expect([isMaterialId(m), whereToFind(m, s.player) !== null], `${id}: ${m}`).toEqual([true, true]);
      const n = craft(r, { ...s, player: { ...s.player, materials: { ...r.inputs } as GameState['player']['materials'] } }, 2_000)!;
      expect(n.items.filter((i) => i.typeId === id), id).toHaveLength(1);
      expect([Object.values(n.player.materials).some((x) => x), n.player.wallet], id).toEqual([false, s.player.wallet]);
      expect(orderSet(r).id).toBe('aquariums');
    }
  });
  it('never moves the percent of the Book or an older trophy set; the plain fish tank keeps its own recipe and place', () => {
    const s = createNewPlayer(undefined, 1_000);
    expect(bookProgress({ ...s.player.seen, long_tank: 1 } as never, 'furniture')).toEqual(bookProgress(s.player.seen, 'furniture'));
    for (const set of trophySets()) for (const id of AQUARIUM_PIECES) expect(trophyMembers(set), set.id).not.toContain(id);
    expect([sourceOf('long_tank'), sourceOf('fish_tank'), itemSetOf('fish_tank')]).toEqual(['Order at the Workshop', 'Crafted', undefined]);
  });
});
