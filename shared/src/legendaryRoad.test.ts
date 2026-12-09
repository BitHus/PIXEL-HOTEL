import { describe, expect, it } from 'vitest';
import { LEGENDARY_ROAD, legendaryRoad, roadStepsFor } from './legendaryRoad.ts';
import { recipeFor } from './splice.ts';
import { seedRank, isStarterSeed } from './seeds.ts';
import { generalResult, allRecipes } from './spliceRule.ts';
import { pairKey } from './spliceData.ts';
import { getBlockType } from './blockTypes.ts';
import type { SeedId } from './types.ts';

const none = { seen: {}, splicesFound: [] as string[] };

describe('LR1 the legendary road (data shared/data/legendaryRoad.json)', () => {
  it('every step is a real splice of exactly TWO seeds that makes that seed today (guards hash drift)', () => {
    for (const s of LEGENDARY_ROAD.steps) expect(recipeFor(s.a as SeedId, s.b as SeedId)?.result, s.seed).toBe(s.seed);
  });
  it('the two goals are legendary BLOCK seeds, four steps up (LR1b: one ultra rare step shorter), and every parent is a basic starter or an earlier step', () => {
    expect(LEGENDARY_ROAD.goals).toEqual(['hearthstar_seed', 'moonwell_seed']);
    for (const g of LEGENDARY_ROAD.goals) {
      expect(seedRank(g as SeedId)).toBe('legendary');
      expect(getBlockType(g.replace(/_seed$/, '')).rank).toBe('legendary');
      expect(LEGENDARY_ROAD.steps.find((s) => s.seed === g)?.depth).toBe(4);
    }
    const made = new Set(LEGENDARY_ROAD.steps.map((s) => s.seed));
    for (const s of LEGENDARY_ROAD.steps)
      for (const p of [s.a, s.b]) {
        if (made.has(p)) expect(LEGENDARY_ROAD.steps.find((x) => x.seed === p)!.depth, `${p} before ${s.seed}`).toBeLessThan(s.depth);
        else expect(isStarterSeed(p as SeedId), p).toBe(true);
      }
  });
  it('the cores and the legendaries come ONLY from their own recipe (no hashed pair makes them)', () => {
    const special = ['sunstone_seed', 'starcore_seed', 'tidestone_seed', 'hearthstar_seed', 'moonwell_seed'];
    for (const r of allRecipes()) if (special.includes(r.result)) expect(r.special, pairKey(r.a, r.b)).toBe(true);
    expect(allRecipes().filter((r) => special.includes(r.result)).length).toBe(5);
    // and the general rule itself never picks them for any pair
    for (const r of allRecipes().slice(0, 400)) expect(special.includes(generalResult(r.a, r.b) ?? '')).toBe(false);
  });
  it('a new player sees the two goals as gold silhouettes, every step ? (no name, no clue)', () => {
    const road = legendaryRoad(none);
    const goals = road.filter((n) => n.goal);
    expect(goals.map((n) => n.state)).toEqual(['goal', 'goal']);
    expect(goals.every((n) => n.name === null && n.pair === null)).toBe(true);
    for (const n of road.filter((x) => !x.goal)) expect(n.state).toBe('hidden');
  });
  it('a step shows its silhouette + clue once ONE parent was seen, and its name + pair once made', () => {
    const hinted = legendaryRoad({ seen: { lantern_block_seed: 1 }, splicesFound: [] }).find((n) => n.seed === 'starcore_seed')!;
    expect(hinted.state).toBe('hinted');
    expect(hinted.clue).toMatch(/lantern/);
    expect(hinted.name).toBeNull();
    const made = legendaryRoad({ seen: {}, splicesFound: [pairKey('cinder_block_seed', 'lantern_block_seed')] }).find((n) => n.seed === 'starcore_seed')!;
    expect(made.state).toBe('found');
    expect(made.name).toBe('Starcore');
    expect([...made.pair!].sort()).toEqual(['cinder_block_seed', 'lantern_block_seed']);
    // the block seen (a harvest gave blocks, no seed) also counts as found
    expect(legendaryRoad({ seen: { starcore: 1 }, splicesFound: [] }).find((n) => n.seed === 'starcore_seed')!.state).toBe('found');
  });
  it('roadStepsFor counts the steps below a goal (each step once)', () => {
    expect(roadStepsFor('hearthstar_seed').map((s) => s.seed).sort()).toEqual(
      ['amber_block_seed', 'cinder_block_seed', 'glass_seed', 'hearthstar_seed', 'lantern_block_seed', 'starcore_seed', 'sunstone_seed'].sort(),
    );
  });
});
