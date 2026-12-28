import { FURNITURE_TYPES, RARE_FIND_PIECES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { modelStats } from './common.ts';
import { RARE_FIND_MODELS } from './rareFinds.ts';
import { loadPlaygroundFurniture } from './playgroundFurniture.ts';

await loadPlaygroundFurniture();

/** The live parts (userData.live, kept as dynamic children by common.ts) of a model. */
const liveParts = (g: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o.userData.live === true) out.push(o);
  });
  return out;
};

describe('RF-A2 rare finds: each of the 12 pieces has its own hand-made model', () => {
  const ids = Object.keys(RARE_FIND_MODELS);
  it('every rare-find piece in the data has its own model (no modelOf + tint)', () => {
    expect([...ids].sort()).toEqual([...RARE_FIND_PIECES].sort());
    for (const id of ids) {
      expect(HAND_MADE[id], id).toBe(RARE_FIND_MODELS[id]);
      expect(getFurnitureType(id).modelOf, id).toBeUndefined();
    }
    expect(FURNITURE_TYPES.filter((t) => RARE_FIND_PIECES.includes(t.id)).length).toBe(12);
  });

  it('phone budget (<= 10 calls, <= 2400 triangles, live parts and flames included), inside the footprint, about the data height', () => {
    for (const id of ids) {
      const t = getFurnitureType(id);
      const g = furnitureModel(id, t.w, t.d);
      g.updateMatrixWorld(true);
      const { calls, tris } = modelStats(g);
      expect(calls, id).toBeLessThanOrEqual(10);
      expect(tris, id).toBeLessThanOrEqual(2400);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y, id).toBeGreaterThanOrEqual(-0.001);
      expect(box.max.x - box.min.x, id).toBeLessThanOrEqual(t.w / 32 + 0.001);
      if (!t.wall) expect(box.max.z - box.min.z, id).toBeLessThanOrEqual(t.d / 32 + 0.001);
      else expect(box.max.z, id).toBeLessThanOrEqual(0.5);
      // These three sprite heights imply minima above the tavern rail (2.30).
      // Keep the sprites and hook rules intact. Measure their 3D silhouettes in cells.
      if (id === 'kings_heart_jar' || id === 'nightpearl_orrery' || id === 'ancestor_shrine') {
        expect(box.max.y, id).toBeGreaterThanOrEqual(2.2);
        expect(box.max.y, id).toBeLessThan(2.3);
      } else {
        const px = box.max.y * 32;
        expect(px, id).toBeGreaterThanOrEqual(t.height * 0.8);
        expect(px, id).toBeLessThanOrEqual(t.height * 1.25);
      }
    }
  });

  it('no pure-black surface; legendary pieces stand taller than a common chair', () => {
    const chair = new THREE.Box3().setFromObject(furnitureModel('chair', 32, 32)).max.y;
    for (const id of ids) {
      const t = getFurnitureType(id);
      const g = furnitureModel(id, t.w, t.d);
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mm of mats) {
          const c = (mm as THREE.MeshStandardMaterial).color;
          if (c) expect(c.r + c.g + c.b, `${id} black part`).toBeGreaterThan(0.02);
        }
      });
      if (t.rank === 'legendary' && t.id !== 'greedy_guts') expect(new THREE.Box3().setFromObject(g).max.y, id).toBeGreaterThan(chair * 1.6);
    }
  });

  it('moving parts are live dynamic children with a motion recipe, shared between clones', () => {
    const withLive = ['nightpearl_orrery', 'gilded_vault_door', 'kings_heart_jar', 'prospector_pan', 'diamond_prism', 'golden_oak'];
    for (const id of withLive) {
      const t = getFurnitureType(id);
      const a = liveParts(furnitureModel(id, t.w, t.d));
      const b = liveParts(furnitureModel(id, t.w, t.d));
      expect(a.length, id).toBeGreaterThan(0);
      for (const l of a) {
        expect(l.userData.dynamic, id).toBe(true);
        const keys = ['spin', 'bob', 'sway', 'beat', 'glint', 'rise', 'poke'].filter((k) => l.userData[k] !== undefined);
        expect(keys.length, id).toBeGreaterThan(0);
      }
      // Clones share buffers (one build per type).
      const ga = a[0]!.children[0] as THREE.Mesh;
      const gb = b[0]!.children[0] as THREE.Mesh;
      expect(ga.geometry).toBe(gb.geometry);
    }
  });
});
