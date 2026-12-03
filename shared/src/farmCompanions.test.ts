import { describe, expect, it } from 'vitest';
import { COMPANION_GROW_MULT, FARM_START_SOIL } from './config.ts';
import { plantSeed } from './farm.ts';
import { applyCompanions, arePartners, boostPlant, COMPANION_PAIRS, companionLine, companionLinks, companionsOf, realmKeyNeighbours, roomKeyNeighbours, roomNeighbourKeys } from './farmCompanions.ts';
import type { BlockContext } from './blocks.ts';
import { applyChange } from './ledger.ts';
import { CROP_TYPES, isSeedId } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import type { Plant } from './room.ts';
import { isFoodSeed, seedGrowMs } from './seeds.ts';
import type { SeedId } from './types.ts';

const free: BlockContext = { standing: [], from: null };
const plant = (seed: string, at: number, extra: Partial<Plant> = {}): Plant => ({ seed: seed as SeedId, plantedAt: at, readyAt: at + seedGrowMs(seed as SeedId), ...extra });

describe('GP3-7 companion pairs (data)', () => {
  it('has 8 distinct pairs of two different buyable-or-dropped food crop seeds, each tied to a real dish that uses both crops', async () => {
    const food = (await import('../data/food.json')).default as unknown as { id: string; inputs: Record<string, number> }[];
    expect(COMPANION_PAIRS).toHaveLength(8);
    const keys = new Set<string>();
    for (const p of COMPANION_PAIRS) {
      expect(p.a).not.toBe(p.b);
      for (const s of [p.a, p.b]) {
        expect(isSeedId(s), s).toBe(true);
        expect(isFoodSeed(s), s).toBe(true);
        expect(CROP_TYPES.some((c) => c.seed === s), s).toBe(true);
      }
      const key = [p.a, p.b].sort().join('+');
      expect(keys.has(key), key).toBe(false);
      keys.add(key);
      const dish = food.find((f) => f.id === p.dish);
      expect(dish, p.dish).toBeDefined();
      const crop = (s: string): string => CROP_TYPES.find((c) => c.seed === s)!.id;
      expect(dish!.inputs[crop(p.a)], p.dish).toBeGreaterThan(0);
      expect(dish!.inputs[crop(p.b)], p.dish).toBeGreaterThan(0);
    }
  });

  it('partners are symmetric', () => {
    expect(arePartners('turnip_seed', 'potato_seed')).toBe(true);
    expect(arePartners('potato_seed', 'turnip_seed')).toBe(true);
    expect(arePartners('turnip_seed', 'turnip_seed')).toBe(false);
    expect(arePartners('turnip_seed', 'berry_seed')).toBe(false);
    expect(companionsOf('carrot_seed').sort()).toEqual(['honey_root_seed', 'potato_seed', 'pumpkin_seed']);
    expect(companionsOf('dirt_seed')).toEqual([]);
  });
});

