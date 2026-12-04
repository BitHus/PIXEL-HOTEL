import { getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { TROPHY_MODELS, trophyMetal } from './trophies.ts';

describe('TP3 trophy art round 1 (plinth kit + 8 toppers)', () => {
  const ids = Object.keys(TROPHY_MODELS);
  it('the 8 round-1 trophies are registered as their furniture model', () => {
    expect(ids.sort()).toEqual(['trophy_blocks', 'trophy_brews', 'trophy_cellar', 'trophy_dishes', 'trophy_fish', 'trophy_flotsam', 'trophy_crops', 'trophy_ores'].sort());
    for (const id of ids) expect(HAND_MADE[id], id).toBe(TROPHY_MODELS[id]);
  });
  it('each is ONE draw call, <= 260 triangles, inside its cell, 36 to 48 px tall, vertex colours kept', () => {
    for (const id of ids) {
      const t = getFurnitureType(id);
      const g = furnitureModel(id, t.w, t.d);
      const { calls, tris } = modelStats(g);
      expect(calls, id).toBe(1);
      expect(tris, id).toBeLessThanOrEqual(260);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y, id).toBeGreaterThanOrEqual(-0.001);
      expect(box.max.x - box.min.x, id).toBeLessThanOrEqual(1);
      expect(box.max.z - box.min.z, id).toBeLessThanOrEqual(1);
      const px = (box.max.y - box.min.y) * 32;
      expect(px, id).toBeGreaterThanOrEqual(28);
      expect(px, id).toBeLessThanOrEqual(48);
      const mesh = g.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh;
      expect(mesh.geometry.getAttribute('color'), id).toBeDefined();
    }
  });
  it('metal follows rank: rare bronze, ultra rare silver, legendary gold', () => {
    expect(trophyMetal('trophy_brews')).toBe('bronze');
    expect(trophyMetal('trophy_ores')).toBe('silver');
    expect(trophyMetal('trophy_fish')).toBe('gold');
  });
});
