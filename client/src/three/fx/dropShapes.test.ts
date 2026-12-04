import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DROP_CROP_LONG, DROP_CROP_SIZE, dropChunk, dropShapeOf } from './dropShapes.ts';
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
  it('every model is a group named chunk with at most 4 small meshes, above the ground', () => {
    for (const id of ['dirt', 'planks', 'turnip_seed', 'turnip', 'wood', 'copper_ore', 'gold', 'gem', 'cloth', 'no_such_item']) {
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
