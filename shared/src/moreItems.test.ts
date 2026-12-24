// MI-1 SNUG BEDCHAMBER + MI-2 FISH KITCHEN (docs/PLAN-MORE-ITEMS-10DEC.md): the data stays inside today's bands (no new money, no loop),
// every piece has its source, and the plan's CODER CHECK: a claimed Book step or trophy never pays again when its collection grows.
import { describe, expect, it } from 'vitest';
import { BOOK_REWARDS, bookRewards, claimBookReward } from './book.ts';
import { RECIPES, craft, getRecipe } from './crafting.ts';
import { FISH_TYPES } from './fish.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { FOOD_TYPES, type FoodType } from './materials.ts';
import { BEDCHAMBER_PIECES, FISH_KITCHEN_DISHES, FISHERS_REST_PIECES, MI4_FLOORS, MI4_WALLS, MI8_CROPS, MI8_DISHES, MI8_DRINKS, MINER_LODGE_PIECES } from './moreItems.ts';
import { buySeeds } from './farm.ts';
import { collectBrew, startBrew } from './brewing.ts';
import { collectCook, startCook } from './cooking.ts';
import { CROP_TYPES, DRINK_TYPES } from './materials.ts';
import { getMaterialType } from './materials.ts';
import { ROOM_THEMES } from './roomThemes.ts';
import { isStyleUnlocked } from './economy.ts';
import { STYLE_TYPES, findStyle } from './styles.ts';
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
    expect(beds).toEqual(['bed', 'box_bed', 'net_hammock', 'starcanopy_bed', 'straw_pallet']); // MI-7: + the net hammock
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
    expect(FISH_TYPES.filter((f) => f.kind === 'fish' && cooked.has(f.id)).length).toBe(22); // SAVE 74: + the copper trout (smoked_trout); MI-12b: + the 8 MI-12 fish (shoreSupper.test.ts)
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

describe("MI-5 Miner's Lodge (ore, bars and coal get a second sink)", () => {
  it('12 workshop pieces, appeal = the median of their rank, worth no more than their inputs, every recipe eats mine goods', () => {
    expect(MINER_LODGE_PIECES).toHaveLength(12);
    const mine = new Set(['copper_ore', 'iron_ore', 'mithril_ore', 'coal', 'copper_bar', 'iron_bar', 'mithril_bar', 'crystal', 'copper_plate']);
    for (const id of MINER_LODGE_PIECES) {
      const t = getFurnitureType(id);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(t.inCatalog, id).toBe(false);
      expect(t.theme, id).toBe('mine');
      expect(stallOfItem('furniture', id), id).toBeNull();
      const rs = RECIPES.filter((r) => r.makes === id);
      expect(rs, id).toHaveLength(1);
      expect(rs[0]!.station, id).toBe('carpentry');
      expect(rs[0]!.makesKind, id).toBe('furniture');
      const cost = Object.entries(rs[0]!.inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);
      expect(t.baseValue, id).toBeLessThanOrEqual(cost);
      if (!['pit_prop_shelf', 'split_geode'].includes(id)) expect(Object.keys(rs[0]!.inputs).some((m) => mine.has(m)), id).toBe(true);
    }
    expect(MINER_LODGE_PIECES.filter((id) => getFurnitureType(id).rank === 'ultra_rare')).toEqual(['ore_sampler', 'mithril_lantern']);
    expect(getFurnitureType('canary_cage')).toMatchObject({ use: 'music', tune: 'canary_chirp' });
    expect(getFurnitureType('pot_belly_stove').use).toBe('fire');
    expect(getFurnitureType('minecart_bench').seats).toHaveLength(2);
  });

  it('crafting the ore sampler only eats materials (no gems, no gold) and gives one piece', () => {
    const s = fresh();
    const inputs = getRecipe('ore_sampler').inputs;
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, ...inputs } } };
    const next = craft(getRecipe('ore_sampler'), rich, 3000)!;
    expect(next.player.wallet).toEqual(rich.player.wallet);
    expect(next.items.filter((i) => i.typeId === 'ore_sampler')).toHaveLength(1);
    for (const m of Object.keys(inputs)) expect(next.player.materials[m as MaterialId] ?? 0, m).toBe(s.player.materials[m as MaterialId] ?? 0);
  });

  it("room theme Miner's Lodge names only lodge pieces", () => {
    const card = ROOM_THEMES.find((t) => t.id === 'miners_lodge')!;
    expect(card).toMatchObject({ name: "Miner's Lodge", badge: 'Deep Digger' });
    for (const n of card.needs) for (const id of n.anyOf) expect(MINER_LODGE_PIECES, id).toContain(id);
  });
});

