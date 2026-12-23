import { describe, expect, it } from 'vitest';
import { inPlot, newRealm, shaftEntrance } from '@pixel-hotel/shared';
import { matsMesh } from '../room/doorMats3d.ts';
import { gateMat, shaftMats } from './realmDoorMats.ts';
import { gridOf } from './realmSync.ts';
import { gatePlan } from './gardenGatePlan.ts';

const SEEDS = [1, 2, 3, 12345, 777, 9001, 424242, 31337, 5, 99];

describe('door mats on the land (DOORS D5)', () => {
  it('the mine mat and the rune ring lie on their own stand cells, the mat turned out through the face', () => {
    for (const seed of SEEDS) {
      const e = shaftEntrance(gridOf(newRealm(seed)))!;
      const [mine, ring] = shaftMats(e);
      expect([Math.floor(mine!.x), Math.floor(mine!.z), mine!.ground]).toEqual([e.mine.x, e.mine.z, e.mine.y]);
      expect([Math.floor(ring!.x), Math.floor(ring!.z), ring!.ground]).toEqual([e.crypt.x, e.crypt.z, e.crypt.y]);
      expect(mine!.yaw).toBeCloseTo(Math.atan2(e.face.dx, e.face.dz), 6);
      expect(ring!.shape).toBe('ring');
    }
  });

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

  it('all land mats are one mesh over their ground, never a pick target', () => {
    const e = shaftEntrance(gridOf(newRealm(1)))!;
    const mesh = matsMesh(shaftMats(e))!;
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeGreaterThan(Math.min(e.mine.y, e.crypt.y));
    expect(mesh.raycast.length).toBe(0);
  });
});
