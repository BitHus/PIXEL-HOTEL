import { describe, expect, it } from 'vitest';
import { inPlot, newRealm } from '@pixel-hotel/shared';
import { matsMesh } from '../room/doorMats3d.ts';
import { frontMat, ringMiddle, shaftMats } from './realmDoorMats.ts';
import { gridOf } from './realmSync.ts';
import { FACES, shaftPlan } from './shaftHousePlan.ts';
import { frontPlan } from './tavernFrontPlan.ts';

const SEEDS = [1, 2, 3, 12345, 777, 9001, 424242, 31337, 5, 99];

describe('door mats on the land (DOORS D5)', () => {
  it('the mine mat lies at the mine door, turned out through its face, on the hut floor', () => {
    for (const seed of SEEDS) {
      const p = shaftPlan(gridOf(newRealm(seed)));
      const [mine] = shaftMats(p);
      const f = FACES[p.mineFace];
      // The doorway line: the door cell's middle, half a cell out through the face.
      const ex = p.mineDoor.x + 0.5 + f.dx * 0.5;
      const ez = p.mineDoor.z + 0.5 + f.dz * 0.5;
      expect(Math.hypot(mine!.x - ex, mine!.z - ez)).toBeLessThan(0.6);
      expect(mine!.yaw).toBeCloseTo(f.yaw, 6);
      expect(mine!.ground).toBeGreaterThanOrEqual(p.baseY);
    }
  });

  it('the rune ring stands outside the hut in front of the crypt door', () => {
    for (const seed of SEEDS) {
      const p = shaftPlan(gridOf(newRealm(seed)));
      const m = ringMiddle(p);
      const f = FACES[p.cryptFace];
      const out = (m.x - (p.cryptDoor.x + 0.5)) * f.dx + (m.z - (p.cryptDoor.z + 0.5)) * f.dz;
      expect(out).toBeGreaterThan(0.9);
      expect(out).toBeLessThan(1.6);
      expect(inPlot(p.plot, Math.floor(m.x), Math.floor(m.z))).toBe(false);
      expect(shaftMats(p)[1]!.shape).toBe('ring');
    }
  });

  it('the tavern front mat lies on the doorstep side, outside the tavern plot, pointing away from the front', () => {
    for (const seed of SEEDS) {
      const plan = frontPlan(gridOf(newRealm(seed)));
      const m = frontMat(plan);
      expect(inPlot(plan.plot, Math.floor(m.x), Math.floor(m.z))).toBe(false);
      expect(Math.hypot(m.x - (plan.doorstep.x + 0.5), m.z - (plan.doorstep.z + 0.5))).toBeLessThan(1.2);
      expect(m.yaw).toBeCloseTo(plan.awayYaw, 6);
      expect(m.ground).toBe(plan.baseY);
    }
  });

  it('all land mats are one mesh at their ground height, never a pick target', () => {
    const p = shaftPlan(gridOf(newRealm(1)));
    const mesh = matsMesh(shaftMats(p))!;
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeGreaterThan(p.baseY);
    expect(mesh.raycast.length).toBe(0);
  });
});
