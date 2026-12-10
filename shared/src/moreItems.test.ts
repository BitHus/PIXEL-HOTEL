// MI-1 SNUG BEDCHAMBER + MI-2 FISH KITCHEN (docs/PLAN-MORE-ITEMS-10DEC.md): the data stays inside today's bands (no new money, no loop),
// every piece has its source, and the plan's CODER CHECK: a claimed Book step or trophy never pays again when its collection grows.
import { describe, expect, it } from 'vitest';
import { BOOK_REWARDS, bookRewards, claimBookReward } from './book.ts';
import { RECIPES, craft, getRecipe } from './crafting.ts';
import { FISH_TYPES } from './fish.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { FOOD_TYPES, type FoodType } from './materials.ts';
import { BEDCHAMBER_PIECES, FISH_KITCHEN_DISHES } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { stallOfItem } from './square.ts';
import { seedGrows } from './seeds.ts';
import { addSeen } from './seen.ts';
import { poolResultSeeds, spliceResult } from './spliceRule.ts';
import { claimTrophy, getTrophySet, trophyMembers, trophyState } from './trophies.ts';
import type { MaterialId, Rank, SeedId } from './types.ts';

const fresh = (): GameState => createNewPlayer(undefined, 1000);
const APPEAL: Record<Rank, number> = { common: 2, rare: 3, ultra_rare: 5, legendary: 8 };

describe('MI-1 Snug Bedchamber', () => {
  it('12 pieces, appeal = the median of their rank, three new beds you can lie in', () => {
    expect(BEDCHAMBER_PIECES).toHaveLength(12);
    for (const id of BEDCHAMBER_PIECES) {
      const t = getFurnitureType(id);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(FURNITURE_TYPES.filter((x) => x.id === id), id).toHaveLength(1);
    }
    const beds = FURNITURE_TYPES.filter((t) => t.seats.some((s) => s.pose === 'lie')).map((t) => t.id).sort();
    expect(beds).toEqual(['bed', 'box_bed', 'starcanopy_bed', 'straw_pallet']);
    expect(getFurnitureType('rocking_chair').seats).toEqual([{ dx: 0, dy: -14, pose: 'sit' }]);
    expect(getFurnitureType('blanket_chest').seats).toHaveLength(2);
    expect(getFurnitureType('linen_press').use).toBe('mirror');
    expect(getFurnitureType('night_candle').use).toBe('toggle');
  });

  it('every piece has exactly the source of the plan: stalls (gem sink), workshop, one special splice', () => {
    const sold: Record<string, string> = {
      straw_pallet: 'plank_peg', nightstand: 'plank_peg', linen_press: 'plank_peg', washstand: 'plank_peg', blanket_chest: 'plank_peg',
      night_candle: 'tinker_rack', patchwork_rug: 'bolt_bobbin',
    };
    for (const [id, stall] of Object.entries(sold)) {
      expect(getFurnitureType(id).inCatalog, id).toBe(true);
      expect(stallOfItem('furniture', id), id).toBe(stall);
    }
    const crafted: Record<string, Partial<Record<MaterialId, number>>> = {
      rocking_chair: { planks: 4, cloth: 2 },
      folding_screen: { planks: 3, cloth: 3, red_dye: 1 },
      warming_pan: { copper_bar: 2, planks: 1 },
      box_bed: { planks: 8, cloth: 4, iron_bar: 1 },
    };
    for (const [id, inputs] of Object.entries(crafted)) {
      expect(getFurnitureType(id).inCatalog, id).toBe(false);
      expect(stallOfItem('furniture', id), id).toBeNull();
      const r = getRecipe(id);
      expect(r).toMatchObject({ makes: id, makesKind: 'furniture', station: 'carpentry', inputs });
      expect(RECIPES.filter((x) => x.makes === id), id).toHaveLength(1);
    }
    // The Starcanopy bed: only its own special recipe makes the seed; the general rule's pools never hand it out (they stay frozen).
    expect(getFurnitureType('starcanopy_bed').inCatalog).toBe(false);
    expect(RECIPES.some((r) => r.makes === 'starcanopy_bed')).toBe(false);
    expect(spliceResult('cushion_bench_seed' as SeedId, 'moonweave_seed' as SeedId)).toBe('starcanopy_bed_seed');
    expect(spliceResult('moonweave_seed' as SeedId, 'cushion_bench_seed' as SeedId)).toBe('starcanopy_bed_seed');
    expect(poolResultSeeds()).not.toContain('starcanopy_bed_seed');
    expect(seedGrows('starcanopy_bed_seed' as SeedId)).toEqual({ kind: 'furniture', id: 'starcanopy_bed' });
  });

  it('crafting the box bed only eats materials (one ledger entry, no gems, no gold)', () => {
    const s = fresh();
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, planks: 8, cloth: 4, iron_bar: 1 } } };
    const next = craft(getRecipe('box_bed'), rich, 2000)!;
    expect(next).not.toBeNull();
    expect(next.player.wallet).toEqual(rich.player.wallet);
    expect(next.items.filter((i) => i.typeId === 'box_bed')).toHaveLength(1);
    expect(next.player.materials.iron_bar ?? 0).toBe(0);
    expect(craft(getRecipe('box_bed'), next, 3000)).toBeNull();
  });
});

