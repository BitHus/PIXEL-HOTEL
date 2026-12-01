// STYLE slice 7: the stairs block mesh and its placement numbers.
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, createRoom, type Room } from '@pixel-hotel/shared';
import { BLOCK_H, BLOCK_W, blockInstances, groundY, stairYaw } from './blockLayout.ts';
import { stairGeometry, stairSteps } from './stairGeo.ts';

const roomWith = (blocks: Room['blocks']): Room => ({ ...createRoom(1, 'farm', 1, 1), blocks });

describe('stairs mesh', () => {
  it('two steps fill the cell box: the lower one full, the upper one on the north half', () => {
    const [low, high] = stairSteps();
    expect(low!.cy - low!.sy / 2).toBeCloseTo(-BLOCK_H / 2);
    expect(high!.cy + high!.sy / 2).toBeCloseTo(BLOCK_H / 2);
    expect(high!.cz + high!.sz / 2).toBeLessThan(0.001); // ends at the cell middle
    expect(high!.cz - high!.sz / 2).toBeCloseTo(-BLOCK_W / 2); // starts at the north edge
  });
  it('the geometry keeps 6 face groups per step (the look materials map as on a cube)', () => {
    const g = stairGeometry();
    expect(g.groups).toHaveLength(12);
    expect(g.groups.map((x) => x.materialIndex)).toEqual([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(BLOCK_H / 2);
    expect(g.boundingBox!.min.z).toBeCloseTo(-BLOCK_W / 2);
  });
  it('a facing turns the north-rising mesh: east = -90 degrees about y', () => {
    expect(stairYaw(0)).toBeCloseTo(0);
    expect(stairYaw(1)).toBeCloseTo(-Math.PI / 2);
    expect(stairYaw(2)).toBeCloseTo(-Math.PI);
    // rotating (0, 0, -1) by the yaw of facing 1 points it to +x (east)
    expect(-Math.sin(stairYaw(1))).toBeCloseTo(1);
  });
  it('instances carry the stairs flag and facing; the ground ramps up the stair', () => {
    const room = roomWith({ '2,2': [{ id: 'oak_stairs', hits: 0, hitAt: 0, facing: 1 }], '3,2': [{ id: 'dirt', hits: 0, hitAt: 0 }] });
    const list = blockInstances(room, 0);
    expect(list.find((b) => b.c === 2)).toMatchObject({ stairs: true, facing: 1 });
    expect(list.find((b) => b.c === 3)!.stairs).toBeUndefined();
    expect(groundY(room, { x: 2.5 * BUILD_CELL, y: 2.5 * BUILD_CELL })).toBeCloseTo(BLOCK_H / 2);
    expect(groundY(room, { x: 3.5 * BUILD_CELL, y: 2.5 * BUILD_CELL })).toBeCloseTo(BLOCK_H);
    expect(groundY(room, { x: 0.5 * BUILD_CELL, y: 0.5 * BUILD_CELL })).toBe(0);
  });
});
