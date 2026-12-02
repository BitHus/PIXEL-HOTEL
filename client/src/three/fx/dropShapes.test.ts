import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { dropChunk, dropShapeOf } from './dropShapes.ts';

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
});
