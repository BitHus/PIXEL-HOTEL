import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { dropModel, DROP_BLOCK_W, DROP_CROP_LONG, DROP_CROP_SIZE, DROP_PIP_H, dropChunk, dropShapeOf, isPipSeed } from './dropShapes.ts';
import { itemColor } from '../core/itemColor.ts';
import { CROP_MODEL_IDS } from '../blocks/cropModels3d.ts';

describe('drop shapes (what a ground drop looks like)', () => {
  it('picks a shape by what the item is', () => {
    expect(dropShapeOf('dirt')).toBe('block');
    expect(dropShapeOf('turnip_seed')).toBe('seed');
    expect(dropShapeOf('turnip')).toBe('crop');
    expect(dropShapeOf('wood')).toBe('log');
    expect(dropShapeOf('copper_ore')).toBe('ore');
    expect(dropShapeOf('gold')).toBe('coin');
    expect(dropShapeOf('gem')).toBe('gem');
    expect(dropShapeOf('no_such_item')).toBe('pebble');
  });
  it('28 DEC: the rough jewel of the mine drops in its own colour, not as a sky-blue gem of money', () => {
    const stone = dropModel('gem', 'ultra_rare').getObjectByName('chunk')!.children[0] as THREE.Mesh;
    expect('#' + (stone.material as THREE.MeshStandardMaterial).color.getHexString()).toBe(itemColor('gem').toLowerCase());
  });
  it('every model is a group named chunk with at most 4 small meshes, above the ground', () => {
    for (const id of ['dirt', 'planks', 'turnip_seed', 'turnip', 'wood', 'copper_ore', 'gold', 'gem', 'cloth', 'stripe_pike', 'pebble_perch', 'no_such_item']) {
      const g = dropChunk(id, '#c0a060');
      expect(g.name, id).toBe('chunk');
      let n = 0;
      g.traverse((o) => { if (o instanceof THREE.Mesh) n++; });
      expect(n, id).toBeGreaterThan(0);
      expect(n, id).toBeLessThanOrEqual(4);
      const b = new THREE.Box3().setFromObject(g);
      expect(b.min.y, id).toBeGreaterThanOrEqual(-0.01);
      expect(b.max.y, id).toBeLessThan(0.45);
      expect(b.max.x - b.min.x, id).toBeLessThan(0.5);
    }
  });
  it('B6: an ultra rare or legendary block drops as a cut stone (the chamfered cube in small), a common or rare one as the rounded mini block', () => {
    const geos = (id: string): THREE.BufferGeometry[] => {
      const out: THREE.BufferGeometry[] = [];
      dropChunk(id, '#c0a060').traverse((o) => { if (o instanceof THREE.Mesh) out.push(o.geometry as THREE.BufferGeometry); });
      return out;
    };
    for (const id of ['sunstone', 'obsidian', 'hearthstar', 'moonwell']) {
      const [body, cap] = geos(id);
      expect((body!.getIndex()?.count ?? 0) / 3, id).toBe(44);
      expect(body, id).toBe(geos('cinder_block')[0]);
      expect(cap, id).toBeDefined();
      const b = new THREE.Box3().setFromObject(dropChunk(id, '#c0a060'));
      expect(b.min.y, id).toBeGreaterThanOrEqual(0);
      expect(b.max.y, id).toBeLessThan(0.45);
      expect(b.max.x - b.min.x, id).toBeCloseTo(DROP_BLOCK_W, 3);
    }
    for (const id of ['dirt', 'glass', 'amber_block']) expect(geos(id)[0], id).not.toBe(geos('sunstone')[0]);
  });
  it('B6: a fallen block seed is its pip in the seed look (shared geometry, one material per look); a food seed keeps the plain seed', () => {
    const first = (id: string): THREE.Mesh => {
      let m: THREE.Mesh | null = null;
      dropChunk(id, '#c0a060').traverse((o) => { if (!m && o instanceof THREE.Mesh) m = o; });
      return m!;
    };
    expect(isPipSeed('dirt_seed')).toBe(true);
    expect(isPipSeed('stone_bricks_seed')).toBe(true);
    expect(isPipSeed('turnip_seed')).toBe(false);
    const [dirt, brick] = [first('dirt_seed'), first('brick_seed')];
    expect(dirt.geometry).toBe(brick.geometry);
    expect(dirt.material).not.toBe(brick.material);
    expect(first('dirt_seed').material).toBe(dirt.material);
    expect((dirt.material as THREE.MeshStandardMaterial).map).toBeTruthy();
    expect(first('turnip_seed').geometry).not.toBe(dirt.geometry);
    const b = new THREE.Box3().setFromObject(dropChunk('brick_seed', '#c0a060'));
    expect(b.min.y).toBeGreaterThanOrEqual(-0.001);
    expect(b.max.y).toBeLessThan(0.45);
    expect(b.max.y).toBeGreaterThan(DROP_PIP_H);
  });
  it('FV3: a crop drops as its harvested model in small, one cached mesh per crop', () => {
    for (const id of CROP_MODEL_IDS) {
      expect(dropShapeOf(id), id).toBe('crop');
      const a = dropChunk(id, '#c0a060');
      const meshes: THREE.Mesh[] = [];
      a.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
      expect(meshes.length, id).toBe(1);
      const b = new THREE.Box3().setFromObject(a);
      const dims = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((p, q) => p - q);
      expect(dims[1]!, id).toBeLessThanOrEqual(DROP_CROP_SIZE + 1e-6);
      expect(dims[2]!, id).toBeLessThanOrEqual(DROP_CROP_LONG + 1e-6);
      expect(Math.max(dims[1]! / DROP_CROP_SIZE, dims[2]! / DROP_CROP_LONG), id).toBeCloseTo(1, 3);
      expect(b.min.y, id).toBeGreaterThanOrEqual(0);
      let again: THREE.Mesh | null = null;
      dropChunk(id, '#c0a060').traverse((o) => { if (o instanceof THREE.Mesh) again = o; });
      expect(again!.geometry, id).toBe(meshes[0]!.geometry);
      expect(again!.material, id).toBe(meshes[0]!.material);
    }
  });
});
