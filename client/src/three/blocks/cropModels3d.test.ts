import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CROP_TYPES as CROPS, type Plant } from '@pixel-hotel/shared';
import { isSheetCrop } from './cropSheet3d.ts';
import { plantState } from './plantLooks.ts';
import { CROP_MODEL_IDS, CROP_TRI_BUDGET, cropModel, cropOfSeedModel, GLOWING, type CropStage } from './cropModels3d.ts';

const STAGES: CropStage[] = ['sprout', 'small', 'full'];

function stats(g: THREE.Object3D): { tris: number; calls: number; top: number; reach: number } {
  let tris = 0;
  let calls = 0;
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    calls++;
    const geo = o.geometry as THREE.BufferGeometry;
    tris += (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
  });
  const box = new THREE.Box3().setFromObject(g);
  return { tris, calls, top: box.max.y, reach: Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) };
}

describe('FV2 crop models', () => {
  it('covers every crop of crops.json and maps each seed to its crop', () => {
    expect([...CROP_MODEL_IDS].sort()).toEqual(CROPS.map((c) => c.id).sort());
    for (const c of CROPS) expect(cropOfSeedModel(c.seed)).toBe(c.id);
    expect(cropOfSeedModel('nope_seed')).toBeNull();
  });

  it('stays inside the triangle and draw-call budget, inside the cell, and grows stage by stage', () => {
    for (const id of CROP_MODEL_IDS) {
      const s = STAGES.map((st) => stats(cropModel(id, st)!));
      for (const [i, x] of s.entries()) {
        expect(x.tris, `${id} ${STAGES[i]}`).toBeLessThanOrEqual(CROP_TRI_BUDGET);
        expect(x.calls, `${id} ${STAGES[i]}`).toBeLessThanOrEqual(GLOWING[`${id}:${STAGES[i]}`] ? 2 : 1);
        expect(x.reach, `${id} ${STAGES[i]}`).toBeLessThan(0.4);
      }
      expect(s[0]!.reach, `${id} sprout smaller than growing`).toBeLessThan(s[1]!.reach);
      expect(s[1]!.top, `${id} growing not taller than ripe`).toBeLessThan(s[2]!.top + 0.02);
      expect(s[1]!.tris, `${id} ripe shows more than growing`).toBeLessThan(s[2]!.tris);
    }
  });

  it('the crops of the sheet have a half grown look between young and ripe, in the same budget', () => {
    const half = CROP_MODEL_IDS.filter((id) => cropModel(id, 'half'));
    expect(half).toEqual(CROP_MODEL_IDS.filter(isSheetCrop));
    expect(half).toHaveLength(10);
    for (const id of half) {
      const x = stats(cropModel(id, 'half')!);
      expect(x.tris, id).toBeLessThanOrEqual(CROP_TRI_BUDGET);
      expect(x.calls, id).toBe(1);
      expect(x.reach, id).toBeLessThan(0.4);
    }
    const p = { plantedAt: 0, readyAt: 1000 } as Plant;
    expect([0, 600, 800, 1000].map((t) => plantState(p, t).look)).toEqual(['sprout', 'small', 'half', 'full']);
    expect(plantState(p, 800).stage).toBe('small'); // looks only: the rules still see the small stage
  });

  it('shares one material for all crops (instancing: +0 draw calls per kind)', () => {
    const mats = new Set<THREE.Material>();
    for (const id of CROP_MODEL_IDS) cropModel(id, 'small')!.traverse((o) => { if (o instanceof THREE.Mesh) mats.add(o.material as THREE.Material); });
    expect(mats.size).toBe(1);
  });
});
