import { GOLD_PIECES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { GOLD_MODELS } from './gold.ts';

describe('gold pieces in 3D (GOLD AS FURNITURE)', () => {
  it('every ladder piece has a hand-made model, cheap to draw, inside its cell, on the floor', () => {
    for (const p of GOLD_PIECES) {
      expect(GOLD_MODELS[p.id], p.id).toBeDefined();
      expect(HAND_MADE[p.id], p.id).toBe(GOLD_MODELS[p.id]);
      const t = getFurnitureType(p.id);
      const g = furnitureModel(p.id, t.w, t.d);
      const { calls, tris } = modelStats(g);
      expect(calls, p.id).toBeLessThanOrEqual(8);
      expect(tris, p.id).toBeLessThan(3000);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y, p.id).toBeGreaterThanOrEqual(-0.001);
      expect(box.max.x - box.min.x, p.id).toBeLessThanOrEqual(1.001);
      expect(box.max.z - box.min.z, p.id).toBeLessThanOrEqual(1.001);
    }
  });

  it('small pieces stay small (they sit on a bar top); the stack and the chest are the big ones', () => {
    const height = (id: string): number => {
      const t = getFurnitureType(id);
      const b = new THREE.Box3().setFromObject(furnitureModel(id, t.w, t.d));
      return b.max.y - b.min.y;
    };
    for (const id of ['coin_bronze', 'coin_silver', 'coin_gold', 'coin_bag', 'gold_ingot']) expect(height(id), id).toBeLessThan(0.5);
    expect(height('gold_stack')).toBeGreaterThan(height('gold_ingot'));
    expect(height('vault_chest')).toBeGreaterThan(height('coin_bag'));
  });
});
