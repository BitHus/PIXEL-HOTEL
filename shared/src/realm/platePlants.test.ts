// LAND PLATE S4 (docs/PLAN-LAND-PLATE.md): farming on the plate. Seed trees grow on the plate itself or any block, food crops need a soil
// block you place, a pond is a basin you build, splicing / grow times / drops / the legendary road are the realm's own rules, and the plate
// counts 120 crops + 60 seed trees apart (FV17: older lands count 120 crops + 120 seed trees apart, 180 together).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { REALM_BUCKET_CAP } from '../config/realmWater.ts';
import { REALM_CROP_CAP, REALM_GEN_PLATE, REALM_LAND_PLANT_CAP, REALM_PLANT_CAP, REALM_PLATE_CROP_CAP, REALM_PLATE_SEED_TREE_CAP } from '../config/realm.ts';
import { SEED_GROW_MS } from '../config/farm.ts';
import { FIRST_TURNIP_MS } from '../config/pace.ts';
import type { GameState } from '../gameState.ts';
import type { Plant } from '../room.ts';
import { seedGrowMs } from '../seeds.ts';
import { spliceGrowMs } from '../splice.ts';
import { bonusesOf } from '../skillRules.ts';
import { R_BEDROCK, getCell } from './grid.ts';
import { placeRealmBlock } from './place.ts';
import { platePlots } from './plate.ts';
import { hitRealmPlant, isRealmCrop, landRipeCounts, plantRealmSeed, realmPlantCapProblem, realmPlantCounts, realmPlantProblem, spliceRealmSeed } from './plants.ts';
import { always, realmKit } from './testKit.ts';
import { basinOf, pourBucket } from './water.ts';

const up = [0, 1, 0] as const;
const key = (c: { x: number; y: number; z: number }): string => `${c.x},${c.y},${c.z}`;
const plateKit = (materials: Parameters<typeof realmKit>[0] = { dirt: 20, stone: 10, dirt_seed: 5, turnip_seed: 5, cinder_block_seed: 3, amber_block_seed: 3 }) =>
  realmKit(materials, REALM_GEN_PLATE);
const many = (n: number, seed: string, at = 0): Record<string, Plant> =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`${i},${at},99`, { seed: seed as Plant['seed'], plantedAt: 0, readyAt: 1 }]));

