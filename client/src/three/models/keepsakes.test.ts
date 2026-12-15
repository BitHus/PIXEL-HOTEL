import { FURNITURE_TYPES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { KEEPSAKE_MODELS } from './keepsakes.ts';

describe('RG2 keepsakes: each regular\'s keepsake has its own model', () => {
  const ids = Object.keys(KEEPSAKE_MODELS);
  it('every keepsake in the data has its own hand-made model (no tinted stand-in)', () => {
    const data = FURNITURE_TYPES.map((t) => t.id).filter((id) => id.startsWith('keepsake_')).sort();
    expect(data.length).toBe(10); // 6 RG2 + 4 D10 (the places' regulars)
    expect([...ids].sort()).toEqual(data);
    for (const id of ids) expect(HAND_MADE[id], id).toBe(KEEPSAKE_MODELS[id]);
  });
  it('cheap to draw (<= 10 calls, <= 2400 triangles), inside the footprint, on the floor, about the data height', () => {
    for (const id of ids) {
      const t = getFurnitureType(id);
      const g = furnitureModel(id, t.w, t.d);
      const { calls, tris } = modelStats(g);
      expect(calls, id).toBeLessThanOrEqual(10);
      expect(tris, id).toBeLessThanOrEqual(2400);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y, id).toBeGreaterThanOrEqual(-0.001);
      expect(box.max.x - box.min.x, id).toBeLessThanOrEqual(t.w / 32 + 0.001);
      if (!t.wall) expect(box.max.z - box.min.z, id).toBeLessThanOrEqual(t.d / 32 + 0.001);
      else expect(box.max.z, id).toBeLessThanOrEqual(0.5);
      const px = box.max.y * 32;
      expect(px, id).toBeGreaterThanOrEqual(t.height * 0.8);
      expect(px, id).toBeLessThanOrEqual(t.height * 1.25);
    }
  });
});
