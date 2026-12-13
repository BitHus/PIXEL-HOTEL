import { BEDCHAMBER_PIECES, FURNITURE_TYPES, getFurnitureType } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { BEDCHAMBER_MODELS, BED_SEAT_TOP, BED_TOP } from './bedchamber.ts';
import { modelStats } from './common.ts';
import { lidShown } from '../room/bedchamberLife3d.ts';

const liveParts = (g: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o.userData.live === true) out.push(o);
  });
  return out;
};

describe('MI-1 Snug Bedchamber: every piece has its own chunky model', () => {
  const ids = Object.keys(BEDCHAMBER_MODELS);
  it('all 12 pieces, registered as hand-made (no box fallback, no modelOf)', () => {
    expect([...ids].sort()).toEqual([...BEDCHAMBER_PIECES].sort());
    for (const id of ids) {
      expect(HAND_MADE[id], id).toBe(BEDCHAMBER_MODELS[id]);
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

  it('rare looks rare: the ultra rare bed stands taller than the plain bed and drifts; every lie and new sit seat has its height', () => {
    const plain = new THREE.Box3().setFromObject(furnitureModel('bed', 64, 96)).max.y;
    expect(new THREE.Box3().setFromObject(furnitureModel('starcanopy_bed', 64, 96)).max.y).toBeGreaterThan(plain * 1.6);
    const stars = liveParts(furnitureModel('starcanopy_bed', 64, 96));
    expect(stars.map((l) => l.userData.bed)).toEqual(['drift']);
    expect(stars[0]!.userData.dynamic).toBe(true);
    expect(liveParts(furnitureModel('rocking_chair', 32, 32)).map((l) => l.userData.bed)).toEqual(['rock']);
    for (const t of FURNITURE_TYPES.filter((x) => BEDCHAMBER_PIECES.includes(x.id))) {
      if (t.seats.some((s) => s.pose === 'lie')) expect(BED_TOP[t.id], t.id).toBeGreaterThan(0.2);
      if (t.seats.some((s) => s.pose === 'sit')) expect(BED_SEAT_TOP[t.id], t.id).toBeGreaterThan(0.2);
    }
  });

  it('T13-2: the box bed roof is a lid that hides while the own avatar lies in that bed (and only then)', () => {
    const lids = liveParts(furnitureModel('box_bed', 64, 96));
    expect(lids.map((l) => l.userData.bed)).toEqual(['lid']);
    expect(lids[0]!.userData.dynamic).toBe(true);
    // the lid holds the roof: its top is the model's top
    const top = new THREE.Box3().setFromObject(furnitureModel('box_bed', 64, 96)).max.y;
    expect(new THREE.Box3().setFromObject(lids[0]!).max.y).toBeCloseTo(top, 3);
    const bed = { x: 320, y: 320, facing: 'down' as const, typeId: 'box_bed' };
    expect(lidShown(bed, { lying: true, at: { x: 320, y: 272 } })).toBe(false); // the lie seat (dy -48)
    expect(lidShown(bed, { lying: false, at: { x: 320, y: 272 } })).toBe(true);
    expect(lidShown(bed, { lying: true, at: { x: 600, y: 600 } })).toBe(true); // lying in another bed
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
