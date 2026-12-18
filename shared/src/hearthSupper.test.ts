// MI-15 HEARTH SUPPER (18 Dec): the next content batch after MI-1..MI-14 (docs/PLAN-MORE-ITEMS-10DEC.md rules 1-13). 8 winter-supper tavern
// pieces, the 4-piece Hearth Host set and 6 winter dishes, all on sources that exist today (stalls, the workshop, the clothes packs, the stove),
// plus two room themes (calm tavern goals: Players' Stage for the MI-14 pieces, Winter Supper for this batch). No new money, no new system.
import { describe, expect, it } from 'vitest';
import { CLOTHING, getClothing } from './clothing.ts';
import { getClothingSet } from './clothingSets.ts';
import { collectCook, startCook } from './cooking.ts';
import { RECIPES, craft, getRecipe } from './crafting.ts';
import { FURNITURE_TYPES, fitsRoomKind, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { FOOD_TYPES, getMaterialType } from './materials.ts';
import { HEARTH_HOST_PIECES, HEARTH_SUPPER_DISHES, HEARTH_SUPPER_PIECES } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { getPack, packOdds } from './packs.ts';
import type { Room } from './room.ts';
import { bestTheme, ROOM_THEMES, themeAppealBonus, themeBadge } from './roomThemes.ts';
import { stallOfItem } from './square.ts';
import { TAILOR_GOODS, tailorPrice } from './tailorStall.ts';
import type { FurnitureItem, MaterialId, Rank } from './types.ts';

const fresh = (): GameState => createNewPlayer(undefined, 1000);
const APPEAL: Record<Rank, number> = { common: 2, rare: 3, ultra_rare: 5, legendary: 8 };
const SLOT = /^(root_pot|root_roast|fruit_glaze|fish_pie)_/;

describe('MI-15 Hearth Supper furniture (8 pieces)', () => {
  it('8 pieces, one row each, tavern theme, any room, appeal = the median of their rank', () => {
    expect(HEARTH_SUPPER_PIECES).toHaveLength(8);
    for (const id of HEARTH_SUPPER_PIECES) {
      const t = getFurnitureType(id);
      expect(FURNITURE_TYPES.filter((x) => x.id === id), id).toHaveLength(1);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect([t.theme, t.placeIn], id).toEqual(['tavern', 'both']);
      for (const kind of ['hotel', 'shop'] as const) expect(fitsRoomKind(t, { kind } as Room), `${id} ${kind}`).toBe(true);
    }
    expect(HEARTH_SUPPER_PIECES.map((id) => getFurnitureType(id).rank)).toEqual([
      'common', 'common', 'common', 'common', 'rare', 'rare', 'rare', 'ultra_rare',
    ]);
  });

  it('sources: four at the square stalls (gem sinks), four workshop recipes that only eat materials worth at least the piece', () => {
    const sold: Record<string, string> = { log_basket: 'plank_peg', spice_rack: 'tinker_rack', herb_swag: 'tinker_rack', cheese_board: 'hook_kettle' };
    for (const [id, stall] of Object.entries(sold)) {
      expect(getFurnitureType(id).inCatalog, id).toBe(true);
      expect(stallOfItem('furniture', id), id).toBe(stall);
      expect(RECIPES.some((r) => r.makes === id), id).toBe(false);
    }
    const crafted: Record<string, Partial<Record<MaterialId, number>>> = {
      pewter_rack: { iron_bar: 1, planks: 2 },
      copper_kettle: { copper_bar: 2, planks: 1 },
      mulling_cauldron: { iron_bar: 2, coal: 3, planks: 1 },
      ember_punch_bowl: { emberroot: 1, glass: 2, copper_bar: 2 },
    };
    for (const [id, inputs] of Object.entries(crafted)) {
      const t = getFurnitureType(id);
      expect(t.inCatalog, id).toBe(false);
      expect(stallOfItem('furniture', id), id).toBeNull();
      const rs = RECIPES.filter((r) => r.makes === id);
      expect(rs, id).toHaveLength(1);
      expect(rs[0]).toMatchObject({ station: 'carpentry', makesKind: 'furniture', inputs });
      const cost = Object.entries(rs[0]!.inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);
      expect(t.baseValue, id).toBeLessThanOrEqual(cost);
    }
    expect(Object.keys(sold).length + Object.keys(crafted).length).toBe(HEARTH_SUPPER_PIECES.length);
  });

  it('the ember punch bowl craft eats materials only (no gems, no gold) and gives exactly one bowl', () => {
    const s = fresh();
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, emberroot: 1, glass: 2, copper_bar: 2 } } };
    const made = craft(getRecipe('ember_punch_bowl'), rich, 2000)!;
    expect(made).not.toBeNull();
    expect(made.player.wallet).toEqual(rich.player.wallet);
    expect(made.items.filter((i) => i.typeId === 'ember_punch_bowl')).toHaveLength(1);
    expect([made.player.materials.emberroot ?? 0, made.player.materials.glass ?? 0, made.player.materials.copper_bar ?? 0]).toEqual([0, 0, 0]);
  });

  it('uses: the cauldron and the punch bowl switch on and give light; wall pieces sit on the wall, the board and the bowl on a surface', () => {
    for (const id of ['mulling_cauldron', 'ember_punch_bowl']) {
      expect(getFurnitureType(id).use, id).toBe('toggle');
      expect(getFurnitureType(id).light, id).toBeDefined();
    }
    for (const id of ['spice_rack', 'herb_swag', 'pewter_rack']) expect(getFurnitureType(id).wall, id).toBe(true);
    for (const id of ['cheese_board', 'copper_kettle', 'ember_punch_bowl']) expect(getFurnitureType(id).onSurface, id).toBe(true);
    for (const id of HEARTH_SUPPER_PIECES) expect(getFurnitureType(id).sittable, id).toBe(false);
  });
});