describe('LAND PLATE S4: farming on the plate', () => {
  it('the kit stands on the plate: the ground next to the doorstep is y 0, the plate itself (bedrock)', () => {
    const { s, g, ground } = plateKit();
    expect(s.realm.gen).toBe(REALM_GEN_PLATE);
    expect(ground.y).toBe(0);
    expect(getCell(g, ground.x, ground.y, ground.z)).toBe(R_BEDROCK);
  });

  it('a seed tree grows on the plate itself; a food crop there is refused (needs soil), on a placed dirt block it grows', () => {
    const { s, g, ground, body } = plateKit();
    const tree = plantRealmSeed(s, g, ground, 'dirt_seed', 1000, body);
    if (!tree.ok) throw new Error(tree.problem);
    expect(tree.state.realm.plants[key(ground)]).toMatchObject({ seed: 'dirt_seed', readyAt: 1000 + seedGrowMs('dirt_seed') });
    const beside = { ...ground, z: ground.z + 1 };
    expect(plantRealmSeed(s, g, beside, 'turnip_seed', 1000, body)).toEqual({ ok: false, problem: 'needs_soil' });
    const soil = placeRealmBlock(s, g, { ...beside, n: up }, 'dirt', 1000, body);
    if (!soil.ok) throw new Error(soil.problem);
    const crop = plantRealmSeed(soil.state, g, soil.cell, 'turnip_seed', 1001, body);
    if (!crop.ok) throw new Error(crop.problem);
    expect(crop.state.realm.plants[key(soil.cell)]!.readyAt).toBe(1001 + FIRST_TURNIP_MS);
    // a seed tree also grows on ANY block (stone holds no soil)
    const st = placeRealmBlock(s, g, { ...ground, x: ground.x - 2, n: up }, 'stone', 1000, body);
    if (!st.ok) throw new Error(st.problem);
    expect(realmPlantProblem(st.state.realm, g, st.cell, 'dirt_seed', body)).toBeNull();
    expect(realmPlantProblem(st.state.realm, g, st.cell, 'turnip_seed', body)).toBe('needs_soil');
  });

  it('the harvest on the plate is the realm harvest: drops on y 1, the seed multiplies, no gems', () => {
    const { s, g, ground, body } = plateKit();
    const p = plantRealmSeed(s, g, ground, 'dirt_seed', 1000, body);
    if (!p.ok) throw new Error(p.problem);
    const h = hitRealmPlant(p.state, ground, 1000 + SEED_GROW_MS.common, 0, always(0), body);
    if (!h.ok) throw new Error(h.problem);
    expect(h.state.realm.plants[key(ground)]).toBeUndefined();
    expect(h.state.realm.drops.length).toBeGreaterThan(0);
    expect(h.state.realm.drops.every((d) => d.lvl === 1 && d.from === 'harvest')).toBe(true);
    expect(h.state.player.wallet.gems).toBe(s.player.wallet.gems);
  });

  it('splicing on the plate: the legendary road step cinder + amber gives a sunstone plant with the splice grow time', () => {
    const { s, g, ground, body } = plateKit();
    const p = plantRealmSeed(s, g, ground, 'cinder_block_seed', 1000, body);
    if (!p.ok) throw new Error(p.problem);
    const sp = spliceRealmSeed(p.state, ground, 'amber_block_seed', 1001, body);
    if (!sp.ok) throw new Error(sp.problem);
    const plant = sp.state.realm.plants[key(ground)]!;
    expect(plant).toMatchObject({ seed: 'cinder_block_seed', with: 'amber_block_seed' });
    expect(plant.readyAt).toBe(1001 + spliceGrowMs('cinder_block_seed', 'amber_block_seed', bonusesOf(s.player)));
  });

  it('nothing grows inside the tavern plot (protected), the doorstep and the open plate do', () => {
    const { s, g } = plateKit();
    const { tavern, door } = platePlots();
    expect(realmPlantProblem(s.realm, g, { x: tavern.x0 + 1, y: 0, z: tavern.z0 + 1 }, 'dirt_seed', null)).toBe('protected');
    expect(realmPlantProblem(s.realm, g, { x: door.x + 3, y: 0, z: door.z + 3 }, 'dirt_seed', null)).toBeNull();
  });

  it('a pond is a basin you build: four blocks round one cell on the plate hold a poured bucket', () => {
    const { s: s0, g, ground, body } = plateKit();
    const s: GameState = { ...s0, player: { ...s0.player, gear: [...s0.player.gear, 'bucket'] }, realm: { ...s0.realm, bucket: REALM_BUCKET_CAP } };
    const hole = { x: ground.x + 1, y: 1, z: ground.z + 2 };
    expect(pourBucket(s, g, hole, null, 1).ok).toBe(false); // open plate: leaks
    let st = s;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const r = placeRealmBlock(st, g, { x: hole.x + dx, y: 0, z: hole.z + dz, n: up }, 'stone', 2, null);
      if (!r.ok) throw new Error(r.problem);
      st = r.state;
    }
    expect(basinOf(g, hole).ok).toBe(true);
    const poured = pourBucket(st, g, hole, null, 3);
    if (!poured.ok) throw new Error(poured.problem);
    expect(poured.state.realm.water).toContain(key(hole));
    void body;
  });
});

