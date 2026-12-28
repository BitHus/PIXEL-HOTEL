import { MINER_LODGE_PIECES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { MINER_LODGE_MODELS, MINER_SEAT_TOP } from './minerLodge.ts';
import { modelStats } from './common.ts';
import { loadPlaygroundFurniture } from './playgroundFurniture.ts';

await loadPlaygroundFurniture();

const liveParts = (g: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o.userData.live === true) out.push(o);
  });
  return out;
};

describe("MI-5 Miner's Lodge: every piece has its own chunky model", () => {
  const ids = Object.keys(MINER_LODGE_MODELS);
  it('all 12 pieces, registered as hand-made (no box fallback)', () => {
    expect([...ids].sort()).toEqual([...MINER_LODGE_PIECES].sort());
    for (const id of ids) {
      expect(HAND_MADE[id], id).toBe(MINER_LODGE_MODELS[id]);
      expect(getFurnitureType(id).modelOf, id).toBeUndefined();
    }
  });

  it('phone budget (<= 10 calls, <= 2400 triangles), inside the footprint, on the floor, about the data height', () => {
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
      const px = box.max.y * 32;
      expect(px, id).toBeGreaterThanOrEqual(t.height * 0.8);
      expect(px, id).toBeLessThanOrEqual(t.height * 1.25);
    }
  });

  it('both ultra rares glow, only the lantern moves; the bench has its seat height', () => {
    for (const id of ['ore_sampler', 'mithril_lantern']) {
      const t = getFurnitureType(id);
      expect(t.rank).toBe('ultra_rare');
      expect(t.light, id).toBeDefined();
      const lives = liveParts(furnitureModel(id, t.w, t.d));
      if (id === 'ore_sampler') {
        expect(lives).toHaveLength(0);
        continue;
      }
      expect(lives.length, id).toBeGreaterThan(0);
      expect(lives[0]!.userData.dynamic, id).toBe(true);
    }
    expect(MINER_SEAT_TOP.minecart_bench).toBeGreaterThan(0.3);
  });

  it('no pure-black surface', () => {
    for (const id of ids) {
      const t = getFurnitureType(id);
      furnitureModel(id, t.w, t.d).traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const c = (o.material as THREE.MeshStandardMaterial).color;
        if (c) expect(c.r + c.g + c.b, `${id} black part`).toBeGreaterThan(0.02);
      });
    }
  });
});