describe('MI-15 Hearth Host set (4 clothes)', () => {
  const VALUE: Record<string, number> = { common: 20, rare: 60, ultra_rare: 200 };
  it('4 pieces, one per slot, rank / source as planned, values inside the rank band, names unique', () => {
    const plan: Record<string, [string, string, string]> = {
      felt_boots: ['shoes', 'common', 'tailor'],
      toasting_fork: ['hand', 'common', 'tailor'],
      candle_crown: ['hat', 'rare', 'pack'],
      ember_shawl: ['outer', 'ultra_rare', 'pack'],
    };
    expect(Object.keys(plan).sort()).toEqual([...HEARTH_HOST_PIECES].sort());
    for (const [id, [slot, rank, source]] of Object.entries(plan)) {
      expect(CLOTHING.filter((c) => c.id === id), id).toHaveLength(1);
      const c = getClothing(id)!;
      expect([c.slot, c.rank, c.source, c.free], id).toEqual([slot, rank, source, false]);
      expect(c.baseValue, id).toBe(VALUE[rank]);
      expect(CLOTHING.filter((o) => o.name.toLowerCase() === c.name.toLowerCase()), id).toHaveLength(1);
    }
    expect(getClothingSet('hearth_host')?.pieces).toEqual(['candle_crown', 'ember_shawl', 'felt_boots', 'toasting_fork']);
  });

  it('the tailor sells the two commons for baseValue x 3; the crown and the shawl join the pack rows, rank odds unchanged', () => {
    expect(HEARTH_HOST_PIECES.filter((id) => TAILOR_GOODS.includes(id)).sort()).toEqual(['felt_boots', 'toasting_fork']);
    expect(tailorPrice('felt_boots')).toBe(60);
    expect(tailorPrice('toasting_fork')).toBe(60);
    const pct = (id: string) => Object.fromEntries(packOdds(getPack(id)!).map((r) => [r.rank, Math.round(r.percent * 1000) / 1000]));
    expect(pct('common_clothes')).toEqual({ common: 80, rare: 20 });
    expect(pct('rare_clothes')).toEqual({ rare: 70, ultra_rare: 25, legendary: 5 });
    const ids = (pack: string, rank: string): string[] => packOdds(getPack(pack)!).find((r) => r.rank === rank)!.items.map((i) => i.id);
    expect(ids('common_clothes', 'rare')).toContain('candle_crown');
    expect(ids('rare_clothes', 'rare')).toContain('candle_crown');
    expect(ids('rare_clothes', 'ultra_rare')).toContain('ember_shawl');
    for (const p of ['common_clothes', 'rare_clothes']) for (const r of packOdds(getPack(p)!)) {
      expect(r.items.map((i) => i.id), `${p} ${r.rank}`).not.toContain('felt_boots');
      expect(r.items.map((i) => i.id), `${p} ${r.rank}`).not.toContain('toasting_fork');
    }
  });
});

