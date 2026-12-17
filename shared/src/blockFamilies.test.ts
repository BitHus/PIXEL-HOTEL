import { describe, expect, it } from 'vitest';
import baseData from '../data/blocks.json';
import { BLOCK_WORKS, FAMILY_BLOCKS, FAMILY_CELLS, FAMILY_RECIPES, familyCell, isFamilyBlock, isFamilySeed, workChain, workRuleCards, workRuleLine, worksGrids, worksProgress, WORK_LABELS, FAMILY_LABELS, cellParents } from './blockFamilies.ts';
import { BLOCK_TYPES, getBlockType } from './blockTypes.ts';
import { REALM_BLOCK_DROPS, REALM_TERRAIN_SEEDS } from './config.ts';
import { getMaterialType } from './materials.ts';
import { packPool } from './packs.ts';
import { terrainSeed } from './realm/punch.ts';
import { isSpecialOnlySeed, isStarterSeed, seedGrowMs, seedRank } from './seeds.ts';
import { SPLICE_RECIPES, pairKey } from './spliceData.ts';
import { poolResultSeeds, spliceResult } from './spliceRule.ts';
import type { Rank, SeedId } from './types.ts';

const OLD = new Set((baseData as { id: string }[]).map((b) => b.id));
const seed = (id: string): SeedId => `${id}_seed` as SeedId;

