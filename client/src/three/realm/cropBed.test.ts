import { expect, it } from 'vitest';
import * as THREE from 'three';
import { plantRealmSeed, realmKey, R_STONE, setCell, toolKitOf, type Plant } from '@pixel-hotel/shared';
import { realmKit } from '../../../../shared/src/realm/testKit.ts';
import { nextBedCell } from './cropBed.ts';
import { CropBeds } from './cropBed3d.ts';

it('offers the two sides of a food bed one press at a time without spending extra seeds', () => {
  const { s, g, ground, body } = realmKit();
  let state = s;
  let target = ground;
  for (let i = 1; i <= 3; i++) {
    const result = plantRealmSeed(state, g, target, 'turnip_seed', i, body);
    if (!result.ok) throw Error(result.problem);
    state = result.state;
    expect(state.player.materials.turnip_seed).toBe(5 - i);
    const side = nextBedCell(state.realm, g, body, ground, 'turnip_seed', 0);
    if (i === 3) expect(side).toBeNull();
    else {
      expect(side).toMatchObject({ x: ground.x, y: ground.y });
      expect(Math.abs(side!.z - ground.z)).toBe(1);
      target = side!;
    }
  }
  expect(Object.keys(state.realm.plants)).toHaveLength(3);
});

it('keeps runoff clear, offers the dry side and allows the player to plant in the stream by hand', () => {
  const { s, g, ground, body } = realmKit();
  const seed = 'turnip_seed';
  const first = plantRealmSeed(s, g, ground, seed, 1, body);
  if (!first.ok) throw Error(first.problem);
  const wet = { ...ground, z: ground.z + 1 };
  const dry = { ...ground, z: ground.z - 1 };
  const stream = (x: number, y: number, z: number) => x === wet.x && y === wet.y + 1 && z === wet.z;
  expect(nextBedCell(first.state.realm, g, body, ground, seed, 0, 'hand', stream)).toEqual(dry);
  const second = plantRealmSeed(first.state, g, dry, seed, 2, body);
  if (!second.ok) throw Error(second.problem);
  expect(nextBedCell(second.state.realm, g, body, ground, seed, 0, 'hand', stream)).toBeNull();
  expect(second.state.player.materials.turnip_seed).toBe(3);
  // With the dam back, the same soil is available. The planting rule itself stays unchanged.
  expect(nextBedCell(second.state.realm, g, body, ground, seed, 0, 'hand', () => false)).toEqual(wet);
  expect(plantRealmSeed(second.state, g, wet, seed, 3, body).ok).toBe(true);
});

it('does not jump over a channel to reach a distant side or the next row', () => {
  const { s, g, ground, body } = realmKit();
  const centre: Plant = { seed: 'turnip_seed', plantedAt: 0, readyAt: 100 };
  const realm = { ...s.realm, plants: { [realmKey(ground)]: centre } };
  const stream = (x: number, y: number, z: number) => y === ground.y + 1
    && (x === ground.x + 1 || Math.abs(z - ground.z) === 1);
  expect(nextBedCell(realm, g, body, ground, 'turnip_seed', 0, 'steel', stream)).toBeNull();
});

it('ignores a changed seed, stone, an existing plant or an absent centre', () => {
  const { s, g, ground, body } = realmKit();
  const row = { ...s.realm, plants: { [realmKey(ground)]: { seed: 'turnip_seed', plantedAt: 0, readyAt: 100 } as Plant } };
  expect(nextBedCell(s.realm, g, body, ground, 'turnip_seed', 0)).toBeNull();
  expect(nextBedCell(row, g, body, ground, 'potato_seed', 0)).toBeNull();
  setCell(g, ground.x, ground.y, ground.z - 1, R_STONE);
  const side = { ...ground, z: ground.z + 1 };
  expect(nextBedCell(row, g, body, ground, 'turnip_seed', 0)).toEqual(side);
  row.plants[realmKey(side)] = { seed: 'potato_seed', plantedAt: 0, readyAt: 100 };
  expect(nextBedCell(row, g, body, ground, 'turnip_seed', 0)).toBeNull();
});