describe('MI-4 Floors and Walls', () => {
  it('6 floors + 6 walls, appeal like every style today, commons at Chip & Chisel, the rest from one style recipe each', () => {
    const ids = [...MI4_FLOORS.map((id) => ['floor', id] as const), ...MI4_WALLS.map((id) => ['wall', id] as const)];
    expect(ids).toHaveLength(12);
    const sold = ['basket_oak', 'checker_tiles', 'plank_batten', 'fieldstone'];
    for (const [kind, id] of ids) {
      const s = findStyle(kind, id)!;
      expect(s, id).toBeDefined();
      expect(s.appeal, id).toBe(4);
      expect(STYLE_TYPES.filter((x) => x.kind === kind && x.id === id), id).toHaveLength(1);
      const rs = RECIPES.filter((r) => r.makes === id && r.makesKind === kind);
      if (sold.includes(id)) {
        expect(s.inCatalog, id).toBe(true);
        expect(stallOfItem('styles', `${kind}:${id}`), id).toBe('chip_chisel');
        expect(rs, id).toHaveLength(0);
      } else {
        expect(s.inCatalog, id).toBe(false);
        expect(rs, id).toHaveLength(1);
        expect(rs[0]!.station ?? 'crafting', id).toBe('crafting');
      }
    }
  });

  it('a style recipe unlocks once and only eats materials', () => {
    const s = fresh();
    const r = getRecipe('night_sky_plaster');
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, crystal: 4, blue_dye: 4, black_dye: 2 } } };
    const next = craft(r, rich, 4000)!;
    expect(isStyleUnlocked(next, 'wall', 'night_sky_plaster')).toBe(true);
    expect(next.player.wallet).toEqual(rich.player.wallet);
    expect(craft(r, next, 4001)).toBeNull();
  });
});

describe("MI-7 Fisher's Rest (flotsam gets a use)", () => {
  const FLOTSAM = new Set(['driftwood', 'old_boot', 'shell', 'glass_bottle', 'pearl']);
  it('12 workshop pieces, appeal = the median of their rank, worth no more than their inputs, every recipe eats lake goods', () => {
    expect(FISHERS_REST_PIECES).toHaveLength(12);
    for (const id of FISHERS_REST_PIECES) {
      const t = getFurnitureType(id);
      expect(FURNITURE_TYPES.filter((x) => x.id === id), id).toHaveLength(1);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(t.inCatalog, id).toBe(false);
      expect(t.theme, id).toBe('lake');
      expect(stallOfItem('furniture', id), id).toBeNull();
      const rs = RECIPES.filter((r) => r.makes === id);
      expect(rs, id).toHaveLength(1);
      expect(rs[0]!.station, id).toBe('carpentry');
      expect(rs[0]!.makesKind, id).toBe('furniture');
      const cost = Object.entries(rs[0]!.inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);
      expect(t.baseValue, id).toBeLessThanOrEqual(cost);
      // Flotsam, or (the smoke rack) a fish: the lake pays for its own corner.
      expect(Object.keys(rs[0]!.inputs).some((m) => FLOTSAM.has(m) || m === 'silver_dace'), id).toBe(true);
    }
    // Every flotsam kind has at least one use now.
    for (const f of FLOTSAM) expect(FISHERS_REST_PIECES.some((id) => (getRecipe(id).inputs[f as MaterialId] ?? 0) > 0), f).toBe(true);
    expect(FISHERS_REST_PIECES.filter((id) => getFurnitureType(id).rank === 'ultra_rare')).toEqual(['pearl_table']);
    expect(getFurnitureType('pearl_table').light).toBeDefined();
    expect(getFurnitureType('shell_chime')).toMatchObject({ use: 'music', tune: 'shell_chime' });
    expect(getFurnitureType('tide_clock').use).toBe('clock');
    expect(getFurnitureType('buoy_lamp').use).toBe('toggle');
    expect(getFurnitureType('rope_stool').seats).toEqual([{ dx: 0, dy: -16, pose: 'sit' }]);
    expect(getFurnitureType('net_hammock').seats).toEqual([{ dx: 0, dy: -48, pose: 'lie' }]);
    expect(getFurnitureType('boat_shelf')).toMatchObject({ surface: true, top: { h: 54 } });
  });

  it('crafting the mother-of-pearl table only eats materials (no gems, no gold) and gives one piece', () => {
    const s = fresh();
    const inputs = getRecipe('pearl_table').inputs;
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, ...inputs } } };
    const next = craft(getRecipe('pearl_table'), rich, 3000)!;
    expect(next.player.wallet).toEqual(rich.player.wallet);
    expect(next.items.filter((i) => i.typeId === 'pearl_table')).toHaveLength(1);
    for (const m of Object.keys(inputs)) expect(next.player.materials[m as MaterialId] ?? 0, m).toBe(s.player.materials[m as MaterialId] ?? 0);
    expect(craft(getRecipe('pearl_table'), next, 4000)).toBeNull();
  });

  it("room theme Fisher's Rest (badge Old Salt) names lake pieces only", () => {
    const card = ROOM_THEMES.find((t) => t.id === 'fishers_rest')!;
    expect(card).toMatchObject({ name: "Fisher's Rest", badge: 'Old Salt' });
    for (const n of card.needs) for (const id of n.anyOf) expect(['lake', 'home_furniture'].includes(getFurnitureType(id).theme) || FISHERS_REST_PIECES.includes(id), id).toBe(true);
    for (const n of card.needs) expect(n.anyOf.some((id) => FISHERS_REST_PIECES.includes(id)) || n.label === 'a mounted catch', n.label).toBe(true);
  });
});