describe('the splice tree S1 (docs/PLAN-SPLICE-TREE.md 3)', () => {
  it('adds 24 + 39 blocks after the 80 of blocks.json, every one new, specialOnly, with its own seed', () => {
    expect(FAMILY_BLOCKS).toHaveLength(24 + 39); // S1 + S2
    expect(BLOCK_TYPES.slice(80).map((b) => b.id)).toEqual(FAMILY_BLOCKS.map((b) => b.id));
    for (const b of FAMILY_BLOCKS) {
      expect(OLD.has(b.id), b.id).toBe(false);
      expect(b.specialOnly, b.id).toBe(true);
      expect(b.seedId).toBe(seed(b.id));
      expect(isFamilyBlock(b.id) && isFamilySeed(seed(b.id))).toBe(true);
      expect(getMaterialType(seed(b.id)).group).toBe('seed');
    }
    expect(isFamilyBlock('stone') || isFamilySeed('stone_seed') || isFamilyBlock('mossy_stone')).toBe(false);
  });

  it('no new seed joins the general rule pool, so no old pair can move (the lock test proves every old pair)', () => {
    const pool = new Set(poolResultSeeds());
    for (const b of FAMILY_BLOCKS) {
      expect(pool.has(seed(b.id)), b.id).toBe(false);
      expect(isSpecialOnlySeed(seed(b.id))).toBe(true);
    }
  });

  it('the bases multiply and come from the land and the Block Seeds Pack; the agents and worked blocks only by splicing', () => {
    const bases = ['sand', 'chalk', 'flint', 'kaolin', 'bog_oak'];
    const seedsPack = new Set(packPool('seeds').map((i) => i.id));
    const blocksPack = new Set(packPool('blocks').map((i) => i.id));
    for (const id of bases) {
      const b = getBlockType(id);
      expect(b.basic && b.rank === 'common' && !b.spliceOnly).toBe(true);
      expect(seedsPack.has(seed(id)) && isStarterSeed(seed(id))).toBe(true);
      expect(seedGrowMs(seed(id))).toBe(b.growMs);
    }
    for (const id of ['mortar', 'grit', 'lichen', 'glaze', 'whetstone', 'rock_salt']) {
      expect(getBlockType(id).spliceOnly).toBe(true);
      expect(seedsPack.has(seed(id))).toBe(false);
      expect(blocksPack.has(id)).toBe(true); // plan 2.8: the agents are in the Random Blocks pool, the worked blocks never
    }
    for (const c of FAMILY_CELLS.filter((x) => !x.existing)) {
      expect(blocksPack.has(c.id) || seedsPack.has(seed(c.id)), c.id).toBe(false);
      expect(getBlockType(c.id).spliceOnly).toBe(true);
    }
  });

  it('every recipe holds at least one new seed, never repeats a splice.json pair, and the rule obeys it', () => {
    const old = new Set(SPLICE_RECIPES.map((r) => pairKey(r.a, r.b)));
    const keys = FAMILY_RECIPES.map((r) => pairKey(r.a, r.b));
    expect(new Set(keys).size).toBe(keys.length);
    expect(FAMILY_RECIPES).toHaveLength(3 + 18 + 4 + 33); // S1: 3 agents + 18 cells; S2: terracotta + 3 agents + 33 cells
    for (const r of FAMILY_RECIPES) {
      expect(isFamilySeed(r.a) || isFamilySeed(r.b), `${r.a} + ${r.b}`).toBe(true);
      expect(old.has(pairKey(r.a, r.b))).toBe(false);
      expect(spliceResult(r.a, r.b)).toBe(r.result);
      expect(spliceResult(r.b, r.a)).toBe(r.result);
    }
    expect(spliceResult('sand_seed', 'chalk_seed')).toBe('mortar_seed');
    expect(spliceResult('stone_seed', 'mortar_seed')).toBe('stone_bricks_seed');
    expect(spliceResult('stone_bricks_seed', 'lichen_seed')).toBe('mossy_stone_bricks_seed');
    expect(spliceResult('stone_seed', 'dirt_seed')).toBe('mossy_stone_seed'); // the existing cell keeps its old recipe, no second route
    expect(FAMILY_RECIPES.some((r) => r.result === 'mossy_stone_seed')).toBe(false);
  });

  it('rank = depth: the higher of material and work, a second work lifts common to rare; depth 3 from sand', () => {
    const order: Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];
    for (const c of FAMILY_CELLS.filter((x) => !x.existing)) {
      const m = getBlockType(c.m);
      const r = getBlockType(c.id).rank;
      const floor = BLOCK_WORKS[c.w]!.rankFloor;
      const top = order[Math.max(order.indexOf(m.rank), order.indexOf(floor))]!;
      if (familyCell(c.m)) expect(r, c.id).toBe(top === 'common' ? 'rare' : top);
      else expect(r, c.id).toBe(top);
    }
    expect(seedRank('stone_bricks_seed')).toBe('common');
    expect(seedRank('marble_bricks_seed')).toBe('rare');
    expect(seedRank('granite_tiles_seed')).toBe('rare');
    expect(workChain('mossy_stone_bricks')).toEqual({ root: 'stone', works: ['bricks', 'mossy'] });
    expect(workChain('stone')).toEqual({ root: 'stone', works: [] });
  });

  it('reuses the numbers of the old blocks: hardness, value and grow time of every new block sit inside the range of its rank today', () => {
    const old = BLOCK_TYPES.slice(0, 80);
    for (const b of FAMILY_BLOCKS) {
      const same = old.filter((o) => o.rank === b.rank);
      expect(b.hardness, b.id).toBeGreaterThanOrEqual(Math.min(...same.map((o) => o.hardness)));
      expect(b.hardness, b.id).toBeLessThanOrEqual(Math.max(...same.map((o) => o.hardness)));
      expect(b.baseValue, b.id).toBeGreaterThanOrEqual(Math.min(...same.map((o) => o.baseValue)));
      expect(b.baseValue, b.id).toBeLessThanOrEqual(Math.max(...same.map((o) => o.baseValue)));
      if (b.growMs !== undefined) expect(old.some((o) => o.basic && o.growMs === b.growMs), b.id).toBe(true);
    }
    for (const w of Object.values(BLOCK_WORKS)) expect(getBlockType(w.agent).rank).toBe('common');
  });

  it('a Book rule card opens with the first block of a work and names only what was found', () => {
    const name = (id: string): string => getMaterialType(id as never).name;
    expect(workRuleCards({}, name)).toEqual([]);
    expect(workRuleCards({ mossy_stone: { count: 1, firstSeenAt: 0 } }, name)).toEqual([]); // the old mossy stone is made another way
    const cards = workRuleCards({ stone_bricks: { count: 1, firstSeenAt: 0 } }, name);
    expect(cards.map((c) => c.work)).toEqual(['bricks']);
    expect(cards[0]!.entries.find((e) => e.cell === 'stone_bricks')!.name).toBe('Stone bricks');
    expect(cards[0]!.entries.find((e) => e.cell === 'granite_bricks')!.name).toBeNull();
    expect(workRuleLine(cards[0]!, name)).toBe('Mortar makes bricks: Stone block (Stone bricks), Rose granite ?, Sandstone ?, Chalk ?, Flint ?, Marble ?');
  });

  it('wild stone and sand pop a base seed on one roll at the common seed chance; other kinds never roll', () => {
    const at = (x: number) => () => x;
    const run = (kind: string, x: number): Record<string, number> => {
      const m: Record<string, number> = {};
      terrainSeed(kind, m, at(x));
      return m;
    };
    expect(run('t:stone', 0)).toEqual({ chalk_seed: 1 });
    expect(run('t:stone', 0.03)).toEqual({ flint_seed: 1 });
    expect(run('t:stone', 0.05)).toEqual({});
    expect(run('t:sand', 0.049)).toEqual({ sand_seed: 1 });
    expect(run('stone', 0)).toEqual({}); // a placed block is not wild
    expect(run('t:dirt', 0.04)).toEqual({ bog_oak_seed: 1 }); // S2
    expect(run('t:clay', 0)).toEqual({ kaolin_seed: 1 });
    expect(run('t:clay', 0.05)).toEqual({});
    let calls = 0;
    terrainSeed('grass', {}, () => (calls++, 0));
    expect(calls).toBe(0);
    for (const finds of Object.values(REALM_TERRAIN_SEEDS)) expect(finds.reduce((s, f) => s + f.chance, 0)).toBeCloseTo(REALM_BLOCK_DROPS.common.seed, 10);
  });
});