describe('MI-2 Fish Kitchen', () => {
  const OLD = FOOD_TYPES.filter((f) => !FISH_KITCHEN_DISHES.includes(f.id) && !/^(root_pot|root_roast|fruit_glaze|fish_pie)_/.test(f.id));
  const best = (rank: Rank, pick: (f: FoodType) => number): number => Math.max(...OLD.filter((f) => f.rank === rank).map(pick));
  it('10 dishes, each cooks at least one fish that had no dish, within the price, effect and cook-time band of its rank', () => {
    const dishes = FISH_KITCHEN_DISHES.map((id) => FOOD_TYPES.find((f) => f.id === id)!);
    expect(dishes.every(Boolean)).toBe(true);
    const fishIds = new Set(FISH_TYPES.map((f) => f.id as string));
    for (const d of dishes) {
      expect(Object.keys(d.inputs).some((k) => fishIds.has(k)), d.id).toBe(true);
      expect(d.baseValue, d.id).toBeLessThanOrEqual(best(d.rank, (f) => f.baseValue));
      const sameKind = OLD.filter((f) => f.rank === d.rank && f.effect.kind === d.effect.kind);
      expect(sameKind.length, d.id).toBeGreaterThan(0);
      expect(d.effect.amount, d.id).toBeLessThanOrEqual(Math.max(...sameKind.map((f) => f.effect.amount)));
      const times = OLD.filter((f) => f.rank === d.rank).map((f) => f.cookMs ?? 0);
      expect(d.cookMs, d.id).toBeGreaterThanOrEqual(Math.min(...times));
      expect(d.cookMs, d.id).toBeLessThanOrEqual(Math.max(...times));
    }
    // Dearest per rank stays 30 / 58 / 70: the best menu earns what it earned.
    expect([best('common', (f) => f.baseValue), best('rare', (f) => f.baseValue), best('ultra_rare', (f) => f.baseValue)]).toEqual([30, 58, 70]);
    const cooked = new Set(FOOD_TYPES.filter((f) => !/^fish_pie_/.test(f.id)).flatMap((f) => Object.keys(f.inputs)));
    expect(FISH_TYPES.filter((f) => f.kind === 'fish' && cooked.has(f.id)).length).toBe(13);
  });
});

describe('MI collections grow, rewards do not (plan rule 8, CODER CHECK)', () => {
  it('a claimed Book step stays claimed when the tab grows (percent drops and rises again): never paid twice', () => {
    const s = fresh();
    const all = BOOK_REWARDS.furniture.map((r) => r.percent);
    // Every piece seen: the 25% step is ready and paid once.
    const keys = FURNITURE_TYPES.map((t) => t.id);
    const full: GameState = { ...s, player: { ...s.player, seen: keys.reduce((m, k) => addSeen(m, k, 0, 4000), s.player.seen) } };
    const paid = claimBookReward(full, 'furniture', all[0]!, 5000, () => 0.5)!;
    expect(paid).not.toBeNull();
    const gems = paid.player.wallet.gems;
    // The collection grows (the same as most entries no longer found): the percent falls under the step, the step stays taken.
    const shrunk: GameState = { ...paid, player: { ...paid.player, seen: Object.fromEntries(Object.entries(paid.player.seen).filter(([k]) => !keys.slice(10).includes(k))) } };
    expect(bookRewards(shrunk.player, 'furniture')[0]!.state).toBe('taken');
    expect(claimBookReward(shrunk, 'furniture', all[0]!, 6000, () => 0.5)).toBeNull();
    // ... and rises again past it: still taken, no second payment.
    const back: GameState = { ...shrunk, player: { ...shrunk.player, seen: keys.reduce((m, k) => addSeen(m, k, 0, 7000), shrunk.player.seen) } };
    expect(bookRewards(back.player, 'furniture')[0]!.state).toBe('taken');
    expect(claimBookReward(back, 'furniture', all[0]!, 8000, () => 0.5)).toBeNull();
    expect(back.player.wallet.gems).toBe(gems);
    expect(back.player.bookRewards.filter((k) => k === `furniture:${all[0]}`)).toHaveLength(1);
  });

  it('the dishes trophy taken before MI-2 stays taken with the 10 new dishes missing, and when they are found later', () => {
    const set = getTrophySet('dishes')!;
    const members = trophyMembers(set);
    for (const id of FISH_KITCHEN_DISHES) expect(members, id).toContain(id);
    const s = fresh();
    const seenAll = members.reduce((m, k) => addSeen(m, k, 0, 4000), s.player.seen);
    const taken = claimTrophy({ ...s, player: { ...s.player, seen: seenAll } }, 'dishes', 5000)!;
    expect(taken).not.toBeNull();
    // An old save: everything but the new dishes, trophy already taken.
    const old: GameState = { ...taken, player: { ...taken.player, seen: Object.fromEntries(Object.entries(taken.player.seen).filter(([k]) => !FISH_KITCHEN_DISHES.includes(k))) } };
    expect(trophyState(old, set)).toBe('taken');
    expect(claimTrophy(old, 'dishes', 6000)).toBeNull();
    const later: GameState = { ...old, player: { ...old.player, seen: FISH_KITCHEN_DISHES.reduce((m, k) => addSeen(m, k, 0, 7000), old.player.seen) } };
    expect(trophyState(later, set)).toBe('taken');
    expect(claimTrophy(later, 'dishes', 8000)).toBeNull();
    expect(later.items.filter((i) => i.typeId === 'trophy_dishes')).toHaveLength(1);
  });
});
