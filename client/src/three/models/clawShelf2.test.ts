// MI-9 + MI-13: every new claw prize, pressed bloom and wild curio has its own hand-made model within the phone budget.
import { CLAW_SHELF2_PIECES, CROP_TYPES, WILD_CURIOS, getFurnitureType, pressedBloomId } from '@pixel-hotel/shared';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HAND_MADE, furnitureModel } from '../models.ts';
import { BLOOMS_CURIOS_MODELS } from './bloomsCurios.ts';
import { CLAW_SHELF2_MODELS } from './clawShelf2.ts';
import { modelStats } from './common.ts';

const liveParts = (g: THREE.Object3D): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (o.userData.live === true) out.push(o);
  });
  return out;
};

const BLOOMS = CROP_TYPES.map((c) => pressedBloomId(c.id));
const ALL = { ...CLAW_SHELF2_MODELS, ...BLOOMS_CURIOS_MODELS };

describe('MI-9 claw second shelf + MI-13 pressed blooms and wild curios: own chunky models', () => {
  it('every piece registered as hand-made (no box fallback)', () => {
    expect(Object.keys(CLAW_SHELF2_MODELS).sort()).toEqual([...CLAW_SHELF2_PIECES].sort());
    expect(Object.keys(BLOOMS_CURIOS_MODELS).sort()).toEqual([...BLOOMS, ...WILD_CURIOS].sort());
    for (const id of Object.keys(ALL)) {
      expect(HAND_MADE[id], id).toBe(ALL[id]);
      expect(getFurnitureType(id).modelOf, id).toBeUndefined();
    }
  });

  it('phone budget (<= 10 calls, <= 2400 triangles), inside the footprint, on the floor, about the data height', () => {
    for (const id of Object.keys(ALL)) {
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

  it('rare looks rare: every rare-or-better piece has a live part; Barrelby glints and winks; the windmill rests when off', () => {
    for (const id of Object.keys(ALL)) {
      const t = getFurnitureType(id);
      if (t.rank === 'common') continue;
      expect(liveParts(furnitureModel(id, t.w, t.d)).length, id).toBeGreaterThan(0);
    }
    const b = getFurnitureType('claw_barrelby');
    expect(liveParts(furnitureModel('claw_barrelby', b.w, b.d)).filter((l) => l.userData.glint !== undefined).length).toBeGreaterThanOrEqual(2);
    const w = getFurnitureType('claw_toy_windmill');
    expect(liveParts(furnitureModel('claw_toy_windmill', w.w, w.d)).some((l) => l.userData.spin !== undefined && l.userData.offStill === true)).toBe(true);
    for (const id of BLOOMS.filter((x) => getFurnitureType(x).rank === 'ultra_rare')) {
      const t = getFurnitureType(id);
      expect(liveParts(furnitureModel(id, t.w, t.d)).some((l) => l.userData.glint !== undefined), id).toBe(true);
    }
  });

  it('the tap toys carry one poke part (the slime squishes, Rattles rattles)', () => {
    for (const id of ['claw_plush_slime', 'claw_plush_skeleton']) {
      const t = getFurnitureType(id);
      const pokes = liveParts(furnitureModel(id, t.w, t.d)).filter((l) => l.userData.poke !== undefined);
      expect(pokes, id).toHaveLength(1);
      expect(pokes[0]!.userData.dynamic, id).toBe(true);
    }
  });

  it('no pure-black surface', () => {
    for (const id of Object.keys(ALL)) {
      const t = getFurnitureType(id);
      furnitureModel(id, t.w, t.d).traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const c = (o.material as THREE.MeshStandardMaterial).color;
        if (c) expect(c.r + c.g + c.b, `${id} black part`).toBeGreaterThan(0.02);
      });
    }
  });
});
