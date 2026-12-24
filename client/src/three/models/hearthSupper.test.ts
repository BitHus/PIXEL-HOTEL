import { HEARTH_SUPPER_PIECES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { HEARTH_SUPPER_MODELS } from './hearthSupper.ts';
import { modelStats } from './common.ts';

const liveParts = (g: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o.userData.live === true) out.push(o);
  });
  return out;
};

describe("MI-15 Hearth Supper: every piece has its own chunky model", () => {
  const ids = Object.keys(HEARTH_SUPPER_MODELS);
  it('all 8 pieces, registered as hand-made (no box fallback)', () => {
    expect([...ids].sort()).toEqual([...HEARTH_SUPPER_PIECES].sort());
    for (const id of ids) {
      expect(HAND_MADE[id], id).toBe(HEARTH_SUPPER_MODELS[id]);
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

  it('rare looks rare: the slices of the punch bowl turn and nothing in it gives light (owner 24 Dec: no glow on things); every rare has a live part; the cauldron bubbles rest when off', () => {
    const t = getFurnitureType('ember_punch_bowl');
    expect(t.rank).toBe('ultra_rare');
    expect(t.light).toBeDefined();
    const lives = liveParts(furnitureModel('ember_punch_bowl', t.w, t.d));
    furnitureModel('ember_punch_bowl', t.w, t.d).traverse((o) => {
      const m = o instanceof THREE.Mesh ? (o.material as THREE.MeshStandardMaterial) : null;
      if (m?.emissive) expect(m.emissive.getHex() === 0 || m.emissiveIntensity === 0).toBe(true);
    });
    expect(lives.some((l) => l.userData.spin !== undefined)).toBe(true);
    expect(lives.every((l) => l.userData.dynamic === true)).toBe(true);
    for (const id of HEARTH_SUPPER_PIECES.filter((x) => getFurnitureType(x).rank === 'rare')) {
      const r = getFurnitureType(id);
      expect(liveParts(furnitureModel(id, r.w, r.d)).length, id).toBeGreaterThan(0);
    }
    const c = getFurnitureType('mulling_cauldron');
    expect(liveParts(furnitureModel('mulling_cauldron', c.w, c.d)).some((l) => l.userData.offStill === true && l.userData.bob !== undefined)).toBe(true);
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
