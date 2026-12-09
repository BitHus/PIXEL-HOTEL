import { FURNITURE_TYPES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { TROPHY_MODELS, trophyMetal } from './trophies.ts';

describe('TP3 + TP5 trophy art (plinth kit + 25 toppers)', () => {
  const ids = Object.keys(TROPHY_MODELS);
  it('every trophy piece in the data has its own model (no placeholder boxes left)', () => {
    const data = FURNITURE_TYPES.map((t) => t.id).filter((id) => id.startsWith('trophy_')).sort();
    expect(data.length).toBe(25);
    expect([...ids].sort()).toEqual(data);
    for (const id of ids) expect(HAND_MADE[id], id).toBe(TROPHY_MODELS[id]);
  });
  it('each is ONE draw call, <= 290 triangles (9 Dec: +24 for the legendary rank trim), inside its cell, 36 to 44 px tall, vertex colours kept', () => {
    for (const id of ids) {
      const t = getFurnitureType(id);
      const g = furnitureModel(id, t.w, t.d);
      const { calls, tris } = modelStats(g);
      expect(calls, id).toBe(1);
      expect(tris, id).toBeLessThanOrEqual(290);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y, id).toBeGreaterThanOrEqual(-0.001);
      expect(box.max.x - box.min.x, id).toBeLessThanOrEqual(1);
      expect(box.max.z - box.min.z, id).toBeLessThanOrEqual(1);
      const px = (box.max.y - box.min.y) * 32;
      expect(px, id).toBeGreaterThanOrEqual(36);
      expect(px, id).toBeLessThanOrEqual(44);
      const mesh = g.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh;
      expect(mesh.geometry.getAttribute('color'), id).toBeDefined();
    }
  });
  it('metal follows rank: rare bronze, ultra rare silver, legendary gold', () => {
    expect(trophyMetal('trophy_brews')).toBe('bronze');
    expect(trophyMetal('trophy_ores')).toBe('silver');
    expect(trophyMetal('trophy_fish')).toBe('gold');
    expect(trophyMetal('trophy_barrel_bronze')).toBe('bronze');
    expect(trophyMetal('trophy_barrel_silver')).toBe('silver');
    expect(trophyMetal('trophy_barrel_gold')).toBe('gold');
  });
});
