import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS } from '../config/blocks.ts';
import { COMPANION_GROW_MULT, SEED_GROW_MS } from '../config/farm.ts';
import { REALM_LAND_PLANT_CAP, REALM_PLANT_CAP } from '../config/realm.ts';
import { ledgerMaterials } from '../testState.ts';
import { foldLedger } from '../ledgerFold.ts';
import { R_LAVA, setCell } from './grid.ts';
import { placeRealmBlock } from './place.ts';
import { hitRealmPlant, plantRealmSeed, realmPlantProblem, spliceRealmSeed } from './plants.ts';
import type { Plant } from '../room.ts';
import { realmTreePlantProblem } from './trees.ts';
import { always, realmKit } from './testKit.ts';

const up = [0, 1, 0] as const;
const key = (c: { x: number; y: number; z: number }): string => `${c.x},${c.y},${c.z}`;

describe('realm plants (S2)', () => {
  it('only the first turnip grows in 45 seconds, even after replanting or folding the ledger', () => {
    const { s, g, ground, body } = realmKit();
    const planted = plantRealmSeed(s, g, ground, 'turnip_seed', 1000, body);
    if (!planted.ok) throw new Error(planted.problem);
    expect(hitRealmPlant(planted.state, ground, 45_999, 0, always(0), body)).toMatchObject({ problem: 'unripe', leftMs: 1 });
    const picked = hitRealmPlant(planted.state, ground, 46_000, 0, always(0), body);
    if (!picked.ok) throw new Error(picked.problem);
    const legacy = { ...s, player: { ...s.player, staged: undefined } };
    for (const before of [picked.state, foldLedger(picked.state, 1), legacy]) {
      const again = plantRealmSeed(before, g, ground, 'turnip_seed', 50_000, body);
      if (!again.ok) throw new Error(again.problem);
      expect(again.state.realm.plants[key(ground)]!.readyAt).toBe(170_000);
    }
  });

  it('a basic block seed on grass grows and multiplies: the harvest gives the block and the seed back (+1 extra on rng 0)', () => {
    const { s, g, ground, body } = realmKit();
    const p = plantRealmSeed(s, g, ground, 'dirt_seed', 1000, body);
    if (!p.ok) throw new Error(p.problem);
    expect(p.state.player.materials.dirt_seed).toBe(4);
    expect(p.state.ledger.at(-1)).toMatchObject({ reason: 'plant', note: `dirt_seed@realm@${key(ground)}` });
    const ready = p.state.realm.plants[key(ground)]!.readyAt;
    expect(ready - 1000).toBe(30_000); // W-B8: basic terrain grows in 30-45 s (dirt 30 s, blocks.json growMs)
    // Unripe: left alone.
    const early = hitRealmPlant(p.state, ground, 2000, 0, always(0), body, false);
    expect(early).toEqual({ ok: false, problem: 'unripe', leftMs: ready - 2000 });
    const h = hitRealmPlant(p.state, ground, ready, 0, always(0), body, false);
    if (!h.ok) throw new Error(h.problem);
    expect(h.state.player.materials.dirt_seed).toBe(6); // planted 1, got 2 back: it multiplies
    expect(h.state.player.materials.dirt! - s.player.materials.dirt!).toBeGreaterThan(0);
    expect(h.state.realm.plants[key(ground)]).toBeUndefined();
    expect(h.state.ledger.at(-1)).toMatchObject({ reason: 'harvest', note: `dirt_seed@realm@${key(ground)}` });
    expect(ledgerMaterials(h.state).dirt_seed).toBe(6);
    expect(h.state.player.xp).toBeGreaterThan(s.player.xp);
  });

  it('a harvest with ground pops the items on the host top (level host.y + 1)', () => {
    const { s, g, ground, body } = realmKit();
    const p = plantRealmSeed(s, g, ground, 'dirt_seed', 1000, body);
    if (!p.ok) throw new Error(p.problem);
    const h = hitRealmPlant(p.state, ground, 1000 + SEED_GROW_MS.common, 0, always(0), body);
    if (!h.ok) throw new Error(h.problem);
    expect(h.state.player.materials.dirt_seed).toBe(4);
    expect(h.state.realm.drops.length).toBeGreaterThan(0);
    expect(h.state.realm.drops.every((d) => d.lvl === ground.y + 1 && d.from === 'harvest')).toBe(true);
  });

  it('food seeds need a soil host: grass yes, stone no', () => {
    const { s, g, ground, body } = realmKit();
    expect(realmPlantProblem(s.realm, g, ground, 'turnip_seed', body)).toBeNull();
    const st = placeRealmBlock(s, g, { ...ground, n: up }, 'stone', 1, body);
    if (!st.ok) throw new Error(st.problem);
    expect(plantRealmSeed(st.state, g, st.cell, 'turnip_seed', 2, body)).toEqual({ ok: false, problem: 'needs_soil' });
    expect(plantRealmSeed(st.state, g, st.cell, 'dirt_seed', 2, body).ok).toBe(true);
  });

  it('a roof slope refuses a seed like stairs (no flat top), for block seeds and saplings alike', () => {
    const { s, g, ground, body } = realmKit({ dirt: 5, roof_tiles: 1, dirt_seed: 5, oak_sapling: 1 });
    const roof = placeRealmBlock(s, g, { ...ground, n: up }, 'roof_tiles', 1, body);
    if (!roof.ok) throw new Error(roof.problem);
    expect(realmPlantProblem(roof.state.realm, g, roof.cell, 'dirt_seed', null)).toBe('stairs');
    expect(plantRealmSeed(roof.state, g, roof.cell, 'dirt_seed', 2, body)).toEqual({ ok: false, problem: 'stairs' });
    expect(realmTreePlantProblem(roof.state, g, roof.cell, 'oak_sapling', 2, null)).toBe('stairs');
  });

  it('refuses: unknown, empty, outside, air, lava, bedrock, stairs, taken, the cap, reach', () => {
    const { s, g, ground, body } = realmKit();
    expect(plantRealmSeed(s, g, ground, 'nope', 1, body)).toEqual({ ok: false, problem: 'unknown' });
    expect(plantRealmSeed(s, g, ground, 'stone_seed', 1, body)).toEqual({ ok: false, problem: 'empty' });
    expect(realmPlantProblem(s.realm, g, { ...ground, x: g.x0 - 1 }, null, null)).toBe('outside');
    expect(realmPlantProblem(s.realm, g, { ...ground, y: ground.y + 1 }, null, null)).toBe('no_block');
    expect(realmPlantProblem(s.realm, g, { ...ground, y: 0 }, null, null)).toBe('no_soil');
    expect(realmPlantProblem(s.realm, g, { ...ground, y: ground.y - 1 }, null, null)).toBe('taken'); // a block above it
    const stairs = placeRealmBlock(s, g, { ...ground, n: up }, 'oak_stairs', 1, body);
    if (!stairs.ok) throw new Error(stairs.problem);
    expect(realmPlantProblem(stairs.state.realm, g, stairs.cell, null, null)).toBe('stairs');
    const other = { x: ground.x - 2, y: ground.y, z: ground.z };
    setCell(g, other.x, other.y, other.z, R_LAVA);
    expect(realmPlantProblem(s.realm, g, other, null, null)).toBe('no_block');
    const near = { x: ground.x, y: ground.y, z: ground.z + 1 };
    const planted = plantRealmSeed(s, g, near, 'dirt_seed', 1, body);
    if (!planted.ok) throw new Error(planted.problem);
    expect(realmPlantProblem(planted.state.realm, g, near, null, null)).toBe('taken');
    const full = Object.fromEntries(Array.from({ length: REALM_LAND_PLANT_CAP }, (_, i) => [`${i},99,0`, { seed: (i < REALM_PLANT_CAP ? 'dirt_seed' : 'turnip_seed') as Plant['seed'], plantedAt: 0, readyAt: 1 }]));
    expect(realmPlantProblem({ plants: full }, g, { x: ground.x, y: ground.y, z: ground.z - 1 }, null, null)).toBe('too_many_plants');
    expect(realmPlantProblem(s.realm, g, { x: ground.x + 4, y: ground.y, z: ground.z }, null, body)).toBe('reach');
  });

  it('splicing: the same seed twice is "nothing happens" and takes nothing; no plant, ripe', () => {
    const { s, g, ground, body } = realmKit();
    expect(spliceRealmSeed(s, ground, 'dirt_seed', 1, body)).toEqual({ ok: false, problem: 'no_plant' });
    const p = plantRealmSeed(s, g, ground, 'dirt_seed', 1000, body);
    if (!p.ok) throw new Error(p.problem);
    expect(spliceRealmSeed(p.state, ground, 'dirt_seed', 1001, body)).toEqual({ ok: false, problem: 'nothing_happens' });
    expect(spliceRealmSeed(p.state, ground, 'turnip_seed', 1000 + SEED_GROW_MS.common, body)).toEqual({ ok: false, problem: 'ripe' });
    const sp = spliceRealmSeed(p.state, ground, 'turnip_seed', 1001, body);
    if (sp.ok) {
      expect(sp.state.realm.plants[key(ground)]!.with).toBe('turnip_seed');
      expect(sp.state.ledger.at(-1)?.reason).toBe('splice');
    } else expect(sp.problem).toBe('nothing_happens');
  });

  it('the harvest respects the punch cooldown', () => {
    const { s, g, ground, body } = realmKit();
    const p = plantRealmSeed(s, g, ground, 'dirt_seed', 1000, body);
    if (!p.ok) throw new Error(p.problem);
    const at = 1000 + SEED_GROW_MS.common;
    expect(hitRealmPlant(p.state, ground, at, at - BLOCK_HIT_COOLDOWN_MS + 1, always(0), body)).toEqual({ ok: false, problem: 'cooldown' });
  });

  it('GP3-7: a crop planted beside its partner (same y) grows its time left x0.8, both plants, once', () => {
    const { s, g, ground, body } = realmKit();
    const beside = { ...ground, x: ground.x + 1 };
    const withSeeds = { ...s, player: { ...s.player, materials: { ...s.player.materials, turnip_seed: 3, potato_seed: 3 } } };
    const a = plantRealmSeed(withSeeds, g, ground, 'turnip_seed', 1000, body);
    if (!a.ok) throw new Error(a.problem);
    const solo = a.state.realm.plants[key(ground)]!;
    expect(solo.companion).toBeUndefined();
    const b = plantRealmSeed(a.state, g, beside, 'potato_seed', 2000, body);
    if (!b.ok) throw new Error(b.problem);
    const p1 = b.state.realm.plants[key(ground)]!;
    const p2 = b.state.realm.plants[key(beside)]!;
    expect(p1.companion && p2.companion).toBe(true);
    expect(p1.readyAt).toBeLessThan(solo.readyAt);
    expect(p1.readyAt).toBe(2000 + Math.ceil((solo.readyAt - 2000) * COMPANION_GROW_MULT - 1e-6));
  });
});