describe('the splice tree S2: wood and made materials, tiles / carved / weathered (docs/PLAN-SPLICE-TREE.md 3)', () => {
  const s2 = FAMILY_BLOCKS.slice(24);
  it('39 new blocks: kaolin and bog oak multiply (found in wild clay and dirt), terracotta and the three agents are spliced from kaolin', () => {
    expect(s2).toHaveLength(39);
    expect(s2.slice(0, 6).map((b) => b.id)).toEqual(['kaolin', 'bog_oak', 'terracotta', 'glaze', 'whetstone', 'rock_salt']);
    expect(getBlockType('kaolin').basic && getBlockType('bog_oak').basic).toBe(true);
    expect(getBlockType('terracotta').spliceOnly && !getBlockType('terracotta').inPack).toBe(true);
    expect(spliceResult('clay_seed', 'kaolin_seed')).toBe('terracotta_seed');
    expect(spliceResult('sand_seed', 'kaolin_seed')).toBe('glaze_seed');
    expect(spliceResult('flint_seed', 'kaolin_seed')).toBe('whetstone_seed');
    expect(spliceResult('chalk_seed', 'kaolin_seed')).toBe('rock_salt_seed');
    expect(BLOCK_WORKS.tiles!.agent).toBe('glaze');
    expect(BLOCK_WORKS.carved!.agent).toBe('whetstone');
    expect(BLOCK_WORKS.weathered!.agent).toBe('rock_salt');
  });

  it('every S2 recipe holds an S2 seed, so no pair that already shipped (S1 included, splice.lock.json) changes', () => {
    const s2Seeds = new Set(s2.map((b) => seed(b.id)));
    const recipes = FAMILY_RECIPES.filter((r) => s2Seeds.has(r.result));
    expect(recipes).toHaveLength(37);
    for (const r of recipes) expect(s2Seeds.has(r.a) || s2Seeds.has(r.b), `${r.a} + ${r.b}`).toBe(true);
  });

  it('carved is rare by its floor; tiles and weathered keep the material rank; a second work lifts to rare; depth 4 from kaolin', () => {
    expect(seedRank('carved_planks_seed')).toBe('rare');
    expect(seedRank('parquet_seed')).toBe('common');
    expect(seedRank('weathered_stone_seed')).toBe('common');
    expect(seedRank('verdigris_seed')).toBe('rare'); // copper is rare
    expect(seedRank('worn_parquet_seed')).toBe('rare');
    expect(seedRank('weathered_stone_bricks_seed')).toBe('rare');
    expect(workChain('mossy_carved_stone')).toEqual({ root: 'stone', works: ['carved', 'mossy'] });
    expect(workChain('carved_porcelain')).toEqual({ root: 'kaolin', works: ['tiles', 'carved'] });
    expect(spliceResult('porcelain_seed', 'whetstone_seed')).toBe('carved_porcelain_seed');
    expect(seedGrowMs('carved_planks_seed')).toBe(seedGrowMs('marble_bricks_seed')); // rare grows like a rare
  });

  it('the Block works grids: one per root family, rows = materials, columns = the works used there; every cell once', () => {
    const grids = worksGrids({ parquet: { count: 1 } });
    expect(grids.map((g) => g.family)).toEqual(['stone', 'soil', 'wood', 'metal']);
    const wood = grids.find((g) => g.family === 'wood')!;
    expect(wood.works).toEqual(['tiles', 'carved', 'weathered']);
    const planks = wood.rows.find((r) => r.material === 'planks')!;
    expect(planks.cells).toEqual([{ id: 'parquet', found: true }, { id: 'carved_planks', found: false }, { id: 'weathered_planks', found: false }]);
    expect(wood.rows.find((r) => r.material === 'parquet')!.cells).toEqual([null, null, { id: 'worn_parquet', found: false }]);
    const ids = grids.flatMap((g) => g.rows.flatMap((r) => r.cells.filter((c) => c !== null).map((c) => c!.id)));
    expect(ids.sort()).toEqual(FAMILY_CELLS.map((c) => c.id).sort());
    expect(worksProgress({ parquet: { count: 1 }, mossy_stone: { count: 2 }, stone: { count: 9 } })).toEqual({ found: 2, total: FAMILY_CELLS.length });
    for (const g of grids) {
      expect(FAMILY_LABELS[g.family], g.family).toBeDefined();
      for (const w of g.works) expect(WORK_LABELS[w], w).toBeDefined();
    }
    expect(cellParents('mossy_carved_stone')).toEqual({ material: 'carved_stone', agent: 'lichen' });
    expect(cellParents('mossy_stone')).toBeUndefined();
  });

  it('the rule cards of the new works name the agent and the verb', () => {
    const name = (id: string): string => getMaterialType(id as never).name;
    const cards = workRuleCards({ carved_stone: { count: 1, firstSeenAt: 0 } }, name);
    expect(cards.map((c) => c.work)).toEqual(['carved']);
    expect(workRuleLine(cards[0]!, name)).toBe('Whetstone makes carvings: Plank block ?, Oak log ?, Bog oak ?, Stone block (Carved stone), Rose granite ?, Sandstone ?, Chalk ?, Marble ?, Terracotta ?, Brick block ?, Stone bricks ?, Porcelain tiles ?');
  });
});
