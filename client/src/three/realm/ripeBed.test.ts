import { expect, it } from 'vitest';
import { hitRealmPlant, plantRealmSeed, realmKey, type Plant } from '@pixel-hotel/shared';
import { realmKit } from '../../../../shared/src/realm/testKit.ts';
import { nearBed, replantBed, replantTargets, ripeBed, trackBed } from './ripeBed.ts';

const body = { x: 8.5, y: 5, z: 8.5 };
const root = { x: 9, y: 4, z: 8 };
const ready: Plant = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };

it('marks only available hosts in pick order up to the number of seeds', () => {
  const second = { ...root, z: 7 };
  const plan = { seed: ready.seed, cells: [root, second, { ...root, x: 10 }] };
  expect(replantTargets(plan, 1, c => c !== root)).toEqual([second]);
  expect(replantTargets(plan, 0, () => true)).toEqual([]);
  expect(replantTargets(plan, 5, c => c === root)).toEqual([root]);
});

it('allows walking across a picked bed to gather seeds but ends the offer away from the bed', () => {
  const plan = { seed: ready.seed, cells: [root, { ...root, x: 10 }] };
  expect(nearBed(plan, { ...body, x: 13.5 }, 0)).toBe(true);
  expect(nearBed(plan, { ...body, x: 14.5 }, 0)).toBe(false);
});

it('offers the whole original patch only after its last pick, never a splice', () => {
  const pick = trackBed();
  const second = { ...root, z: 7 };
  expect(pick({ '9,4,8': ready, '9,4,7': ready }, root, body, 5, 0)).toBeNull();
  expect(pick({ '9,4,7': ready }, second, body, 6, 0)).toEqual({ seed: ready.seed, cells: [root, second] });
  expect(pick({ '9,4,8': { ...ready, with: 'potato_seed' } }, root, body, 6, 0)).toBeNull();
});

it('walks onto the soil before each single-seed planting and stops at an empty bag', async () => {
  const { s, g, ground } = realmKit({ potato_seed: 2 });
  let state = s;
  const cells = [0, 1, -1, 2].map(dz => ({ ...ground, z: ground.z + dz }));
  const events: string[] = [];
  let feet = body;
  await replantBed({ cells, seed: 'potato_seed', count: cells.length }, {
    current: () => true,
    empty: cell => !state.realm.plants[realmKey(cell)],
    async walk(to) {
      events.push('walk');
      feet = { ...to, x: to.x + 0.5, z: to.z + 0.5 };
      return true;
    },
    api: {
      async realmPlant(cell, seed, sweep) {
        expect(sweep).toBe(false);
        expect(feet).toEqual({ x: cell.x + 0.5, y: cell.y + 1, z: cell.z + 0.5 });
        const result = plantRealmSeed(state, g, cell, seed, 10, feet);
        if (!result.ok) return { kind: 'refused', problem: result.problem };
        state = result.state;
        return { kind: 'planted', cell, changed: [], gains: [] };
      },
    },
    async planted() { events.push('plant'); },
    refused: reason => events.push(reason),
    partial: () => { throw Error('already reported empty bag'); },
  });
  expect(events).toEqual(['walk', 'plant', 'walk', 'plant', 'walk', 'empty']);
  expect(state.player.materials.potato_seed ?? 0).toBe(0);
  expect(Object.keys(state.realm.plants)).toEqual(cells.slice(0, 2).map(realmKey));
});

it('uses the next free host outside the marks when the first becomes occupied during the walk', async () => {
  const cells = [8, 9, 10].map(z => ({ ...root, z }));
  const bed = { cells, seed: ready.seed };
  const targets = replantTargets(bed, 2, () => true);
  let occupied = false;
  const planted: number[] = [];
  await replantBed({ ...bed, count: targets.length }, {
    current: () => true,
    empty: cell => !occupied || cell !== cells[0],
    async walk() { occupied = true; return true; },
    api: {
      async realmPlant(cell) {
        planted.push(cell.z);
        return { kind: 'planted', cell, changed: [], gains: [] };
      },
    },
    planted: async () => {},
    refused: reason => { throw Error(reason); },
    partial: () => { throw Error('unused seed'); },
  });
  expect(planted).toEqual([9, 10]);
});

it.each([2, 4])('skips an unreachable host and plants up to the offered count of %i', async count => {
  const cells = [8, 9, 10, 11].map(z => ({ ...root, z }));
  const planted: number[] = [];
  const reports: number[] = [];
  await replantBed({ cells, seed: ready.seed, count }, {
    current: () => true,
    empty: () => true,
    walk: async to => to.z !== 9,
    api: {
      async realmPlant(cell) {
        planted.push(cell.z);
        return { kind: 'planted', cell, changed: [], gains: [] };
      },
    },
    planted: async () => {},
    refused: reason => { throw Error(reason); },
    partial: done => reports.push(done),
  });
  expect(planted).toEqual(count === 2 ? [8, 10] : [8, 10, 11]);
  expect(reports).toEqual(count === 2 ? [] : [3]);
});

it.each(['cancel', 'occupied', 'blocked'])('spends no seed after %s on the way', async reason => {
  let walking = false;
  const reports: number[] = [];
  await replantBed({ cells: [root], seed: ready.seed, count: 1 }, {
    current: () => !walking || reason !== 'cancel',
    empty: () => !walking || reason !== 'occupied',
    async walk() { walking = true; return reason !== 'blocked'; },
    api: { realmPlant: async () => { throw Error('unexpected planting'); } },
    planted: async () => {},
    refused: () => {},
    partial: done => reports.push(done),
  });
  expect(walking).toBe(true);
  expect(reports).toEqual(reason === 'cancel' ? [] : [0]);
});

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