describe('MI-15 winter dishes (6)', () => {
  const OLD = FOOD_TYPES.filter((f) => !HEARTH_SUPPER_DISHES.includes(f.id) && !SLOT.test(f.id));
  const dishes = HEARTH_SUPPER_DISHES.map((id) => FOOD_TYPES.find((f) => f.id === id)!);

  it('each dish sits inside its rank price, effect and cook-time band; the dearest dish per rank stays 30 / 58 / 70', () => {
    expect(dishes.every(Boolean)).toBe(true);
    expect(dishes.map((d) => d.rank)).toEqual(['common', 'common', 'common', 'rare', 'rare', 'ultra_rare']);
    for (const d of dishes) {
      expect(d.baseValue, d.id).toBeLessThanOrEqual(Math.max(...OLD.filter((f) => f.rank === d.rank).map((f) => f.baseValue)));
      const sameKind = OLD.filter((f) => f.rank === d.rank && f.effect.kind === d.effect.kind);
      expect(sameKind.length, d.id).toBeGreaterThan(0);
      expect(d.effect.amount, d.id).toBeLessThanOrEqual(Math.max(...sameKind.map((f) => f.effect.amount)));
      const times = OLD.filter((f) => f.rank === d.rank).map((f) => f.cookMs ?? 0);
      expect(d.cookMs, d.id).toBeGreaterThanOrEqual(Math.min(...times));
      expect(d.cookMs, d.id).toBeLessThanOrEqual(Math.max(...times));
      // only crops that exist, and the dish's rank is the rank of its rarest crop
      const ranks = Object.keys(d.inputs).map((k) => getMaterialType(k as MaterialId).rank);
      const order: Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];
      expect(d.rank, d.id).toBe(order[Math.max(...ranks.map((r) => order.indexOf(r)))]);
      // no two dishes share the same inputs
      const key = JSON.stringify(Object.entries(d.inputs).sort());
      expect(FOOD_TYPES.filter((f) => JSON.stringify(Object.entries(f.inputs).sort()) === key), d.id).toHaveLength(1);
    }
    const top = (r: Rank): number => Math.max(...FOOD_TYPES.filter((f) => f.rank === r && !SLOT.test(f.id)).map((f) => f.baseValue));
    expect([top('common'), top('rare'), top('ultra_rare')]).toEqual([30, 58, 70]);
  });

  it('every dish cooks through the real stove rule (crops in, dishes out, wallet untouched)', () => {
    const s0 = fresh();
    const stove = s0.items.find((i) => i.typeId === 'stove')!.uid;
    const mats: Record<string, number> = { ...s0.player.materials };
    for (const d of dishes) for (const [k, n] of Object.entries(d.inputs)) mats[k] = (mats[k] ?? 0) + (n as number) * 2;
    const stock: GameState = { ...s0, player: { ...s0.player, materials: mats as GameState['player']['materials'] } };
    let t = 20 * 60_000;
    for (const d of dishes) {
      const on = startCook(stock, stove, d.id, 2, t);
      expect(on, d.id).not.toBeNull();
      const got = collectCook(on!, stove, t + 2 * (d.cookMs ?? 0) + 1)!;
      expect(got, d.id).not.toBeNull();
      expect(got.qty, d.id).toBeGreaterThanOrEqual(2);
      expect(got.state.player.wallet, d.id).toEqual(stock.player.wallet);
      t += 1000;
    }
  });
});

describe('MI-15 calm tavern goals: two room themes', () => {
  const place = (ids: string[], roomId = 7): FurnitureItem[] => ids.map((typeId, i) => ({ uid: i + 1, typeId, roomId, x: 0, y: 0, facing: 'down' }) as FurnitureItem);

  it("Players' Stage completes with the MI-14 pieces and gives its badge; Winter Supper completes with this batch", () => {
    const stage = place(['stage_boards', 'footlights', 'song_stand', 'lute_stand', 'stage_curtain']);
    expect(bestTheme(stage, 7)?.theme.id).toBe('players_stage');
    expect(themeBadge(bestTheme(stage, 7))).toBe('Crowd Pleaser');
    const supper = place(['mulling_cauldron', 'log_basket', 'herb_swag', 'cheese_board', 'long_table']);
    expect(bestTheme(supper, 7)?.theme.id).toBe('winter_supper');
    expect(themeBadge(bestTheme(supper, 7))).toBe('Supper Keeper');
  });

  it('a theme adds the same capped appeal as every other theme (no new money, no timer, no count)', () => {
    const full = themeAppealBonus(bestTheme(place(['copper_kettle', 'log_basket', 'spice_rack', 'ember_punch_bowl', 'table']), 7));
    const old = themeAppealBonus(bestTheme(place(['rod_rack', 'rope_stool', 'buoy_lamp', 'boat_shelf', 'mounted_fish']), 7));
    expect(full).toBe(old);
    for (const id of ['players_stage', 'winter_supper']) {
      const t = ROOM_THEMES.find((x) => x.id === id)!;
      for (const n of t.needs) for (const f of n.anyOf) expect(() => getFurnitureType(f), `${id}: ${f}`).not.toThrow();
    }
  });
});
