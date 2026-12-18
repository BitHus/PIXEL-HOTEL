import { describe, expect, it } from 'vitest';
import baseData from '../data/blocks.json';
import { BLOCK_WORKS, FAMILY_BLOCKS, FAMILY_CELLS, FAMILY_RECIPES, familyCell, formOf, isDyeWork, isFamilyBlock, isFamilySeed, isFormWork, isRareWork, workChain, workRuleCards, workRuleLine, worksGrids, worksProgress, WORK_LABELS, FAMILY_LABELS, cellParents } from './blockFamilies.ts';
import { BLOCK_TYPES, getBlockType } from './blockTypes.ts';
import { REALM_AGENT_FINDS, REALM_BLOCK_DROPS, REALM_TERRAIN_SEEDS, WILD_SEEDS } from './config.ts';
import { getMaterialType } from './materials.ts';
import { packPool } from './packs.ts';
import { placedKind, realmNoTop, realmShapeOf } from './realm/kinds.ts';
import { terrainSeed } from './realm/punch.ts';
import { isSpecialOnlySeed, isStarterSeed, seedGrowMs, seedRank } from './seeds.ts';
import { isWallShape, shapeOf } from './blockShapes.ts';
import { SPLICE_RECIPES, pairKey } from './spliceData.ts';
import { poolResultSeeds, spliceResult } from './spliceRule.ts';
import type { Rank, SeedId } from './types.ts';

const OLD = new Set((baseData as { id: string }[]).map((b) => b.id));
const seed = (id: string): SeedId => `${id}_seed` as SeedId;

describe('the splice tree S1 (docs/PLAN-SPLICE-TREE.md 3)', () => {
  it('adds 24 + 39 blocks after the 80 of blocks.json, every one new, specialOnly, with its own seed', () => {
    expect(FAMILY_BLOCKS).toHaveLength(24 + 39 + 40 + 51 + 23); // S1 + S2 + S3 + S4 + S5
    expect(BLOCK_TYPES.slice(80, 80 + FAMILY_BLOCKS.length).map((b) => b.id)).toEqual(FAMILY_BLOCKS.map((b) => b.id));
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
    expect(FAMILY_RECIPES).toHaveLength(3 + 18 + 4 + 33 + 6 + 33 + 3 + 47 + 20); // S1: 3 agents + 18 cells; S2: terracotta + 3 agents + 33 cells; S3: 6 mixes + 33 dyed; S4: 3 form agents + 47 shapes; S5: 20 rare works (the agents are found)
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
    // S5: only a RARE work's agent is scarce (rare or ultra rare, found, never multiplies); every other agent is common
    for (const w of Object.values(BLOCK_WORKS)) expect(getBlockType(w.agent).rank === 'common', w.agent).toBe(w.rare !== true);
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
    terrainSeed('t:path', {}, () => (calls++, 0)); // S3 gave the wild grass its dye plants (below); a path still never rolls
    expect(calls).toBe(0);
    for (const finds of Object.values(REALM_TERRAIN_SEEDS)) expect(finds.reduce((s, f) => s + f.chance, 0)).toBeCloseTo(REALM_BLOCK_DROPS.common.seed, 10);
  });
});

