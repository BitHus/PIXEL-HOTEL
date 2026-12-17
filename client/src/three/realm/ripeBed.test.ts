import { expect, it } from 'vitest';
import { hitRealmPlant, plantRealmSeed, realmKey, type Plant } from '@pixel-hotel/shared';
import { realmKit } from '../../../../shared/src/realm/testKit.ts';
import { ripeBed } from './ripeBed.ts';

const body = { x: 8.5, y: 5, z: 8.5 };
const root = { x: 9, y: 4, z: 8 };
const ready: Plant = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };

it('only connects ripe, matching, reachable food on the same level', () => {
  const plants: Record<string, Plant> = {
    '9,4,8': ready, '9,4,7': ready, '9,4,6': ready, '9,4,5': ready, '9,4,4': ready,
    '9,5,8': ready, '10,4,8': { ...ready, readyAt: 9 }, '11,4,8': ready,
    '9,4,9': { ...ready, with: 'potato_seed' }, '9,4,10': ready,
    '8,4,8': { ...ready, seed: 'potato_seed' }, '7,4,8': ready,
  };
  const picked = ripeBed(plants, root, body, 5, 0)!;
  const order: string[] = [];
  for (let i = 0; i < 10; i++) {
    const c = picked.next(plants, body, 12, 0);
    if (!c) break;
    order.push(realmKey(c));
    delete plants[realmKey(c)];
  }
  expect(order).toEqual(['9,4,8', '9,4,7', '9,4,6', '9,4,5']);
  expect(picked.contains(root)).toBe(true);
  expect(picked.next({ '9,4,8': { ...ready, plantedAt: 2 } }, body, 12, 0)).toBeNull();
});

it('refuses block seed, splice, unripe or distant starting points', () => {
  for (const p of [{ ...ready, seed: 'dirt_seed' as const }, { ...ready, with: 'potato_seed' as const }, { ...ready, readyAt: 8 }]) {
    expect(ripeBed({ '9,4,8': p }, root, body, 5, 0)).toBeNull();
  }
  expect(ripeBed({ '9,4,8': ready }, root, { ...body, x: 1 }, 5, 0)).toBeNull();
});

it('uses one real harvest per target and leaves produce on the ground until pickup', () => {
  const { s, g, ground, body } = realmKit({ potato_seed: 3 });
  let state = s;
  for (const dz of [0, 1, -1]) {
    const planted = plantRealmSeed(state, g, { ...ground, z: ground.z + dz }, 'potato_seed', 1, body);
    if (!planted.ok) throw Error(planted.problem);
    state = planted.state;
  }
  const at = state.realm.plants[realmKey(ground)]!.readyAt;
  const picked = ripeBed(state.realm.plants, ground, body, at, 0)!;
  for (let i = 0; i < 3; i++) {
    const cell = picked.next(state.realm.plants, body, at, 0)!;
    const hit = hitRealmPlant(state, cell, at + i * 1000, at + (i - 1) * 1000, () => 0.8, body);
    if (!hit.ok) throw Error(hit.problem);
    state = hit.state;
    expect(Object.keys(state.realm.plants)).toHaveLength(2 - i);
  }
  expect(picked.next(state.realm.plants, body, at, 0)).toBeNull();
  expect(state.realm.drops.length).toBeGreaterThan(0);
  expect(state.player.materials.potato).toBe(s.player.materials.potato);
});