describe('MI-8 Field and Cask (6 crops, 4 drinks, 6 dishes)', () => {
  const GROW: Record<Rank, number> = { common: 2, rare: 20, ultra_rare: 180, legendary: 720 };
  it('6 crops: barley and cabbage sell at the Seed Barrow, the other four come from ONE special splice each (never the general pools)', () => {
    const crops = MI8_CROPS.map((id) => CROP_TYPES.find((c) => c.id === id)!);
    expect(crops.every(Boolean)).toBe(true);
    expect(crops.map((c) => [c.id, c.rank, c.baseValue])).toEqual([
      ['barley', 'common', 12], ['cabbage', 'common', 14], ['parsnip', 'common', 13],
      ['butter_squash', 'rare', 30], ['hedge_plum', 'rare', 32], ['emberroot', 'ultra_rare', 46],
    ]);
    for (const c of crops) expect(c.growMinutes, c.id).toBe(GROW[c.rank]);
    expect(stallOfItem('seeds', 'barley_seed')).toBe('seed_barrow');
    expect(stallOfItem('seeds', 'cabbage_seed')).toBe('seed_barrow');
    const s = fresh();
    const bought = buySeeds(s, 'barley_seed' as SeedId, 2, 2000)!;
    expect(s.player.wallet.gems - bought.player.wallet.gems).toBe(10);
    expect(buySeeds(s, 'cabbage_seed' as SeedId, 1, 2000)!.player.wallet.gems).toBe(s.player.wallet.gems - 6);
    const special: [string, string, string][] = [
      ['barley_seed', 'carrot_seed', 'parsnip_seed'], ['cabbage_seed', 'pumpkin_seed', 'butter_squash_seed'],
      ['barley_seed', 'berry_seed', 'hedge_plum_seed'], ['parsnip_seed', 'pepper_seed', 'emberroot_seed'],
    ];
    const NEW = new Set(MI8_CROPS.map((id) => `${id}_seed`));
    for (const [a, b, out] of special) {
      expect(spliceResult(a as SeedId, b as SeedId), out).toBe(out);
      expect(spliceResult(b as SeedId, a as SeedId), out).toBe(out);
      // a NEW seed on one side: no pair that existed before MI-8 changed its result
      expect(NEW.has(a) || NEW.has(b), out).toBe(true);
      expect(buySeeds(s, out as SeedId, 1, 2000), out).toBeNull();
      expect(stallOfItem('seeds', out), out).toBeNull();
    }
    for (const id of NEW) expect(poolResultSeeds(), id).not.toContain(id);
    expect(seedGrows('emberroot_seed' as SeedId)).toEqual({ kind: 'material', id: 'emberroot' });
  });

  it('4 drinks and 6 dishes inside the price, effect and time band of their rank: the best menu earns what it earned', () => {
    const OLD_DR = DRINK_TYPES.filter((d) => !MI8_DRINKS.includes(d.id) && d.event === undefined);
    for (const id of MI8_DRINKS) {
      const d = DRINK_TYPES.find((x) => x.id === id)!;
      const same = OLD_DR.filter((x) => x.rank === d.rank);
      expect(same.length, id).toBeGreaterThan(0);
      expect(d.baseValue, id).toBeLessThanOrEqual(Math.max(...same.map((x) => x.baseValue)));
      expect(d.tip, id).toBeLessThanOrEqual(Math.max(...same.map((x) => x.tip)));
      expect(d.mugs, id).toBeGreaterThanOrEqual(Math.min(...same.map((x) => x.mugs)));
      expect(d.mugs, id).toBeLessThanOrEqual(Math.max(...same.map((x) => x.mugs)));
      expect(d.minutes, id).toBeGreaterThanOrEqual(Math.min(...same.map((x) => x.minutes)));
      expect(d.minutes, id).toBeLessThanOrEqual(Math.max(...same.map((x) => x.minutes)));
      expect(Object.keys(d.inputs).some((k) => MI8_CROPS.includes(k)), id).toBe(true);
    }
    const OLD = FOOD_TYPES.filter((f) => !MI8_DISHES.includes(f.id) && !/^(root_pot|root_roast|fruit_glaze|fish_pie)_/.test(f.id));
    for (const id of MI8_DISHES) {
      const d = FOOD_TYPES.find((f) => f.id === id)!;
      expect(Object.keys(d.inputs).some((k) => MI8_CROPS.includes(k)), id).toBe(true);
      expect(d.baseValue, id).toBeLessThanOrEqual(Math.max(...OLD.filter((f) => f.rank === d.rank).map((f) => f.baseValue)));
      const sameKind = OLD.filter((f) => f.rank === d.rank && f.effect.kind === d.effect.kind);
      expect(sameKind.length, id).toBeGreaterThan(0);
      expect(d.effect.amount, id).toBeLessThanOrEqual(Math.max(...sameKind.map((f) => f.effect.amount)));
      const times = OLD.filter((f) => f.rank === d.rank).map((f) => f.cookMs ?? 0);
      expect(d.cookMs, id).toBeGreaterThanOrEqual(Math.min(...times));
      expect(d.cookMs, id).toBeLessThanOrEqual(Math.max(...times));
    }
    // Dearest per rank stays: dishes 30 / 58 / 70, drinks 14 / 22 / 32.
    const top = (list: readonly { rank: Rank; baseValue: number }[], r: Rank): number => Math.max(...list.filter((x) => x.rank === r).map((x) => x.baseValue));
    expect((['common', 'rare', 'ultra_rare'] as Rank[]).map((r) => top(FOOD_TYPES.filter((f) => !/^(root_pot|root_roast|fruit_glaze|fish_pie)_/.test(f.id)), r))).toEqual([30, 58, 70]);
    expect((['common', 'rare', 'ultra_rare'] as Rank[]).map((r) => top(DRINK_TYPES.filter((d) => d.event === undefined), r))).toEqual([14, 22, 32]);
  });

  it('every new drink brews and every new dish cooks through the real rules (crops in, mugs / dishes out, no gems)', () => {
    const s0 = fresh();
    const barrel = s0.items.find((i) => i.typeId === 'brewing_barrel')!.uid;
    const stove = s0.items.find((i) => i.typeId === 'stove')!.uid;
    const start = collectBrew(s0, barrel, 10 * 60_000)?.state ?? s0; // the start barrel's ale out first
    const stock: GameState = { ...start, player: { ...start.player, materials: { ...start.player.materials, barley: 20, cabbage: 10, parsnip: 10, butter_squash: 10, hedge_plum: 10, emberroot: 10, turnip: 10, beet: 10, leek: 10, onion: 10, potato: 10 } } };
    let t = 20 * 60_000;
    for (const id of MI8_DRINKS) {
      const d = DRINK_TYPES.find((x) => x.id === id)!;
      const on = startBrew(stock, barrel, id, t);
      expect(on, id).not.toBeNull();
      const got = collectBrew(on!, barrel, t + d.minutes * 60_000)!;
      expect(got, id).not.toBeNull();
      expect(got.mugs, id).toBe(d.mugs);
      expect(got.state.player.wallet, id).toEqual(stock.player.wallet);
      t += 1000;
    }
    for (const id of MI8_DISHES) {
      const f = FOOD_TYPES.find((x) => x.id === id)!;
      const on = startCook(stock, stove, id, 2, t);
      expect(on, id).not.toBeNull();
      const got = collectCook(on!, stove, t + 2 * (f.cookMs ?? 0) + 1)!;
      expect(got, id).not.toBeNull();
      expect(got.qty, id).toBeGreaterThanOrEqual(2);
      expect(got.state.player.wallet, id).toEqual(stock.player.wallet);
    }
  });
});
