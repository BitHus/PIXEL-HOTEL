import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BLOCK_TYPES, MATERIAL_TYPES } from '@pixel-hotel/shared';
import { plantModel } from './plants3d.ts';
import { SEED_TREE_TRI_BUDGET, seedTreeModel, triangles, trunkColour } from './seedTrees3d.ts';
import { seedLook } from '../fx/seedLooks.ts';

const blockSeeds = BLOCK_TYPES.map((b) => `${b.id}_seed`).filter((id) => MATERIAL_TYPES.some((m) => m.id === id));
const STAGES = ['sprout', 'small', 'full'] as const;
const meshesOf = (o: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  o.traverse((x) => (x as THREE.Mesh).isMesh && out.push(x as THREE.Mesh));
  return out;
};

describe('seed trees 9 Dec (block seeds grow a tree in their own colours and pattern)', () => {
  it('every block seed builds all three stages: at most 3 meshes, the crown patterned, real blocks on the grown tree', () => {
    expect(blockSeeds.length).toBeGreaterThanOrEqual(25);
    for (const id of blockSeeds) {
      for (const st of STAGES) {
        const ms = meshesOf(seedTreeModel(id, st));
        expect(ms.length, `${id} ${st}`).toBeLessThanOrEqual(3);
        const crown = ms.find((m) => m.name === 'crown');
        expect((crown?.material as THREE.MeshStandardMaterial | undefined)?.map, `${id} ${st}`).toBeTruthy();
        expect(ms.some((m) => m.name === 'fruit'), `${id} ${st}`).toBe(st === 'full');
      }
    }
  });
  it(`every stage stays within ${SEED_TREE_TRI_BUDGET} triangles; a full farm of 80 grown trees within 80 x the budget`, () => {
    let farm = 0;
    for (const id of blockSeeds) {
      for (const st of STAGES) expect(triangles(seedTreeModel(id, st)), `${id} ${st}`).toBeLessThanOrEqual(SEED_TREE_TRI_BUDGET);
    }
    for (let i = 0; i < 80; i++) farm += triangles(plantModel(blockSeeds[i % blockSeeds.length]!, 'full'));
    expect(farm).toBeLessThanOrEqual(80 * SEED_TREE_TRI_BUDGET);
    console.log(`seed trees: full farm of 80 = ${farm} triangles`);
  });
  it('copies share geometry and materials (so the realm and the farm instance them)', () => {
    const a = meshesOf(plantModel('stone_seed', 'full'));
    const b = meshesOf(plantModel('stone_seed', 'full'));
    a.forEach((m, i) => {
      expect(m.geometry).toBe(b[i]!.geometry);
      expect(m.material).toBe(b[i]!.material);
    });
  });
  it('the trunk is never near-black and every tree shape is used by some block seed', () => {
    for (const id of blockSeeds) expect(trunkColour(seedLook(id))).not.toMatch(/^(ink|outline|black)$/);
    expect(new Set(blockSeeds.map((id) => seedLook(id).tree)).size).toBe(6);
  });
});

describe('seed trees: every rank keeps its trunk', () => {
  it('rare, ultra rare and legendary block seeds still have the wood mesh (glints merge with the trunk)', () => {
    for (const id of ['glass_seed', 'lava_glass_seed', 'mossy_stone_seed', 'quartz_seed']) {
      for (const st of ['small', 'full'] as const) {
        let wood = false;
        seedTreeModel(id, st).traverse((o) => (wood ||= o.name === 'wood'));
        expect(wood, `${id} ${st}`).toBe(true);
      }
    }
  });
});