it.each([
  ['copper_shovel', 5, 1],
  ['iron_shovel', 7, 1],
  ['steel_shovel', 14, 2],
] as const)('uses the owned %s, one potato seed per press', (id, count, rows) => {
  const { s, g, ground, body } = realmKit({ potato_seed: 16 });
  const shovel = toolKitOf([id]).shovel;
  let state = s;
  let cell = ground;
  for (let i = 1; i <= count; i++) {
    const result = plantRealmSeed(state, g, cell, 'potato_seed', i, body);
    if (!result.ok) throw Error(result.problem);
    state = result.state;
    expect(state.player.materials.potato_seed).toBe(16 - i);
    expect(Object.keys(state.realm.plants)).toHaveLength(i);
    const next = nextBedCell(state.realm, g, body, ground, 'potato_seed', 0, shovel);
    if (i === count) expect(next).toBeNull();
    else {
      expect(next).not.toBeNull();
      cell = next!;
    }
  }
  expect(new Set(Object.keys(state.realm.plants).map(k => k.split(',')[0])).size).toBe(rows);
  expect(state.player.wallet).toEqual(s.player.wallet);
});

it('does not jump over a stone or a different crop to finish a longer bed', () => {
  const { s, g, ground, body } = realmKit();
  const centre: Plant = { seed: 'turnip_seed', plantedAt: 0, readyAt: 100 };
  const realm = { ...s.realm, plants: {
    [realmKey(ground)]: centre,
    [realmKey({ ...ground, z: ground.z + 1 })]: { ...centre, seed: 'potato_seed' as const },
  } };
  setCell(g, ground.x, ground.y, ground.z - 1, R_STONE);
  expect(nextBedCell(realm, g, body, ground, 'turnip_seed', 0, 'iron')).toBeNull();
});

it('merges neighbouring crops, keeps block seeds clear and removes the last bed at harvest', () => {
  const parent = new THREE.Group();
  const beds = new CropBeds(parent);
  const crop: Plant = { seed: 'turnip_seed', plantedAt: 0, readyAt: 100 };
  const plants = { '0,3,0': crop, '1,3,0': crop, '2,3,0': { ...crop, seed: 'dirt_seed' as const } };
  beds.set(plants);
  expect(parent.children).toHaveLength(1);
  const mesh = parent.children[0] as THREE.Mesh;
  const bounds = new THREE.Box3().setFromObject(mesh);
  expect(bounds.max.x).toBe(2);
  expect(bounds.max.y).toBeCloseTo(4.229);
  // No raised rail inside a continuous bed.
  const pos = mesh.geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getX(i) === 1 && pos.getZ(i) > 0.18 && pos.getZ(i) < 0.82) expect(pos.getY(i)).toBeLessThan(4.019);
  }
  expect(pos.count / 3).toBeLessThan(110);
  beds.set(plants);
  expect(parent.children[0]).toBe(mesh);
  beds.set({});
  expect(parent.children).toHaveLength(0);
});

it('frames a raised bed independently and removes its footprint without touching a neighbouring block seed', () => {
  const parent = new THREE.Group();
  const beds = new CropBeds(parent);
  const crop: Plant = { seed: 'turnip_seed', plantedAt: 0, readyAt: 100 };
  const block: Plant = { ...crop, seed: 'stone_seed' };
  const cells = { '4,3,7': crop, '4,4,8': crop, '4,4,9': block };
  beds.set(cells);
  const bounds = () => new THREE.Box3().setFromObject(parent);
  expect(bounds().min.toArray()).toEqual([4, 4, 7]);
  expect(bounds().max.z).toBe(9);
  expect(bounds().max.y).toBeCloseTo(5.229);
  const pos = (parent.children[0] as THREE.Mesh).geometry.getAttribute('position');
  // Both independent end frames remain on the height change.
  const tops = new Set<number>();
  for (let i = 0; i < pos.count; i++) if (pos.getZ(i) === 8 && pos.getY(i) % 1 > 0.2) tops.add(Math.floor(pos.getY(i)));
  expect([...tops].sort()).toEqual([4, 5]);
  beds.set({ '4,3,7': crop, '4,4,9': block });
  expect(bounds().max.z).toBe(8);
  expect(bounds().max.y).toBeLessThan(5);
  beds.set({ '4,4,9': block });
  expect(parent.children).toHaveLength(0);
});

it('keeps a steel shovel bed to one mesh with only four corner posts', () => {
  const parent = new THREE.Group();
  const beds = new CropBeds(parent);
  const plants: Record<string, Plant> = {};
  for (let x = 0; x < 7; x++) for (let z = 0; z < 2; z++) {
    plants[[x, 7, z].join(',')] = { seed: 'carrot_seed', plantedAt: 0, readyAt: 100 };
  }
  beds.set(plants);
  expect(parent.children).toHaveLength(1);
  const pos = (parent.children[0] as THREE.Mesh).geometry.getAttribute('position');
  let caps = 0;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 8.227) caps++;
  expect(caps / 6).toBe(4);
  expect(pos.count / 3).toBeLessThan(280);
});
