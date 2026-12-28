import { GIANT_CROPS } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cropModelForSeed } from '../blocks/cropModels3d.ts';
import { modelStats } from '../models/common.ts';
import { giantBurstColors, giantName } from './giantLook.ts';
import { GIANT_SHAPES, GIANT_TRI_BUDGET, giantShape } from './giantModels3d.ts';

describe('giant crops: their own shapes', () => {
  it('every giant crop has a model: its own shape, or a ripe crop to enlarge; every shape belongs to a giant crop', () => {
    for (const seed of GIANT_CROPS) expect(giantShape(seed) ?? cropModelForSeed(seed, 'full'), seed).not.toBeNull();
    for (const seed of Object.keys(GIANT_SHAPES)) expect(GIANT_CROPS as readonly string[]).toContain(seed);
  });
  for (const seed of Object.keys(GIANT_SHAPES)) {
    it(`${seed}: fills its 3 x 3, stands on the soil, stays under the tag and in budget`, () => {
      const m = giantShape(seed)!;
      const box = new THREE.Box3().setFromObject(m);
      const size = box.getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.z)).toBeGreaterThan(1.9);
      expect(Math.max(Math.abs(box.min.x), box.max.x, Math.abs(box.min.z), box.max.z)).toBeLessThan(1.55);
      expect(size.y).toBeGreaterThan(1.6);
      expect(box.max.y).toBeLessThan(2.85);
      expect(box.min.y).toBeLessThanOrEqual(0);
      expect(box.min.y).toBeGreaterThan(-0.35);
      const s = modelStats(m);
      expect(s.tris).toBeLessThanOrEqual(GIANT_TRI_BUDGET);
      expect(s.calls).toBeLessThanOrEqual(2);
      m.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const v of (o.geometry as THREE.BufferGeometry).getAttribute('position').array) expect(Number.isFinite(v)).toBe(true);
      });
    });
  }
  it('each giant bursts in its own colours and has a name', () => {
    expect(new Set(GIANT_CROPS.map((s) => giantBurstColors(s).join())).size).toBe(GIANT_CROPS.length);
    expect(giantName('butter_squash_seed')).toBe('butter squash');
  });
});
