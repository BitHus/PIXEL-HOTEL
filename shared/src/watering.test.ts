import { describe, expect, it } from 'vitest';
import { BLOCK_HIT_COOLDOWN_MS, FARM_START_SOIL, WATER_GROW_MULT, WATER_HARVEST_GEMS, WATERING_ENABLED } from './config.ts';
import type { BlockContext } from './blocks.ts';
import { growthStage, harvestPlant, plantSeed } from './farm.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { Plant } from './room.ts';
import { seedGrowMs } from './seeds.ts';
import type { SeedId } from './types.ts';
import { canWater, rainWater, waterPlant, waterProblem, waterRealmPlant, waterRoomPlant } from './watering.ts';

const ON = true;
const G = seedGrowMs('turnip_seed');
const plant = (seed: string, at: number, extra: Partial<Plant> = {}): Plant => ({ seed: seed as SeedId, plantedAt: at, readyAt: at + seedGrowMs(seed as SeedId), ...extra });
const free: BlockContext = { standing: [], from: null };

describe('FV7 watering: the flag', () => {
  it('is OFF by default: nothing can be watered, rain changes nothing, the live game is unchanged', () => {
    expect(WATERING_ENABLED).toBe(false);
    const p = plant('turnip_seed', 0);
    expect(waterProblem(p, 10)).toBe('off');
    expect(canWater(p, 10)).toBe(false);
    expect(waterPlant(p, 10)).toBe(p);
    const map = { '1,1': p };
    expect(rainWater(map, 10)).toBe(map);
  });
});

describe('FV7 watering: the rule (flag on)', () => {
  it('cuts the time LEFT by WATER_GROW_MULT and marks the stage', () => {
    const p = plant('turnip_seed', 0);
    const w = waterPlant(p, 0, ON);
    expect(w.readyAt).toBe(Math.ceil(G * WATER_GROW_MULT - 1e-6));
    expect(w.watered).toBe('sprout');
    expect(w.plantedAt).toBe(0);
    expect(p.watered).toBeUndefined(); // pure: the input is untouched
  });

  it('once per stage: a second watering in the same stage is refused, the next stage takes one more, a ripe plant none', () => {
    const w1 = waterPlant(plant('turnip_seed', 0), 0, ON);
    expect(waterProblem(w1, 1, ON)).toBe('watered');
    expect(waterPlant(w1, 1, ON)).toBe(w1);
    const small = Math.ceil((w1.readyAt - w1.plantedAt) / 2) + 1;
    expect(growthStage(w1, small)).toBe('small');
    const w2 = waterPlant(w1, small, ON);
    expect(w2.watered).toBe('small');
    expect(w2.readyAt).toBeLessThan(w1.readyAt);
    expect(waterProblem(w2, small + 1, ON)).toBe('watered');
    expect(waterProblem(w2, w2.readyAt, ON)).toBe('ripe');
  });

  it('never slows a plant, never ripens it at once, and two waterings take at most (1 - m^2) off the grow time', () => {
    for (let at = 0; at < G; at += 7_001) {
      const w = waterPlant(plant('turnip_seed', 0), at, ON);
      expect(w.readyAt).toBeLessThanOrEqual(G);
      expect(w.readyAt).toBeGreaterThan(at);
    }
    const w1 = waterPlant(plant('turnip_seed', 0), 0, ON);
    const w2 = waterPlant(w1, Math.ceil(w1.readyAt / 2), ON);
    expect(w2.readyAt).toBeGreaterThanOrEqual(Math.floor(G * WATER_GROW_MULT * WATER_GROW_MULT));
  });

  it('a spliced plant and a missing plant are not watered', () => {
    expect(waterProblem(plant('turnip_seed', 0, { with: 'potato_seed' as SeedId }), 0, ON)).toBe('spliced');
    expect(waterProblem(null, 0, ON)).toBe('no_plant');
  });

  it('rain waters every open plant once and leaves ripe, spliced and already-watered ones alone', () => {
    const ripe = plant('turnip_seed', 0);
    const map = {
      a: plant('turnip_seed', 0),
      b: ripe,
      c: plant('turnip_seed', 0, { with: 'potato_seed' as SeedId }),
      d: waterPlant(plant('turnip_seed', 0), 0, ON),
    };
    const out = rainWater(map, 1, ON);
    expect(out.a!.watered).toBe('sprout');
    expect(out.c).toBe(map.c);
    expect(out.d).toBe(map.d);
    expect(rainWater({ b: ripe }, G, ON)).toEqual({ b: ripe });
  });

  it('FV20 gem guard: a watered plant harvest rolls no gems (rng 0 = every chance hits), a plain one does', () => {
    expect(WATER_HARVEST_GEMS).toBe(false);
    const plain = harvestPlant(plant('turnip_seed', 0), () => 0);
    const wet = harvestPlant(waterPlant(plant('turnip_seed', 0), 0, ON), () => 0);
    expect(plain.gems).toBeGreaterThan(0);
    expect(wet.gems).toBe(0);
    expect(wet.qty).toBe(plain.qty);
    expect(wet.item).toBe(plain.item);
  });
});

describe('FV7 watering in a room and in the realm', () => {
  const planted = () => {
    const s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { turnip_seed: 1 } }, 0)!;
    const { c, r } = FARM_START_SOIL;
    const a = plantSeed(s, s.player.farmRoomId, c, r, 'turnip_seed', 1000, free);
    if (!a.ok) throw new Error(a.problem);
    return { s: a.state, c, r };
  };

  it('waters the farm plant without a ledger entry; off, cooldown, reach and no plant are refused', () => {
    const { s, c, r } = planted();
    const id = s.player.farmRoomId;
    expect(waterRoomPlant(s, id, c, r, 2000, -Infinity, null)).toEqual({ ok: false, problem: 'off' });
    const res = waterRoomPlant(s, id, c, r, 2000, -Infinity, null, ON);
    if (!res.ok) throw new Error(res.problem);
    expect(res.state.ledger.length).toBe(s.ledger.length);
    expect(res.state.player).toBe(s.player);
    expect(res.state.rooms.find((x) => x.id === id)!.plants[`${c},${r}`]!.watered).toBe('sprout');
    expect(waterRoomPlant(s, id, c, r, 2000, 2000 - BLOCK_HIT_COOLDOWN_MS + 1, null, ON)).toEqual({ ok: false, problem: 'cooldown' });
    expect(waterRoomPlant(s, id, c, r, 2000, -Infinity, { x: 5000, y: 5000 }, ON)).toEqual({ ok: false, problem: 'reach' });
    expect(waterRoomPlant(s, id, c + 3, r + 3, 2000, -Infinity, null, ON)).toEqual({ ok: false, problem: 'no_plant' });
  });

  it('waters a realm plant by its host key', () => {
    const base = createNewPlayer(undefined, 0);
    const s = { ...base, realm: { ...base.realm, plants: { '4,3,4': plant('turnip_seed', 0) } } };
    expect(waterRealmPlant(s, '4,3,4', 10, -Infinity).ok).toBe(false);
    const res = waterRealmPlant(s, '4,3,4', 10, -Infinity, ON);
    if (!res.ok) throw new Error(res.problem);
    expect(res.state.realm.plants['4,3,4']!.watered).toBe('sprout');
    expect(waterRealmPlant(s, '9,9,9', 10, -Infinity, ON)).toEqual({ ok: false, problem: 'no_plant' });
  });
});