describe('GP3-7 the boost', () => {
  it('cuts the time left by 20% once, never for a ripe or spliced plant', () => {
    const p = plant('turnip_seed', 0);
    const b = boostPlant(p, 0);
    expect(b.readyAt).toBe(Math.round(seedGrowMs('turnip_seed') * COMPANION_GROW_MULT));
    expect(b.companion).toBe(true);
    expect(boostPlant(b, 0)).toBe(b); // once
    expect(boostPlant(p, p.readyAt)).toBe(p); // ripe
    const sp = plant('turnip_seed', 0, { with: 'potato_seed' });
    expect(boostPlant(sp, 0)).toBe(sp);
    // mid-growth: only the time left shrinks
    const half = seedGrowMs('turnip_seed') / 2;
    expect(boostPlant(p, half).readyAt).toBe(half + Math.round(half * COMPANION_GROW_MULT));
  });

  it('a new plant beside its partner boosts both; a lone plant or a non-partner changes nothing (no penalty)', () => {
    const lone = { '1,1': plant('turnip_seed', 0) };
    expect(applyCompanions(lone, '1,1', roomNeighbourKeys(1, 1), 0)).toBe(lone);
    const wrong = { '1,1': plant('turnip_seed', 0), '2,1': plant('berry_seed', 0) };
    expect(applyCompanions(wrong, '2,1', roomNeighbourKeys(2, 1), 0)).toBe(wrong);
    const diag = { '1,1': plant('turnip_seed', 0), '2,2': plant('potato_seed', 0) };
    expect(applyCompanions(diag, '2,2', roomNeighbourKeys(2, 2), 0)).toBe(diag); // diagonal is not beside
    const pair = { '1,1': plant('turnip_seed', 0), '2,1': plant('potato_seed', 30_000) };
    const out = applyCompanions(pair, '2,1', roomNeighbourKeys(2, 1), 30_000);
    expect(out['2,1']!.companion).toBe(true);
    expect(out['1,1']!.companion).toBe(true);
    expect(out['1,1']!.readyAt).toBe(30_000 + Math.round(90_000 * COMPANION_GROW_MULT));
  });

  it('replanting partners beside a plant never stacks a second boost', () => {
    let plants: Record<string, Plant> = { '0,0': plant('sunmelon_seed', 0) };
    for (let i = 0; i < 20; i++) {
      const at = i * 1000;
      plants = { ...plants, '1,0': plant('berry_seed', at) };
      plants = applyCompanions(plants, '1,0', roomNeighbourKeys(1, 0), at);
    }
    expect(plants['0,0']!.readyAt).toBe(Math.round(seedGrowMs('sunmelon_seed') * COMPANION_GROW_MULT));
  });

  it('PROPERTY: under any plant order on a small field no plant ever grows in less than COMPANION_GROW_MULT of its own time', () => {
    const seeds = [...new Set(COMPANION_PAIRS.flatMap((p) => [p.a, p.b])), 'dirt_seed'];
    for (let run = 0; run < 40; run++) {
      const rng = seededRng(run + 1);
      let plants: Record<string, Plant> = {};
      let at = 0;
      for (let step = 0; step < 200; step++) {
        at += Math.floor(rng() * 60_000);
        const c = Math.floor(rng() * 4);
        const r = Math.floor(rng() * 4);
        const key = `${c},${r}`;
        const old = plants[key];
        if (old) {
          if (at >= old.readyAt) {
            expect(old.readyAt - old.plantedAt).toBeGreaterThanOrEqual(Math.floor(seedGrowMs(old.seed) * COMPANION_GROW_MULT));
            const { [key]: _gone, ...rest } = plants;
            plants = rest;
          }
          continue;
        }
        const seed = seeds[Math.floor(rng() * seeds.length)]!;
        plants = applyCompanions({ ...plants, [key]: plant(seed, at) }, key, roomNeighbourKeys(c, r), at);
      }
      for (const p of Object.values(plants)) expect(p.readyAt - p.plantedAt).toBeGreaterThanOrEqual(Math.floor(seedGrowMs(p.seed) * COMPANION_GROW_MULT));
    }
  });

  it('companionLinks lists each side-by-side pair once (room and realm keys)', () => {
    const room = { '1,1': plant('turnip_seed', 0), '2,1': plant('potato_seed', 0), '1,2': plant('pepper_seed', 0), '3,1': plant('carrot_seed', 0), '5,5': plant('potato_seed', 0) };
    expect(companionLinks(room, roomKeyNeighbours).map((l) => l.join('|')).sort()).toEqual(['1,1|1,2', '1,1|2,1', '2,1|3,1']);
    const realm = { '4,3,4': plant('beet_seed', 0), '4,3,5': plant('leek_seed', 0), '5,4,4': plant('leek_seed', 0) };
    expect(companionLinks(realm, realmKeyNeighbours)).toEqual([['4,3,4', '4,3,5']]);
  });
});

describe('GP3-7 in plantSeed (the farm)', () => {
  it('a potato planted beside a growing turnip on farm soil boosts both', () => {
    let s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { turnip_seed: 1, potato_seed: 1 } }, 0)!;
    const { c, r } = FARM_START_SOIL;
    const a = plantSeed(s, s.player.farmRoomId, c, r, 'turnip_seed', 1000, free);
    if (!a.ok) throw new Error(a.problem);
    s = a.state;
    const b = plantSeed(s, s.player.farmRoomId, c + 1, r, 'potato_seed', 1000, free);
    if (!b.ok) throw new Error(b.problem);
    const farm = b.state.rooms.find((x) => x.id === s.player.farmRoomId)!;
    expect(farm.plants[`${c},${r}`]!.readyAt).toBe(1000 + Math.round(seedGrowMs('turnip_seed') * COMPANION_GROW_MULT));
    expect(farm.plants[`${c + 1},${r}`]!.readyAt).toBe(1000 + Math.round(seedGrowMs('potato_seed') * COMPANION_GROW_MULT));
  });
});

describe('GP3-7 companionLine (item card)', () => {
  it('names the partners, null for a seed without one', () => {
    expect(companionLine('beet_seed', (id) => id.replace('_seed', ''))).toBe('Grows 20% faster beside leek');
    expect(companionLine('potato_seed', (id) => id.replace('_seed', ''))).toBe('Grows 20% faster beside turnip or carrot');
    expect(companionLine('dirt_seed')).toBeNull();
  });
});
