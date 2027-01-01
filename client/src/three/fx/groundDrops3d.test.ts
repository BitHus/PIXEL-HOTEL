import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { ROOM_DROP_CAP, spawnDrops } from '@pixel-hotel/shared';
import { groundDrops } from './groundDrops3d.ts';

const feet = { x: 0, y: 0, z: 0 };
const far = { ...feet, x: 9 };
it('draws saved and already-paid loot together and lands each stack once, without mutating state', () => {
  const onPickup = vi.fn();
  const field = groundDrops(new THREE.Group(), { onPickup });
  const { drops } = spawnDrops({ x: 0, y: 0 }, [{ item: 'stone', qty: 3 }], 1);
  const before = structuredClone(drops);
  field.spawn([{ itemId: 'wood', count: 8 }, { itemId: 'resin', count: 1 }], feet);
  for (let i = 0; i < 60; i++) field.update(1 / 60, i / 60, far, drops);
  expect(field.views.size).toBe(3);
  expect(onPickup).not.toHaveBeenCalled();
  for (let i = 60; i < 180; i++) field.update(1 / 60, i / 60, feet);
  expect(onPickup.mock.calls.map(([item]) => item).sort()).toEqual(['resin', 'stone', 'wood']);
  expect(drops).toEqual(before);
  expect(field.views.size).toBe(0);
});

it('bounds large bursts, instances identical stacks and clears them on leaving', () => {
  const onPickup = vi.fn();
  const field = groundDrops(new THREE.Group(), { onPickup });
  for (let i = 0; i < 200; i++) field.spawn([{ itemId: 'wood', qty: 10 }], feet);
  field.update(0.016, 1, far);
  expect(field.views.size).toBe(ROOM_DROP_CAP);
  expect(field.counts.drawn).toBeGreaterThan(0);
  expect(field.counts.drawn).toBeLessThan(ROOM_DROP_CAP);
  field.clear();
  field.update(0.016, 2, feet);
  expect(field.counts).toEqual({ drops: 0, drawn: 0 });
  expect(onPickup).not.toHaveBeenCalled();
});
