import { BARDS_CORNER_PIECES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { BARDS_CORNER_MODELS } from './bardsCorner.ts';
import { modelStats } from './common.ts';

const liveParts = (g: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o.userData.live === true) out.push(o);
  });
  return out;
};

describe("MI-14 Bard's Corner: every piece has its own chunky model", () => {
  const ids = Object.keys(BARDS_CORNER_MODELS);
  it('all 9 pieces, registered as hand-made (no box fallback)', () => {
    expect([...ids].sort()).toEqual([...BARDS_CORNER_PIECES].sort());
    for (const id of ids) {
      expect(HAND_MADE[id], id).toBe(BARDS_CORNER_MODELS[id]);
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

  it('rare looks rare: the hurdy-gurdy glows, its wheel turns and glints cross; every rare has a live part; the drapes gather', () => {
    const t = getFurnitureType('hurdy_gurdy');
    expect(t.rank).toBe('ultra_rare');
    expect(t.light).toBeDefined();
    const lives = liveParts(furnitureModel('hurdy_gurdy', t.w, t.d));
    expect(lives.length).toBeGreaterThanOrEqual(3);
    expect(lives.some((l) => (l.userData.spin ?? 0) > 0)).toBe(true);
    expect(lives.every((l) => l.userData.dynamic === true)).toBe(true);
    for (const id of BARDS_CORNER_PIECES.filter((x) => getFurnitureType(x).rank === 'rare')) {
      const r = getFurnitureType(id);
      expect(liveParts(furnitureModel(id, r.w, r.d)).length, id).toBeGreaterThan(0);
    }
    const c = getFurnitureType('stage_curtain');
    const drapes = liveParts(furnitureModel('stage_curtain', c.w, c.d)).filter((l) => l.userData.gather !== undefined);
    expect(drapes).toHaveLength(2);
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
