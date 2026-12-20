import { BUILD_CELL, blocksWallHook, footprintSize, getFurnitureType, poseAtCell, seatSpots } from '@pixel-hotel/shared';
import { Box3, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { YAW } from '../core/facing.ts';
import { furnitureModel } from '../models.ts';

it.each(['bone_throne', 'folding_screen'])('%s keeps its trim below the wall and still covers a hook', id => {
  const t = getFurnitureType(id);
  const bounds = new Box3().setFromObject(furnitureModel(id, t.w, t.d), true);
  expect(bounds.min.y).toBeCloseTo(0, 5);
  expect(bounds.max.y).toBeGreaterThanOrEqual(1.8);
  expect(bounds.max.y).toBeLessThan(2.3);
  expect(blocksWallHook(t)).toBe(true);
});

it('the Bone throne seat still lands on the cushion in every orientation', () => {
  const t = getFurnitureType('bone_throne');
  for (const facing of t.facings) {
    const pose = poseAtCell(t, facing, 3, 5);
    const spots = seatSpots(pose, t);
    expect(spots).toHaveLength(1);
    const spot = spots[0]!;
    expect(spot.pose).toBe('sit');
    const model = furnitureModel(t.id, t.w, t.d);
    model.rotation.y = YAW[facing];
    model.position.set(pose.x / BUILD_CELL, 0, (pose.y - footprintSize(t, facing).d / 2) / BUILD_CELL);
    model.updateMatrixWorld(true);
    const ray = new Raycaster(new Vector3(spot.x / BUILD_CELL, 1, spot.y / BUILD_CELL), new Vector3(0, -1, 0));
    expect(ray.intersectObject(model, true)[0]?.point.y, facing).toBeCloseTo(0.64, 4);
  }
});
