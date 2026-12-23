import { expect, it } from 'vitest';
import * as THREE from 'three';
import { BOSS_OPEN_MS, STAGGER_MS } from '@pixel-hotel/shared';
import { OpenRing3d, OPEN_RING_FROM_MS, openRingRadius } from './openRing3d.ts';

it('closes in while the opening runs out, and a finisher reel never shows it', () => {
  expect(openRingRadius(BOSS_OPEN_MS)).toBeGreaterThan(openRingRadius(BOSS_OPEN_MS / 2));
  expect(OPEN_RING_FROM_MS).toBeGreaterThan(STAGGER_MS);
  const ring = new OpenRing3d(new THREE.Group());
  ring.update(0.016, STAGGER_MS, 1, 1);
  expect(ring.mesh.visible).toBe(false);
  ring.update(0.016, BOSS_OPEN_MS, 1, 1);
  ring.update(0.016, 100, 1, 1); // stays until the end
  expect(ring.mesh.visible).toBe(true);
  ring.update(0.016, 0, 1, 1);
  expect(ring.mesh.visible).toBe(false);
});