describe('the splice tree S2: wood and made materials, tiles / carved / weathered (docs/PLAN-SPLICE-TREE.md 3)', () => {
  const s2 = FAMILY_BLOCKS.slice(24, 24 + 39);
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
    expect(grids.map((g) => g.family)).toEqual(['stone', 'soil', 'wood', 'metal', 'dyed', 'forms', 'rare']);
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

describe('the splice tree S3: pigments, colour mixing and the dyed families (docs/PLAN-SPLICE-TREE.md 3)', () => {
  const s3 = FAMILY_BLOCKS.slice(24 + 39, 24 + 39 + 40);
  const dyes = ['red', 'yellow', 'blue', 'orange', 'green', 'purple', 'black'];
  it('40 new blocks: madder, weld and woad multiply (wild grass, Block Seeds Pack); the mixed pigments only by splicing', () => {
    expect(s3).toHaveLength(40);
    expect(s3.slice(0, 7).map((b) => b.id)).toEqual(['madder', 'weld', 'woad', 'marigold', 'sap_green', 'mulberry', 'gall_ink']);
    const seedsPack = new Set(packPool('seeds').map((i) => i.id));
    const blocksPack = new Set(packPool('blocks').map((i) => i.id));
    for (const id of ['madder', 'weld', 'woad']) {
      const b = getBlockType(id);
      expect(b.basic && b.rank === 'common' && !b.spliceOnly).toBe(true);
      expect(seedsPack.has(seed(id)) && blocksPack.has(id) && isStarterSeed(seed(id))).toBe(true);
    }
    for (const id of ['marigold', 'sap_green', 'mulberry', 'gall_ink']) {
      expect(getBlockType(id).spliceOnly && getBlockType(id).rank === 'common').toBe(true);
      expect(seedsPack.has(seed(id)) || blocksPack.has(id), id).toBe(false); // mixing is the only way: plan 2.8 packs hold the FOUND pigments
    }
    expect(Object.keys(BLOCK_WORKS).filter(isDyeWork)).toEqual(dyes);
  });

  it('colour mixing: two primaries make the secondary, a colour and its opposite make black (three ways)', () => {
    expect(spliceResult('madder_seed', 'weld_seed')).toBe('marigold_seed');
    expect(spliceResult('woad_seed', 'weld_seed')).toBe('sap_green_seed');
    expect(spliceResult('madder_seed', 'woad_seed')).toBe('mulberry_seed');
    expect(spliceResult('marigold_seed', 'woad_seed')).toBe('gall_ink_seed');
    expect(spliceResult('madder_seed', 'sap_green_seed')).toBe('gall_ink_seed');
    expect(spliceResult('weld_seed', 'mulberry_seed')).toBe('gall_ink_seed');
  });

  it('every S3 recipe holds an S3 seed (S1 and S2 pairs are locked), each pigment dyes its materials, names say the colour', () => {
    const s3Seeds = new Set(s3.map((b) => seed(b.id)));
    const recipes = FAMILY_RECIPES.filter((r) => s3Seeds.has(r.result));
    expect(recipes).toHaveLength(6 + 33);
    for (const r of recipes) expect(s3Seeds.has(r.a) || s3Seeds.has(r.b), `${r.a} + ${r.b}`).toBe(true);
    expect(spliceResult('mortar_seed', 'madder_seed')).toBe('red_plaster_seed');
    expect(spliceResult('planks_seed', 'gall_ink_seed')).toBe('tarred_planks_seed');
    expect(spliceResult('porcelain_seed', 'woad_seed')).toBe('blue_porcelain_seed');
    expect(spliceResult('woven_rug_seed', 'sap_green_seed')).toBe('green_rug_seed');
    expect(spliceResult('roof_tiles_seed', 'mulberry_seed')).toBe('purple_roof_tiles_seed');
    expect(getBlockType('red_plaster').name).toBe('Red plaster');
    expect(getBlockType('blue_roof_tiles').name).toBe('Blue roof tiles');
    expect(getBlockType('orange_rug').name).toBe('Orange rug');
    const dyed = FAMILY_CELLS.filter((c) => isDyeWork(c.w));
    expect(dyed).toHaveLength(33);
    // a red rug and red roof tiles would only repeat the old woven rug and roof tiles: not on the allow-list
    expect(familyCell('red_rug') ?? familyCell('red_roof_tiles')).toBeUndefined();
    for (const c of dyed) expect(getBlockType(c.id).icon.colors[0], c.id).toBe(BLOCK_WORKS[c.w]!.color === getBlockType(c.m).icon.colors[0] ? BLOCK_WORKS[c.w]!.alt : BLOCK_WORKS[c.w]!.color);
  });

  it('rank = depth: dyed plaster, planks, rugs and roofs stay common, dyed porcelain (a second work) is rare', () => {
    expect(seedRank('red_plaster_seed')).toBe('common');
    expect(seedRank('black_rug_seed')).toBe('common');
    expect(seedRank('blue_porcelain_seed')).toBe('rare');
    expect(workChain('blue_porcelain')).toEqual({ root: 'kaolin', works: ['tiles', 'blue'] });
    expect(seedGrowMs('red_porcelain_seed')).toBe(seedGrowMs('marble_bricks_seed'));
  });

  it('wild grass pops one dye plant seed on one roll at the common seed chance', () => {
    const run = (x: number): Record<string, number> => {
      const m: Record<string, number> = {};
      terrainSeed('grass', m, () => x);
      return m;
    };
    expect(run(0)).toEqual({ madder_seed: 1 });
    expect(run(0.025)).toEqual({ weld_seed: 1 });
    expect(run(0.04)).toEqual({ woad_seed: 1 });
    expect(run(0.05)).toEqual({});
  });

  it('the Book: the dyed blocks have one grid (rows = plaster, planks, rug, roof tiles, porcelain; seven colour columns); the rule card says dyes', () => {
    const dyedGrid = worksGrids({}).find((g) => g.family === 'dyed')!;
    expect(dyedGrid.works).toEqual(dyes);
    expect(dyedGrid.rows.map((r) => r.material)).toEqual(['mortar', 'planks', 'woven_rug', 'roof_tiles', 'porcelain']);
    expect(dyedGrid.rows.find((r) => r.material === 'woven_rug')!.cells[0]).toBeNull();
    for (const w of dyes) expect(WORK_LABELS[w]).toBeDefined();
    expect(FAMILY_LABELS.dyed).toBe('Dyed');
    const name = (id: string): string => getMaterialType(id as never).name;
    const cards = workRuleCards({ red_plaster: { count: 1, firstSeenAt: 0 } }, name);
    expect(workRuleLine(cards[0]!, name)).toBe('Madder dyes red: Mortar (Red plaster), Plank block ?, Porcelain tiles ?');
    expect(cellParents('tarred_planks')).toEqual({ material: 'planks', agent: 'gall_ink' });
  });
});

describe('the splice tree S4: shapes (stairs, slab, post) on 17 materials (docs/PLAN-SPLICE-TREE.md 2.2 FORMS)', () => {
  const s4 = FAMILY_BLOCKS.slice(24 + 39 + 40, 24 + 39 + 40 + 51);
  const forms = FAMILY_CELLS.filter((c) => isFormWork(c.w));
  it('51 new blocks: slate multiplies (wild granite, Block Seeds Pack); the form agents tread, ledge and stake are spliced from slate', () => {
    expect(s4).toHaveLength(51);
    expect(s4.slice(0, 4).map((b) => b.id)).toEqual(['slate', 'tread', 'ledge', 'stake']);
    const slate = getBlockType('slate');
    expect(slate.basic && slate.rank === 'common' && !slate.spliceOnly).toBe(true);
    expect(isStarterSeed('slate_seed') && packPool('seeds').some((i) => i.id === 'slate_seed')).toBe(true);
    expect(spliceResult('slate_seed', 'planks_seed')).toBe('tread_seed');
    expect(spliceResult('slate_seed', 'chalk_seed')).toBe('ledge_seed');
    expect(spliceResult('slate_seed', 'bog_oak_seed')).toBe('stake_seed');
    const blocksPack = new Set(packPool('blocks').map((i) => i.id));
    for (const id of ['tread', 'ledge', 'stake']) expect(getBlockType(id).spliceOnly && blocksPack.has(id), id).toBe(true);
    expect(Object.keys(BLOCK_WORKS).filter(isFormWork)).toEqual(['stairs', 'slab', 'post']);
    expect([BLOCK_WORKS.stairs!.agent, BLOCK_WORKS.slab!.agent, BLOCK_WORKS.post!.agent]).toEqual(['tread', 'ledge', 'stake']);
  });

  it('wild granite pops a slate seed on one roll at the common seed chance', () => {
    const run = (x: number): Record<string, number> => {
      const m: Record<string, number> = {};
      terrainSeed('t:granite', m, () => x);
      return m;
    };
    expect(run(0)).toEqual({ slate_seed: 1 });
    expect(run(0.05)).toEqual({});
  });

  it('every form cell takes its shape and its material (formOf), named by the material; the two old shaped blocks keep their own recipe', () => {
    expect(forms).toHaveLength(49);
    expect(forms.filter((c) => c.existing).map((c) => c.id)).toEqual(['plank_stairs', 'stone_slab']);
    for (const c of forms) {
      const f = formOf(c.id)!;
      expect(f, c.id).toEqual({ form: BLOCK_WORKS[c.w]!.form, material: c.m });
      if (c.existing) continue;
      expect(shapeOf(c.id), c.id).toBe(f.form);
      expect(spliceResult(seed(c.m), seed(BLOCK_WORKS[c.w]!.agent))).toBe(seed(c.id));
    }
    expect(formOf('stone')).toBeUndefined();
    expect(formOf('stone_bricks')).toBeUndefined();
    expect(getBlockType('granite_stairs').name).toBe('Granite stairs');
    expect(getBlockType('stone_brick_slab').name).toBe('Stone brick slab');
    expect(getBlockType('plank_post').name).toBe('Plank post');
    expect(getBlockType('mossy_stone_brick_stairs').name).toBe('Mossy stone brick stairs');
    expect(isWallShape(shapeOf('marble_post'))).toBe(true); // a post is a wall in rooms
    expect(FAMILY_RECIPES.some((r) => r.result === 'plank_stairs_seed' || r.result === 'stone_slab_seed')).toBe(false);
  });

  it('every S4 recipe holds an S4 seed (S1-S3 pairs are locked); hardness of the material, a slab and a post a little cheaper', () => {
    const s4Seeds = new Set(s4.map((b) => seed(b.id)));
    const recipes = FAMILY_RECIPES.filter((r) => s4Seeds.has(r.result));
    expect(recipes).toHaveLength(3 + 47);
    for (const r of recipes) expect(s4Seeds.has(r.a) || s4Seeds.has(r.b), `${r.a} + ${r.b}`).toBe(true);
    for (const c of forms.filter((x) => !x.existing)) {
      const b = getBlockType(c.id);
      const m = getBlockType(c.m);
      expect(b.hardness, c.id).toBe(m.hardness);
      expect(b.baseValue, c.id).toBe(m.baseValue + BLOCK_WORKS[c.w]!.value);
    }
  });

  it('rank = depth: a shape keeps its material rank, a shape of a worked material is rare (it LOOKS rare: blockLooks rarity by rank)', () => {
    expect(seedRank('granite_stairs_seed')).toBe('common');
    expect(seedRank('slate_slab_seed')).toBe('common');
    expect(seedRank('marble_post_seed')).toBe('rare'); // marble is rare
    expect(seedRank('stone_brick_stairs_seed')).toBe('rare'); // a second work
    expect(seedRank('mossy_stone_brick_slab_seed')).toBe('rare');
    expect(workChain('mossy_stone_brick_post')).toEqual({ root: 'stone', works: ['bricks', 'mossy', 'post'] });
  });

  it('the Book: one Shapes grid (rows = 17 materials, columns stairs / slab / post); the rule card says makes', () => {
    const g = worksGrids({ granite_slab: { count: 1 } }).find((x) => x.family === 'forms')!;
    expect(g.works).toEqual(['stairs', 'slab', 'post']);
    expect(g.rows).toHaveLength(17);
    expect(g.rows.find((r) => r.material === 'granite')!.cells).toEqual([{ id: 'granite_stairs', found: false }, { id: 'granite_slab', found: true }, { id: 'granite_post', found: false }]);
    expect(g.rows.find((r) => r.material === 'thatch')!.cells[2]).toBeNull(); // no thatch post
    expect(FAMILY_LABELS.forms).toBe('Shapes');
    const name = (id: string): string => getMaterialType(id as never).name;
    const cards = workRuleCards({ granite_slab: { count: 1, firstSeenAt: 0 } }, name);
    expect(cards.map((c) => c.work)).toEqual(['slab']);
    expect(workRuleLine(cards[0]!, name)).toMatch(/^Ledge makes slabs: Slate \?, Cobblestone \?, Rose granite \(Granite slab\), /);
  });

  it('on the land: a slab is a half block "<id>@h", a post a pillar, stairs keep a facing; nothing goes on top of any', () => {
    expect(placedKind('granite_slab')).toBe('granite_slab@h');
    expect(placedKind('granite_stairs', 3)).toBe('granite_stairs@3');
    expect(placedKind('granite_post')).toBe('granite_post');
    expect(placedKind('stone_slab')).toBe('stone_slab'); // the old slab stays a full land cube
    expect(realmShapeOf('granite_slab@h')).toBe('slab');
    expect(realmShapeOf('granite_post')).toBe('post');
    expect(realmShapeOf('granite')).toBeNull();
    for (const k of ['granite_slab@h', 'granite_post', 'granite_stairs@0']) expect(realmNoTop(k), k).toBe(true);
    expect(realmNoTop('granite')).toBe(false);
  });
});

describe('the splice tree S5: the rare works rimed / ember / gilded and their scarce found agents (docs/PLAN-SPLICE-TREE.md 2.2 WORKS)', () => {
  const s5 = FAMILY_BLOCKS.slice(24 + 39 + 40 + 51);
  const rare = FAMILY_CELLS.filter((c) => isRareWork(c.w));
  it('23 new blocks: rime (rare), cinder and gilt (ultra rare) are FOUND: no recipe, never multiply, in no pack; 20 cells', () => {
    expect(s5).toHaveLength(23);
    expect(s5.slice(0, 3).map((b) => b.id)).toEqual(['rime', 'cinder', 'gilt']);
    expect(s5.slice(0, 3).map((b) => b.rank)).toEqual(['rare', 'ultra_rare', 'ultra_rare']);
    const seedsPack = new Set(packPool('seeds').map((i) => i.id));
    const blocksPack = new Set(packPool('blocks').map((i) => i.id));
    for (const id of ['rime', 'cinder', 'gilt']) {
      const b = getBlockType(id);
      expect(b.basic === true || b.spliceOnly === true, id).toBe(false);
      expect(seedsPack.has(seed(id)) || blocksPack.has(id), id).toBe(false);
      expect(FAMILY_RECIPES.some((r) => r.result === seed(id)), id).toBe(false);
      expect((WILD_SEEDS as readonly string[]).includes(seed(id)), id).toBe(true);
      expect(isStarterSeed(seed(id)), id).toBe(true);
    }
    expect(Object.keys(BLOCK_WORKS).filter(isRareWork)).toEqual(['frosted', 'ember', 'gilded']);
    expect(rare).toHaveLength(20);
    for (const c of rare) {
      expect(c.existing, c.id).toBeUndefined();
      expect(spliceResult(seed(c.m), seed(BLOCK_WORKS[c.w]!.agent)), c.id).toBe(seed(c.id));
      expect(blocksPack.has(c.id) || seedsPack.has(seed(c.id)), c.id).toBe(false);
    }
  });

  it('rank = the work: rimed is rare, ember and gilded are ultra rare (precious) and never softer than the old ultra rare blocks', () => {
    for (const c of rare) {
      const b = getBlockType(c.id);
      expect(b.rank, c.id).toBe(c.w === 'frosted' ? 'rare' : 'ultra_rare');
      if (b.rank === 'ultra_rare') expect(b.hardness, c.id).toBeGreaterThanOrEqual(7);
    }
    expect(seedRank('rimed_stone_seed')).toBe('rare');
    expect(seedRank('gilded_bog_oak_seed')).toBe('ultra_rare');
    expect(getBlockType('rimed_stone').name).toBe('Rimed stone');
    expect(getBlockType('ember_slate').name).toBe('Ember slate');
    expect(getBlockType('gilded_granite').name).toBe('Gilded granite');
  });

  it('the scarce agents ride the ONE terrain roll past the old table: rime on open rock, cinder beside lava, gilt deep down; nothing else moves', () => {
    const run = (kind: string, x: number, spot?: { sky: boolean; lava: boolean; y: number }): Record<string, number> => {
      const m: Record<string, number> = {};
      let draws = 0;
      terrainSeed(kind, m, () => (draws++, x), spot);
      expect(draws).toBeLessThanOrEqual(1);
      return m;
    };
    const base = REALM_BLOCK_DROPS.common.seed; // the old table fills [0, 0.05)
    const buried = { sky: false, lava: false, y: 5 };
    expect(run('t:stone', 0, { sky: true, lava: true, y: 1 })).toEqual({ chalk_seed: 1 }); // the old finds come first
    expect(run('t:stone', base, buried)).toEqual({});
    expect(run('t:stone', base, { sky: true, lava: false, y: 5 })).toEqual({ rime_seed: 1 });
    expect(run('t:granite', base, { sky: false, lava: true, y: 5 })).toEqual({ cinder_seed: 1 });
    expect(run('t:stone', base, { sky: false, lava: false, y: 2 })).toEqual({ gilt_seed: 1 });
    expect(run('t:stone', base, { sky: false, lava: false, y: 3 })).toEqual({});
    expect(run('t:stone', base)).toEqual({}); // no spot (an old caller): the old table only
    expect(run('t:dirt', base, { sky: true, lava: true, y: 1 })).toEqual({});
    // all three at once stack in config order: rime, then cinder, then gilt
    const all = { sky: true, lava: true, y: 1 };
    const [r, c] = REALM_AGENT_FINDS.map((f) => f.chance);
    expect(run('t:stone', base + r! + 0.0001, all)).toEqual({ cinder_seed: 1 });
    expect(run('t:stone', base + r! + c! + 0.0001, all)).toEqual({ gilt_seed: 1 });
    for (const f of REALM_AGENT_FINDS) expect(f.chance, f.seed).toBeLessThan(REALM_BLOCK_DROPS.common.seed);
  });

  it('the Book: one Rare works grid (columns Rime / Ember / Gilt); the rule card says makes', () => {
    const g = worksGrids({ ember_stone: { count: 1 } }).find((x) => x.family === 'rare')!;
    expect(g.works).toEqual(['frosted', 'ember', 'gilded']);
    expect(g.rows.find((r) => r.material === 'stone')!.cells).toEqual([{ id: 'rimed_stone', found: false }, { id: 'ember_stone', found: true }, null]);
    expect(g.rows.find((r) => r.material === 'slate')!.cells.every((c) => c !== null)).toBe(true);
    expect(FAMILY_LABELS.rare).toBe('Rare works');
    expect([WORK_LABELS.frosted, WORK_LABELS.ember, WORK_LABELS.gilded]).toEqual(['Rime', 'Ember', 'Gilt']);
    const name = (id: string): string => getMaterialType(id as never).name;
    const cards = workRuleCards({ ember_stone: { count: 1, firstSeenAt: 0 } }, name);
    expect(workRuleLine(cards[0]!, name)).toMatch(/^Live cinder makes ember blocks: Stone block \(Ember stone\), Rose granite \?/);
  });
});
