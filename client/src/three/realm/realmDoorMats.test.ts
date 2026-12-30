import { describe, expect, it } from 'vitest';
import { inPlot, newRealm } from '@pixel-hotel/shared';
import { matsMesh } from '../room/doorMats3d.ts';
import { gateMat } from './realmDoorMats.ts';
import { gridOf } from './realmSync.ts';
import { gatePlan } from './gardenGatePlan.ts';

const SEEDS = [1, 2, 3, 12345, 777, 9001, 424242, 31337, 5, 99];

describe('door mats on the land (DOORS D5)', () => {
  it('the gate mat lies on the doorstep side, outside the tavern plot, pointing away from the gate', () => {
    for (const seed of SEEDS) {
      const plan = gatePlan(gridOf(newRealm(seed)))!;
      const m = gateMat(plan);
      expect(inPlot(plan.plot, Math.floor(m.x), Math.floor(m.z))).toBe(false);
      expect(Math.hypot(m.x - (plan.doorstep.x + 0.5), m.z - (plan.doorstep.z + 0.5))).toBeLessThan(0.6);
      expect(m.yaw).toBeCloseTo(plan.awayYaw, 6);
      expect(m.ground).toBe(plan.doorstep.y);
    }
  });

  it('the land has one mesh over its ground, never a pick target', () => {
    const mat = gateMat(gatePlan(gridOf(newRealm(1)))!);
    const mesh = matsMesh([mat])!;
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeGreaterThan(mat.ground!);
    expect(mesh.raycast.length).toBe(0);
  });
});
