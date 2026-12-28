import { FURNITURE_TYPES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { hex } from '../kit.ts';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { SoftPart, softMat } from './softBake.ts';
import { plinth, TROPHY_MODELS, trophyMetal } from './trophies.ts';
import { loadPlaygroundFurniture } from './playgroundFurniture.ts';

await loadPlaygroundFurniture();

describe('TP3 + TP5 trophy art (plinth kit + 25 toppers)', () => {
  const ids = Object.keys(TROPHY_MODELS);
  it('every trophy piece in the data has its own model (no placeholder boxes left)', () => {
    const data = FURNITURE_TYPES.map((t) => t.id).filter((id) => id.startsWith('trophy_')).sort();
    expect(data.length).toBe(25);
    expect([...ids].sort()).toEqual(data);
    for (const id of ids) expect(HAND_MADE[id], id).toBe(TROPHY_MODELS[id]);
  });
  it('keeps procedural trophies under 290 triangles and Blender barrels under 2000, inside one cell, 36 to 44 px tall', () => {
    for (const id of ids) {
      const t = getFurnitureType(id);
      const g = furnitureModel(id, t.w, t.d);
      const { calls, tris } = modelStats(g);
      const barrel = id.startsWith('trophy_barrel_');
      expect(calls, id).toBeLessThanOrEqual(barrel ? 4 : 1);
      expect(tris, id).toBeLessThanOrEqual(barrel ? 2000 : 290);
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
  it('keeps every casting and wood base matte under tavern light', () => {
    for (const id of ids) {
      const t = getFurnitureType(id);
      const group = furnitureModel(id, t.w, t.d);
      const mesh = group.children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      expect(mesh.material.roughness, id).toBeGreaterThanOrEqual(0.8);
      expect(mesh.material.metalness, id).toBe(0);
      expect(mesh.material.flatShading, id).toBe(false);
    }
  });
  it('keeps the rank jewel on the front plate and crimson velvet for gold alone', () => {
    for (const [metal, jewel] of [['bronze', 'sky'], ['silver', 'orchid'], ['gold', 'red']] as const) {
      const base = new SoftPart();
      plinth(base, metal);
      const { geometry } = base.mesh(softMat());
      const pos = geometry.getAttribute('position');
      const colors = geometry.getAttribute('color');
      const plate = new Set<number>();
      const top = new Set<number>();
      for (let i = 0; i < pos.count; i++) {
        const color = new THREE.Color(colors.getX(i), colors.getY(i), colors.getZ(i)).getHex();
        if (pos.getZ(i) > 0.35 && Math.abs(pos.getX(i)) < 0.06) plate.add(color);
        if (pos.getY(i) > 0.26) top.add(color);
      }
      geometry.dispose();
      expect(plate.has(new THREE.Color(hex(jewel)).getHex()), metal).toBe(true);
      expect(top.has(new THREE.Color(hex('crimson')).getHex()), metal).toBe(metal === 'gold');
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
