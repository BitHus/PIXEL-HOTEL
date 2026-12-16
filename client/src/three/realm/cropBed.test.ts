import { expect, it } from 'vitest';
import * as THREE from 'three';
import { plantRealmSeed, realmKey, R_STONE, setCell, type Plant } from '@pixel-hotel/shared';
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

it('merges neighbouring crops, keeps block seeds clear and removes the last bed at harvest', () => {
  const parent = new THREE.Group();
  const beds = new CropBeds(parent);
  const crop: Plant = { seed: 'turnip_seed', plantedAt: 0, readyAt: 100 };
  const plants = { '0,3,0': crop, '1,3,0': crop, '2,3,0': { ...crop, seed: 'dirt_seed' as const } };
  beds.set(plants);
  expect(parent.children).toHaveLength(1);
  const mesh = parent.children[0] as THREE.Mesh;
  expect(mesh.geometry.getAttribute('position').count / 6).toBe(14);
  expect(new THREE.Box3().setFromObject(mesh).max.x).toBe(2);
  beds.set(plants);
  expect(parent.children[0]).toBe(mesh);
  beds.set({});
  expect(parent.children).toHaveLength(0);
});
