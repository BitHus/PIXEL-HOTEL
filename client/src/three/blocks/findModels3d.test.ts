// FARM 19 DEC B: placed wild finds in ROOMS are drawn as their find model (only with nothing on top), the model fits the block box.
import { describe, expect, it } from 'vitest';
import { createRoom, WILD_FIND_DEFS, type Room } from '@pixel-hotel/shared';
import { WILD_MODELS, WILD_PARTS_MAX } from '../realm/wildFindsPlan.ts';
import { BLOCK_H, BLOCK_W, blockInstances } from './blockLayout.ts';
import { findModel } from './findModels3d.ts';

const cell = (id: string) => ({ id: id as never, hits: 0, hitAt: 0 });
const roomWith = (blocks: Room['blocks']): Room => ({ ...createRoom(1, 'hotel', 1, 1), blocks });

describe('placed finds in rooms (FARM 19 DEC B)', () => {
  it('a find with a model and nothing on top is marked find; under a block, a plain block and a find without a model are not', () => {
    const kind = Object.keys(WILD_MODELS).find((k) => WILD_FIND_DEFS.some((t) => t.id === k))!;
    expect(kind).toBeDefined();
    const room = roomWith({ '1,1': [cell(kind)], '2,1': [cell(kind), cell('dirt')], '3,1': [cell('dirt'), cell(kind)], '4,1': [cell('dirt')] });
    const list = blockInstances(room, 0);
    const at = (c: number, level: number) => list.find((b) => b.c === c && b.level === level)!;
    expect(at(1, 0).find).toBe(true);
    expect(at(2, 0).find).toBeUndefined(); // a block sits on it: keeps its cube, nothing floats
    expect(at(3, 1).find).toBe(true); // on top of a stack
    expect(at(4, 0).find).toBeUndefined();
  });

  it('every find model is one vertex-coloured geometry inside its block box (standing on its floor), cached per kind', () => {
    for (const kind of Object.keys(WILD_MODELS)) {
      const g = findModel(kind)!;
      expect(g, kind).not.toBeNull();
      expect(g.attributes.color, kind).toBeDefined();
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(b.min.y, kind).toBeGreaterThanOrEqual(-BLOCK_H / 2 - 0.05);
      expect(b.max.y, kind).toBeLessThanOrEqual(BLOCK_H / 2 + 0.1); // the rare sparkle may peek a hair over the box
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), kind).toBeLessThanOrEqual(BLOCK_W / 2 + 0.1);
      expect(g.attributes.position!.count / 3, kind).toBeLessThanOrEqual(kind === 'pearl_shell' ? 500 : WILD_PARTS_MAX * 12); // the pearl shell is a grown net (27 Dec), the rest at most WILD_PARTS_MAX boxes of 12 triangles
      expect(findModel(kind)).toBe(g);
    }
    expect(findModel('dirt')).toBeNull();
  });
});
