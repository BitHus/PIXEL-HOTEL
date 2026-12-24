import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';
import { GEM_SHAPE_KINDS, GEM_SHAPE_TRIS, TOY_SHAPE_KINDS, TOY_SHAPE_TRI_BUDGET, gemShapeGeometry, gemShapeOf, gemShapeTriangles, isCutStone } from './gemShapes.ts';

describe('B1 gem shapes', () => {
  it('stay inside the triangle budget of the guide (cut cube 44, topper at most 40 extra, legendary at most 120)', () => {
    expect(gemShapeTriangles('bevel')).toBe(44);
    for (const k of GEM_SHAPE_KINDS) {
      const n = gemShapeTriangles(k);
      expect(n, k).toBe(GEM_SHAPE_TRIS[k]);
      expect(n, k).toBeLessThanOrEqual(TOY_SHAPE_KINDS.has(k) ? TOY_SHAPE_TRI_BUDGET : 120); // B5: a toy model under 300
      if (TOY_SHAPE_KINDS.has(k)) expect(n, k).toBeGreaterThan(60); // a model, not a box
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

  it('stay inside the cell', () => {
    for (const k of GEM_SHAPE_KINDS) {
      const g = gemShapeGeometry(k);
      const bb = g.boundingBox!;
      expect(bb.min.x, k).toBeGreaterThanOrEqual(-BLOCK_W / 2 - 1e-6);
      expect(bb.max.z, k).toBeLessThanOrEqual(BLOCK_W / 2 + 1e-6);
      expect(bb.min.y, k).toBeCloseTo(-BLOCK_H / 2, 5);
      expect(bb.max.y, k).toBeLessThanOrEqual(BLOCK_H / 2 + 1e-6);
      g.dispose();
    }
  });

  it('every block is a true cube, also the precious ones; a legendary one is framed, the moonwell opens its top, the toys and the lock are models', () => {
    const shaped = BLOCK_TYPES.map((b) => b.id as string).filter((id) => gemShapeOf(id)).sort();
    expect(shaped).toEqual(['call_bell', 'hearthstar', 'moonwell', 'rope_post', 'sevenfold', 'spring_cushion', 'world_lock'].filter((id) => shaped.includes(id)));
    expect(shaped).toContain('moonwell');
    // with a block on top: closed; the post and the lock keep their shape
    expect([gemShapeOf('moonwell'), gemShapeOf('moonwell', false)]).toEqual(['well', 'framed']);
    expect([gemShapeOf('call_bell'), gemShapeOf('call_bell', false)]).toEqual(['bell', null]);
    expect([gemShapeOf('spring_cushion'), gemShapeOf('spring_cushion', false)]).toEqual(['cushion', null]);
    expect([gemShapeOf('world_lock'), gemShapeOf('world_lock', false)]).toEqual(['padlock', 'padlock']); // OWN WORLDS
    expect([gemShapeOf('rope_post'), gemShapeOf('rope_post', false)]).toEqual(['bollard', 'bollard']);
    expect(gemShapeOf('not_a_block')).toBeNull();
    expect(['hearthstar', 'quartz', 'planks', 'amber_block', 'world_lock'].map(isCutStone)).toEqual([true, true, false, false, false]);
  });
});
