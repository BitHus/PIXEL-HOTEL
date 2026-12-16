import { FISHERS_REST_PIECES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { FISHERS_REST_MODELS, FISHER_LIE_TOP, FISHER_SEAT_TOP } from './fishersRest.ts';
import { modelStats } from './common.ts';

const liveParts = (g: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o.userData.live === true) out.push(o);
  });
  return out;
};

describe("MI-7 Fisher's Rest: every piece has its own chunky model", () => {
  const ids = Object.keys(FISHERS_REST_MODELS);
  it('all 12 pieces, registered as hand-made (no box fallback)', () => {
    expect([...ids].sort()).toEqual([...FISHERS_REST_PIECES].sort());
    for (const id of ids) {
      expect(HAND_MADE[id], id).toBe(FISHERS_REST_MODELS[id]);
      expect(getFurnitureType(id).modelOf, id).toBeUndefined();
    }
  });

  it('keeps the lighthouse reward out of the workshop set and lets it light a table', () => {
    expect(HAND_MADE.beacon_bottle).toBeDefined();
    expect(ids).not.toContain('beacon_bottle');
    expect(getFurnitureType('beacon_bottle')).toMatchObject({ onSurface: true, freeOnSurface: true, use: 'toggle', inCatalog: false, light: { radius: 80 } });
  });

  it('phone budget (<= 10 calls, <= 2400 triangles), inside the footprint, on the floor, about the data height', () => {
    for (const id of [...ids, 'beacon_bottle']) {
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

  it('rare looks rare: the ultra rare glows and moves, every rare has a live part; the stool and hammock have their heights', () => {
    const t = getFurnitureType('pearl_table');
    expect(t.rank).toBe('ultra_rare');
    expect(t.light).toBeDefined();
    const lives = liveParts(furnitureModel('pearl_table', t.w, t.d));
    expect(lives.length).toBeGreaterThanOrEqual(3);
    expect(lives.every((l) => l.userData.dynamic === true)).toBe(true);
    for (const id of FISHERS_REST_PIECES.filter((x) => getFurnitureType(x).rank === 'rare')) {
      const r = getFurnitureType(id);
      expect(liveParts(furnitureModel(id, r.w, r.d)).length, id).toBeGreaterThan(0);
    }
    expect(liveParts(furnitureModel('shell_chime', 24 / 32, 4 / 32)).length).toBeGreaterThan(0);
    expect(FISHER_SEAT_TOP.rope_stool).toBeGreaterThan(0.3);
    expect(FISHER_LIE_TOP.net_hammock).toBeGreaterThan(0.4);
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