describe('LAND PLATE S4: the caps (plate only)', () => {
  it('crops and seed trees are counted apart (a splice keeps its first seed kind)', () => {
    expect(isRealmCrop({ seed: 'turnip_seed' })).toBe(true);
    expect(isRealmCrop({ seed: 'dirt_seed' })).toBe(false);
    expect(realmPlantCounts({ ...many(3, 'turnip_seed'), ...many(2, 'dirt_seed', 1) })).toEqual({ crops: 3, trees: 2 });
  });

  it('a plate refuses a crop at REALM_PLATE_CROP_CAP crops and a seed tree at REALM_PLATE_SEED_TREE_CAP trees, each on its own', () => {
    const crops = many(REALM_PLATE_CROP_CAP, 'turnip_seed');
    const trees = many(REALM_PLATE_SEED_TREE_CAP, 'dirt_seed', 1);
    expect(realmPlantCapProblem(crops, REALM_GEN_PLATE, 'turnip_seed')).toBe('too_many_plants');
    expect(realmPlantCapProblem(crops, REALM_GEN_PLATE, 'dirt_seed')).toBeNull();
    expect(realmPlantCapProblem(trees, REALM_GEN_PLATE, 'dirt_seed')).toBe('too_many_seed_trees');
    expect(realmPlantCapProblem(trees, REALM_GEN_PLATE, 'turnip_seed')).toBeNull();
    expect(realmPlantCapProblem({ ...crops, ...trees }, REALM_GEN_PLATE, null)).toBe('too_many_plants');
    expect(realmPlantCapProblem(crops, REALM_GEN_PLATE, null)).toBeNull();
    // through the full rule on a real plate
    const { s, g, ground, body } = plateKit();
    expect(realmPlantProblem({ plants: trees }, g, ground, 'dirt_seed', body)).toBe('too_many_seed_trees');
    void s;
  });

  it('FV17 OWN CAP FOR CROPS on every other land: crops REALM_CROP_CAP, seed trees still REALM_PLANT_CAP, together REALM_LAND_PLANT_CAP', () => {
    for (const gen of [1, 2]) {
      // a land full of seed trees (the old cap) still takes crops now: the crops have a cap of their own
      expect(realmPlantCapProblem(many(REALM_PLANT_CAP, 'dirt_seed'), gen, 'turnip_seed')).toBeNull();
      expect(realmPlantCapProblem(many(REALM_PLANT_CAP, 'dirt_seed'), gen, 'dirt_seed')).toBe('too_many_seed_trees');
      expect(realmPlantCapProblem(many(REALM_PLANT_CAP - 1, 'dirt_seed'), gen, 'dirt_seed')).toBeNull();
      // the crops stop at their own cap
      expect(realmPlantCapProblem(many(REALM_CROP_CAP, 'turnip_seed'), gen, 'turnip_seed')).toBe('too_many_plants');
      expect(realmPlantCapProblem(many(REALM_CROP_CAP, 'turnip_seed'), gen, 'dirt_seed')).toBeNull();
      // both together at most REALM_LAND_PLANT_CAP
      const mixed = { ...many(REALM_PLANT_CAP, 'dirt_seed'), ...many(REALM_LAND_PLANT_CAP - REALM_PLANT_CAP, 'turnip_seed', 1) };
      expect(realmPlantCapProblem(mixed, gen, 'turnip_seed')).toBe('too_many_plants');
      expect(realmPlantCapProblem(mixed, gen, null)).toBe('too_many_plants');
      expect(realmPlantCapProblem(many(REALM_PLANT_CAP, 'dirt_seed'), gen, null)).toBeNull();
    }
  });

  it('BIG GARDEN gives its extra places to the crops of every land, never to the seed trees', () => {
    const plus = 20;
    for (const [gen, cropCap, treeCap] of [[1, REALM_CROP_CAP, REALM_PLANT_CAP], [2, REALM_CROP_CAP, REALM_PLANT_CAP], [REALM_GEN_PLATE, REALM_PLATE_CROP_CAP, REALM_PLATE_SEED_TREE_CAP], [4, REALM_CROP_CAP, REALM_PLANT_CAP]] as const) {
      expect(realmPlantCapProblem(many(cropCap, 'turnip_seed'), gen, 'turnip_seed', 0, plus)).toBeNull();
      expect(realmPlantCapProblem(many(cropCap + plus - 1, 'turnip_seed'), gen, 'turnip_seed', 0, plus)).toBeNull();
      expect(realmPlantCapProblem(many(cropCap + plus, 'turnip_seed'), gen, 'turnip_seed', 0, plus)).toBe('too_many_plants');
      expect(realmPlantCapProblem(many(treeCap, 'dirt_seed'), gen, 'dirt_seed', 0, plus)).toBe('too_many_seed_trees');
      // a land that was full of both takes the extra crops as well
      const both = { ...many(REALM_LAND_PLANT_CAP - 60, 'turnip_seed'), ...many(60, 'dirt_seed', 1) };
      expect(realmPlantCapProblem(both, gen, 'turnip_seed')).toBe('too_many_plants');
      expect(realmPlantCapProblem(both, gen, 'turnip_seed', 0, plus)).toBeNull();
    }
  });

  it('BIG GARDEN counts when the player really plants: 10 more crops a rank', () => {
    const { s, g, ground, body } = plateKit();
    const soil = placeRealmBlock(s, g, { ...ground, n: up }, 'dirt', 1000, body);
    if (!soil.ok) throw new Error(soil.problem);
    const at = (rank: number, crops: number) => {
      const player: GameState['player'] = { ...soil.state.player, skills: { ranks: rank ? { big_garden: rank } : {}, respecs: 0, tree: 2 } };
      return plantRealmSeed({ ...soil.state, player, realm: { ...soil.state.realm, plants: many(crops, 'turnip_seed') } }, g, soil.cell, 'turnip_seed', 1001, body).ok;
    };
    expect(at(0, REALM_PLATE_CROP_CAP)).toBe(false);
    expect(at(1, REALM_PLATE_CROP_CAP + 9)).toBe(true);
    expect(at(1, REALM_PLATE_CROP_CAP + 10)).toBe(false);
    expect(at(2, REALM_PLATE_CROP_CAP + 19)).toBe(true);
    expect(at(2, REALM_PLATE_CROP_CAP + 20)).toBe(false);
  });

  it('a plate shares the crop cap with the other lands: no new crop above it, seed trees go on, and what grows stays', () => {
    expect(realmPlantCapProblem({}, REALM_GEN_PLATE, 'turnip_seed', REALM_CROP_CAP - 1)).toBeNull();
    expect(realmPlantCapProblem({}, REALM_GEN_PLATE, 'turnip_seed', REALM_CROP_CAP)).toBe('too_many_plants');
    expect(realmPlantCapProblem({}, REALM_GEN_PLATE, 'dirt_seed', REALM_CROP_CAP)).toBeNull();
    // a player already over the shared cap keeps every plant and can still harvest
    const { s, g, ground, body } = plateKit();
    const soil = placeRealmBlock(s, g, { ...ground, n: up }, 'dirt', 1000, body);
    if (!soil.ok) throw new Error(soil.problem);
    const plants = many(REALM_PLATE_CROP_CAP + 30, 'turnip_seed');
    const over = { ...soil.state, realm: { ...soil.state.realm, plants } };
    const refused = plantRealmSeed(over, g, soil.cell, 'turnip_seed', 1001, body);
    expect(refused).toEqual({ ok: false, problem: 'too_many_plants' });
    expect(Object.keys(over.realm.plants)).toHaveLength(REALM_PLATE_CROP_CAP + 30);
    const cut = hitRealmPlant(over, { x: 0, y: 0, z: 99 }, 2000, 0, always(0), null);
    expect(cut.ok && Object.keys(cut.state.realm.plants)).toHaveLength(REALM_PLATE_CROP_CAP + 29);
  });

  it('FV17: nobody loses room (seed trees keep the old 120), the crop gem ceiling cannot grow, the plant batch budget holds', () => {
    expect(REALM_CROP_CAP).toBeLessThanOrEqual(REALM_PLANT_CAP);
    expect(REALM_PLATE_CROP_CAP).toBeLessThanOrEqual(REALM_PLANT_CAP);
    expect(REALM_LAND_PLANT_CAP).toBeGreaterThanOrEqual(REALM_PLANT_CAP);
    // plantBatch.test.ts proves a full plate (crops + seed trees) in budget: no land holds more plants than that
    expect(REALM_LAND_PLANT_CAP).toBeLessThanOrEqual(REALM_PLATE_CROP_CAP + REALM_PLATE_SEED_TREE_CAP);
  });

  it('FV17 property: on an older land a crop is refused only at the crop cap or the land cap, a seed tree only at its cap or the land cap', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: REALM_CROP_CAP }), fc.integer({ min: 0, max: REALM_PLANT_CAP }), fc.constantFrom(1, 2), (c, t, gen) => {
        const plants = { ...many(c, 'turnip_seed'), ...many(t, 'dirt_seed', 1) };
        const landFull = c + t >= REALM_LAND_PLANT_CAP;
        expect(realmPlantCapProblem(plants, gen, 'turnip_seed')).toBe(c >= REALM_CROP_CAP || landFull ? 'too_many_plants' : null);
        expect(realmPlantCapProblem(plants, gen, 'dirt_seed')).toBe(landFull ? 'too_many_plants' : t >= REALM_PLANT_CAP ? 'too_many_seed_trees' : null);
      }),
    );
  });

  it('property: below both caps a plate never refuses for the cap; at a full kind only that kind is refused', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: REALM_PLATE_CROP_CAP }), fc.integer({ min: 0, max: REALM_PLATE_SEED_TREE_CAP }), (c, t) => {
        const plants = { ...many(c, 'turnip_seed'), ...many(t, 'dirt_seed', 1) };
        const crop = realmPlantCapProblem(plants, REALM_GEN_PLATE, 'turnip_seed');
        const tree = realmPlantCapProblem(plants, REALM_GEN_PLATE, 'dirt_seed');
        expect(crop).toBe(c >= REALM_PLATE_CROP_CAP ? 'too_many_plants' : null);
        expect(tree).toBe(t >= REALM_PLATE_SEED_TREE_CAP ? 'too_many_seed_trees' : null);
      }),
    );
  });
});

describe('FH-C1 landRipeCounts', () => {
  it('counts ripe (now >= readyAt) and growing plants; no plants = zero', () => {
    const plants = { ...many(2, 'turnip_seed', 0), '9,9,9': { seed: 'turnip_seed' as Plant['seed'], plantedAt: 0, readyAt: 500 } };
    expect(landRipeCounts(plants, 1)).toEqual({ ripe: 2, growing: 1 });
    expect(landRipeCounts(plants, 500)).toEqual({ ripe: 3, growing: 0 });
    expect(landRipeCounts(undefined, 1)).toEqual({ ripe: 0, growing: 0 });
  });
});
