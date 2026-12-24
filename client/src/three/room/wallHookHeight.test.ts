import { BUILD_CELL, FURNITURE_TYPES, blocksWallHook, createRoom, fitsRoomKind, getFurnitureType, type FurnitureType } from '@pixel-hotel/shared';
import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { furnitureModel } from '../models.ts';

// The shared placement rule cannot inspect Three meshes. Measure the floor-to-top
// distance here, including overhangs such as the pot on the stove, before any wall lift.
function topOfModel(type: FurnitureType): number {
  const model = furnitureModel(type.id, type.w, type.d);
  return new Box3().setFromObject(model, true).max.y;
}

describe('tavern hook clearance against the actual furniture models', () => {
  it.each([
    ['barrel', 1.13, false],
    ['shelf', 2.11, true],
    ['display_case', 1.74, true],
    ['boat_shelf', 1.68, true],
    ['stove', 1.69, false],
    ['lord_chair', 1.80, true],
  ] as const)('%s keeps its clearance within one world pixel of the audit', (id, auditedHeight, blocked) => {
    const type = getFurnitureType(id);
    const height = topOfModel(type);
    expect(Math.abs(height - auditedHeight), `${id} top ${height} cells`).toBeLessThanOrEqual(1 / BUILD_CELL);
    expect(blocksWallHook(type)).toBe(blocked);
  });

  it('catches missing and stale tall silhouettes even when the sprite height includes the floor', () => {
    const shop = createRoom(1, 'shop', 1, 1, 'square_shop');
    const drift: string[] = [];
    for (const type of FURNITURE_TYPES) {
      if (!fitsRoomKind(type, shop) || type.wall || !type.blocks) continue;
      const height = topOfModel(type);
      const surface = (type.top?.h ?? 0) / BUILD_CELL;
      // The lord chair sits exactly at 1.8 in the model. Its Float32 vertices
      // store the same number as 1.7999999523162842.
      const expected = surface >= 1.6 || height >= Math.fround(1.8);
      if (blocksWallHook(type) !== expected) {
        drift.push(`${type.id} model=${height.toFixed(4)} surface=${surface.toFixed(4)} expected blocked=${expected}`);
      }
    }
    expect(drift).toEqual([]);
  });
});
