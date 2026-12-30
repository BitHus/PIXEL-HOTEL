// MI-12 NEW WATERS + MI-14 BARD'S CORNER (docs/PLAN-MORE-ITEMS-10DEC.md): content only. The new fish never touch the lakeside's base table,
// the rank mix of a cast never moves and value per hour never rises (rule 6); every piece has its plan source, sinks gems or eats
// materials only, and pays nothing (rules 3, 5, 8).
import { describe, expect, it } from 'vitest';
import { RANK_WEIGHTS } from './config.ts';
import { RECIPES, craft, getRecipe } from './crafting.ts';
import { BASE_CATCH_TYPES, CATCH_TYPES, getCatchType } from './fish.ts';
import type { FishConditions } from './fishWhen.ts';
import { catchAllowed } from './fishWhen.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { TUNES } from './itemUse.ts';
import { getMaterialType } from './materials.ts';
import { BARDS_CORNER_PIECES, MI12_FISH, MI12_THINGS } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { castPoolOf, catchValue, frontOf, regionWaitMult, tierCycleMs, WATER_TIERS, waterCatchTable } from './realm/waterFish.ts';
import { seedGrows } from './seeds.ts';
import { stallOfItem } from './square.ts';
import { poolResultSeeds, spliceResult } from './spliceRule.ts';
import type { MaterialId, Rank, SeedId } from './types.ts';

const fresh = (): GameState => createNewPlayer(undefined, 1000);
const APPEAL: Record<Rank, number> = { common: 2, rare: 3, ultra_rare: 5, legendary: 8 };
const at = (o: Partial<FishConditions>): FishConditions => ({ biome: 'mixed', weather: 'clear', hour: 10, ...o });
/** The conditions each new fish bites in. */
const WHEN: Record<string, FishConditions> = {
  sunspot_bream: at({ hour: 12 }),
  ember_shiner: at({ hour: 18 }),
  mistveil_roach: at({ hour: 6 }),
  clover_tench: at({ biome: 'meadow' }),
  stormwhisker: at({ weather: 'rain' }),
  lodestone_gar: at({ biome: 'rock' }),
  mirage_koi: at({ biome: 'desert' }),
  northlight_char: at({ biome: 'snow' }),
};
const byRank = (rows: { rank: Rank; chance: number }[]): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.rank] = (out[r.rank] ?? 0) + r.chance;
  return out;
};

