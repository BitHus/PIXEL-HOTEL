import { blocksWallHook, createRoom, fitsRoomKind, getFurnitureType } from '@pixel-hotel/shared';
import { Box3, Group, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { U } from '../kit.ts';
import { furnitureModel, HAND_MADE } from '../models.ts';
import { livePose } from '../room/rareFindLife3d.ts';

it.each(['rose_arch', 'garden_well'])('%s sits below the tavern wall but still hides a hook', id => {
  const t = getFurnitureType(id);
  expect(fitsRoomKind(t, createRoom(1, 'shop', 1, 1, 'square_shop'))).toBe(true);
  expect(blocksWallHook(t)).toBe(true);
  const model = furnitureModel(id, t.w, t.d);
  const bounds = new Box3().setFromObject(model, true);
  expect(bounds.min.y).toBeCloseTo(0, 5);
  expect(bounds.max.y).toBeGreaterThanOrEqual(1.8);
  expect(bounds.max.y).toBeLessThan(2.3);
  model.traverse(part => {
    if (!part.userData.live) return;
    const box = new Box3().setFromObject(part, true);
    const motion = part.userData;
    const lift = motion.bob?.[0] ?? 0;
    const sweep = motion.glint?.[0] ?? 0;
    // Rotation about Z cannot carry a drifting petal farther than its radius.
    const radius = motion.sway ? Math.hypot(
      Math.max(box.max.x - part.position.x, part.position.x - box.min.x),
      Math.max(box.max.y - part.position.y, part.position.y - box.min.y),
    ) : 0;
    expect((radius ? part.position.y + radius : box.max.y) + lift).toBeLessThan(2.3);
    expect((radius ? Math.abs(part.position.x) + radius : Math.max(-box.min.x, box.max.x)) + sweep).toBeLessThan(t.w / U / 2);
    if (id === 'garden_well') {
      expect(livePose(motion, 0.5, true).dy).toBe(0);
      expect(box.max.y + lift).toBeLessThan(1.6); // below the eaves, including the rope
      expect(box.min.y - lift).toBeGreaterThan(0.5);
    }
  });
});

it.each([
  ['rose_arch', 0.6, 0, 1.8],
  ['garden_well', 0.65, 0.8, 1.34],
] as const)('%s keeps its central opening free of fixed parts', (id, halfWidth, low, high) => {
  const t = getFurnitureType(id);
  const g = new Group();
  HAND_MADE[id]!(g, t.w / U, t.d / U);
  // Test raw pieces before the renderer merges all wood with the same material.
  const opening = new Box3(new Vector3(-halfWidth, low, -1), new Vector3(halfWidth, high, 1));
  for (const part of g.children) {
    if (part.userData.live) continue; // swinging bucket and drifting petals are intentional
    expect(new Box3().setFromObject(part, true).intersectsBox(opening)).toBe(false);
  }
});
