import { describe, expect, it } from 'vitest';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';
import { GEM_SHAPE_KINDS, GEM_SHAPE_TRIS, GEM_TOPPER_H, TOY_SHAPE_KINDS, TOY_SHAPE_TRI_BUDGET, gemShapeGeometry, gemShapeOf, gemShapeTriangles } from './gemShapes.ts';

describe('B1 gem shapes', () => {
  it('stay inside the triangle budget of the guide (cut cube 44, topper at most 40 extra, legendary at most 120)', () => {
    expect(gemShapeTriangles('bevel')).toBe(44);
    for (const k of GEM_SHAPE_KINDS) {
      const n = gemShapeTriangles(k);
      expect(n, k).toBe(GEM_SHAPE_TRIS[k]);
      expect(n, k).toBeLessThanOrEqual(TOY_SHAPE_KINDS.has(k) ? TOY_SHAPE_TRI_BUDGET : 120); // B5: a toy model under 300
      if (TOY_SHAPE_KINDS.has(k)) expect(n, k).toBeGreaterThan(60); // a model, not a box
      if (k === 'bow' || k === 'hood') expect(n, k).toBeLessThanOrEqual(52); // B3: the plain cube 12 + at most 40
      if (k === 'spires' || k === 'caps') expect(n - 44, k).toBeLessThanOrEqual(40);
    }
  });

  it('draw like a cube: only the six material groups of BoxGeometry, every index in one group', () => {
    for (const k of GEM_SHAPE_KINDS) {
      const g = gemShapeGeometry(k);
      expect(g.groups.every((gr) => gr.materialIndex! >= 0 && gr.materialIndex! <= 5), k).toBe(true);
      expect(g.groups.reduce((s, gr) => s + gr.count, 0), k).toBe(g.getIndex()!.count);
      g.dispose();
    }
  });

  it('keep the cube in its cell and only the topper rises above it', () => {
    for (const k of GEM_SHAPE_KINDS) {
      const g = gemShapeGeometry(k);
      const bb = g.boundingBox!;
      expect(bb.min.x, k).toBeGreaterThanOrEqual(-BLOCK_W / 2 - 1e-6);
      expect(bb.max.z, k).toBeLessThanOrEqual(BLOCK_W / 2 + 1e-6);
      expect(bb.min.y, k).toBeCloseTo(-BLOCK_H / 2, 5);
      expect(bb.max.y, k).toBeLessThanOrEqual(BLOCK_H / 2 + GEM_TOPPER_H[k] + 1e-6);
      g.dispose();
    }
  });

  it('go to the ultra rare and legendary cubes; a topper only while nothing stands on the block', () => {
    expect(gemShapeOf('hearthstar')).toBe('crown');
    expect(gemShapeOf('hearthstar', false)).toBe('bevel');
    expect(gemShapeOf('moonwell')).toBe('bowl');
    expect(gemShapeOf('quartz')).toBe('spires');
    expect(gemShapeOf('glowshroom')).toBe('caps');
    expect(gemShapeOf('cinder_block')).toBe('bevel');
    expect(gemShapeOf('amber_block')).toBeNull(); // rare: the painted bevel only
    expect(gemShapeOf('planks')).toBeNull();
    expect([gemShapeOf('gift_box'), gemShapeOf('gift_box', false)]).toEqual(['bow', null]);
    expect([gemShapeOf('toadstool'), gemShapeOf('toadstool', false)]).toEqual(['hood', null]);
    expect(gemShapeOf('not_a_block')).toBeNull();
    // B5: bell and cushion are a model on the top of a stack, the rope post always
    expect([gemShapeOf('call_bell'), gemShapeOf('call_bell', false)]).toEqual(['bell', null]);
    expect([gemShapeOf('spring_cushion'), gemShapeOf('spring_cushion', false)]).toEqual(['cushion', null]);
    expect([gemShapeOf('world_lock'), gemShapeOf('world_lock', false)]).toEqual(['padlock', 'padlock']); // OWN WORLDS
    expect([gemShapeOf('rope_post'), gemShapeOf('rope_post', false)]).toEqual(['bollard', 'bollard']);
  });
});