describe('MI-12 New Waters (8 fish + 4 flotsam)', () => {
  it('8 fish with the plan ranks and values (inside the rank bands), each `only` with its hour, weather or water', () => {
    expect(MI12_FISH.map((id) => [id, getCatchType(id).rank, getCatchType(id).baseValue])).toEqual([
      ['sunspot_bream', 'common', 9], ['ember_shiner', 'common', 9], ['mistveil_roach', 'rare', 27], ['clover_tench', 'rare', 26],
      ['stormwhisker', 'ultra_rare', 80], ['lodestone_gar', 'ultra_rare', 85], ['mirage_koi', 'ultra_rare', 85], ['northlight_char', 'legendary', 300],
    ]);
    const BAND: Record<Rank, [number, number]> = { common: [6, 10], rare: [24, 30], ultra_rare: [75, 90], legendary: [300, 300] };
    for (const id of MI12_FISH) {
      const c = getCatchType(id);
      expect(c.kind, id).toBe('fish');
      expect(c.only, id).toBe(true);
      expect(c.weight, id).toBe(3);
      expect(c.baseValue, id).toBeGreaterThanOrEqual(BAND[c.rank][0]);
      expect(c.baseValue, id).toBeLessThanOrEqual(BAND[c.rank][1]);
      expect(BASE_CATCH_TYPES.some((b) => b.id === id), id).toBe(false);
      expect(catchAllowed(c, WHEN[id]), id).toBe(true);
      expect(catchAllowed(c, at({})), `${id} off-condition`).toBe(false);
      expect(catchAllowed(c, null), id).toBe(false);
    }
    // The first midday fish: hours 9 to 17 had none before.
    expect(getCatchType('sunspot_bream').when).toEqual({ hours: [11, 15] });
    expect(CATCH_TYPES.filter((c) => c.rank === 'legendary' && c.kind === 'fish').map((c) => c.id)).toEqual(['old_king_barbel', 'northlight_char', 'cask_carp', 'big_tipper', 'rainbow_wrasse', 'nightsky_betta']);
  });

  it('4 flotsam things in the base table (weight 1 like every thing), values inside today\'s thing bands; the message bottle carries its line', () => {
    expect(MI12_THINGS.map((id) => [id, getCatchType(id).rank, getCatchType(id).baseValue])).toEqual([
      ['cork_float', 'common', 2], ['rusty_key', 'rare', 14], ['message_bottle', 'rare', 12], ['seaglass_heart', 'ultra_rare', 70],
    ]);
    for (const id of MI12_THINGS) {
      const c = getCatchType(id);
      expect(c.kind, id).toBe('thing');
      expect(c.weight, id).toBe(1);
      expect(c.only, id).toBeUndefined();
      expect(BASE_CATCH_TYPES.some((b) => b.id === id), id).toBe(true);
      expect(getMaterialType(id as MaterialId).group, id).toBe('thing');
    }
    expect(getCatchType('message_bottle').line).toMatch(/^A note/);
  });

  it('rank odds still sum to 100 and the rank mix of a cast never moves; value per hour never rises (the wait carries it)', () => {
    expect(Object.values(RANK_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
    for (const tier of WATER_TIERS) {
      const base = waterCatchTable(tier);
      expect(base.reduce((a, l) => a + l.chance, 0)).toBeCloseTo(1, 9);
      const baseRate = catchValue(base) / tierCycleMs(tier);
      for (const [id, cond] of Object.entries(WHEN)) {
        const pool = castPoolOf(cond);
        expect(pool.some((c) => c.id === id), id).toBe(true);
        const front = frontOf('meadow', [], cond);
        const table = waterCatchTable(tier, front, {}, pool);
        expect(table.reduce((a, l) => a + l.chance, 0), `${tier.id} ${id}`).toBeCloseTo(1, 9);
        const mix = byRank(table);
        for (const [rank, p] of Object.entries(byRank(base))) expect(mix[rank], `${tier.id} ${id} ${rank}`).toBeCloseTo(p, 9);
        const wait = Math.max(1, tier.waitMult) * regionWaitMult(tier, front, pool);
        expect(catchValue(table) / tierCycleMs(tier, wait), `${tier.id} ${id}`).toBeLessThanOrEqual(baseRate * (1 + 1e-9));
      }
    }
  });
});

describe("MI-14 Bard's Corner (9 stage and music pieces)", () => {
  it('9 pieces, appeal = the median of their rank, one row each', () => {
    expect(BARDS_CORNER_PIECES).toHaveLength(9);
    for (const id of BARDS_CORNER_PIECES) {
      const t = getFurnitureType(id);
      expect(FURNITURE_TYPES.filter((x) => x.id === id), id).toHaveLength(1);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(t.theme, id).toBe('tavern');
    }
    expect(BARDS_CORNER_PIECES.map((id) => getFurnitureType(id).rank)).toEqual(['common', 'common', 'common', 'common', 'rare', 'rare', 'rare', 'ultra_rare', 'rare']);
  });

  it('sources as the plan: stage boards at Hook & Kettle, song stand + footlights at the Tinker\'s Rack (gem sinks), five workshop recipes, the hurdy-gurdy by one special splice', () => {
    const sold: Record<string, string> = { stage_boards: 'hook_kettle', song_stand: 'tinker_rack', footlights: 'tinker_rack' };
    for (const [id, stall] of Object.entries(sold)) {
      expect(getFurnitureType(id).inCatalog, id).toBe(true);
      expect(stallOfItem('furniture', id), id).toBe(stall);
    }
    const crafted: Record<string, Partial<Record<MaterialId, number>>> = {
      hand_drum: { wood: 3, cloth: 2, planks: 1 },
      lute_stand: { planks: 3, cloth: 1, resin: 1 },
      whistle_rack: { wood: 2, copper_bar: 1, planks: 1 },
      stage_curtain: { cloth: 6, red_dye: 2, planks: 1 },
      applause_bell: { copper_bar: 2, planks: 1 },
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
    expect(getFurnitureType('hurdy_gurdy').inCatalog).toBe(false);
    expect(RECIPES.some((r) => r.makes === 'hurdy_gurdy')).toBe(false);
    expect(spliceResult('wine_rack_seed' as SeedId, 'hopvine_seed' as SeedId)).toBe('hurdy_gurdy_seed');
    expect(spliceResult('hopvine_seed' as SeedId, 'wine_rack_seed' as SeedId)).toBe('hurdy_gurdy_seed');
    expect(poolResultSeeds()).not.toContain('hurdy_gurdy_seed');
    expect(seedGrows('hurdy_gurdy_seed' as SeedId)).toEqual({ kind: 'furniture', id: 'hurdy_gurdy' });
  });

  it('tunes are data: every music piece names a tune in tunes.json (Hz, ms notes); toggles and lights as the plan', () => {
    const music = BARDS_CORNER_PIECES.filter((id) => getFurnitureType(id).use === 'music');
    expect(music).toEqual(['hand_drum', 'lute_stand', 'whistle_rack', 'hurdy_gurdy', 'applause_bell']);
    const tunes = music.map((id) => getFurnitureType(id).tune!);
    expect(new Set(tunes).size).toBe(tunes.length);
    for (const tune of tunes) {
      const notes = TUNES[tune];
      expect(notes, tune).toBeDefined();
      expect(notes!.length, tune).toBeGreaterThanOrEqual(4);
      for (const [hz, ms] of notes!) {
        expect(hz, tune).toBeGreaterThan(50);
        expect(hz, tune).toBeLessThan(4000);
        expect(ms, tune).toBeGreaterThan(0);
      }
      expect(notes!.reduce((a, n) => a + n[1], 0), tune).toBeLessThanOrEqual(8000);
    }
    expect(getFurnitureType('footlights')).toMatchObject({ use: 'toggle' });
    expect(getFurnitureType('footlights').light).toBeDefined();
    expect(getFurnitureType('stage_curtain')).toMatchObject({ use: 'toggle', wall: true });
    expect(getFurnitureType('hurdy_gurdy').light).toBeDefined();
    expect(getFurnitureType('stage_boards')).toMatchObject({ blocks: false, w: 64, d: 64 });
    expect(getFurnitureType('applause_bell')).toMatchObject({ onSurface: true, freeOnSurface: true });
  });

  it('crafting the applause bell only eats materials (no gems, no gold) and gives one piece', () => {
    const s = fresh();
    const inputs = getRecipe('applause_bell').inputs;
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, ...inputs } } };
    const next = craft(getRecipe('applause_bell'), rich, 3000)!;
    expect(next).not.toBeNull();
    expect(next.player.wallet).toEqual(rich.player.wallet);
    expect(next.items.filter((i) => i.typeId === 'applause_bell')).toHaveLength(1);
    for (const m of Object.keys(inputs)) expect(next.player.materials[m as MaterialId] ?? 0, m).toBe(s.player.materials[m as MaterialId] ?? 0);
  });
});
