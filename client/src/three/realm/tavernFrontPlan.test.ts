import { describe, expect, it } from 'vitest';
import { frontDoorColumn, newRealm, protectedPlot, tavernPlot } from '@pixel-hotel/shared';
import { gridOf } from './realmSync.ts';
import { footingHeight, frontPlan, groundY, ROOF_BEHIND_DEPTH, ROOF_FADE_FAR, ROOF_FADE_NEAR, roofOpacity, windowOffsets } from './tavernFrontPlan.ts';
import { PORTAL_USE_R, portalStep } from './realmPortal.ts';
import { REALM_REFUSALS } from './realm3d.ts';

const SEEDS = [1, 2, 3, 12345, 777, 9001, 424242, 31337];

describe('tavern front plan (W2)', () => {
  it('the front stands on the plot, faces the doorstep and the doorstep is outside it', () => {
    for (const seed of SEEDS) {
      const g = gridOf(newRealm(seed));
      const p = frontPlan(g);
      const t = tavernPlot(g);
      expect(p.plot).toEqual(t.tavern);
      expect(protectedPlot(g, p.door.x, p.door.z)).toBe('tavern');
      expect(protectedPlot(g, p.doorstep.x, p.doorstep.z)).toBeNull();
      // The door cell is the footprint's front row, one cell from the doorstep, at the doorstep column.
      expect(p.door.x).toBe(p.doorstep.x);
      expect(Math.abs(p.door.z - p.doorstep.z)).toBe(1);
      // T15D-5: the shared walk wall leaves exactly this door cell open.
      expect(frontDoorColumn(g)).toEqual({ x: p.door.x, z: p.door.z });
      expect(p.side).toBe(p.doorstep.z > p.door.z ? 'south' : 'north');
      expect(p.awayYaw).toBe(p.side === 'south' ? 0 : Math.PI);
      expect(p.doorstep.y).toBe(groundY(g, p.doorstep.x, p.doorstep.z));
      expect(Math.abs(p.doorLocalX)).toBeLessThan(p.plot.w / 2);
    }
  });
  it('a new realm arrives on the doorstep without firing the door; stepping into the door fires it', () => {
    const g = gridOf(newRealm(12345));
    const p = frontPlan(g);
    const feet = { x: p.doorstep.x + 0.5, y: p.doorstep.y, z: p.doorstep.z + 0.5 };
    expect(portalStep(true, feet, p.door).fire).toBe(false);
    const dz = p.side === 'south' ? -0.4 : 0.4;
    expect(portalStep(true, { ...feet, z: feet.z + dz }, p.door).fire).toBe(true);
    expect(Math.hypot(feet.x - (p.door.x + 0.5), feet.z - (p.door.z + 0.5))).toBeGreaterThan(PORTAL_USE_R);
  });
  it('the markers stand on land inside the window, away from the tavern', () => {
    for (const seed of SEEDS) {
      const g = gridOf(newRealm(seed));
      const p = frontPlan(g);
      for (const m of [p.shaft, p.pond]) {
        expect(m.y).toBeGreaterThan(0);
        expect(m.x).toBeGreaterThanOrEqual(g.x0);
        expect(m.z).toBeGreaterThanOrEqual(g.z0);
        expect(protectedPlot(g, m.x, m.z)).not.toBe('tavern');
      }
    }
  });
  it('the footing covers the uneven ground and is never negative', () => {
    expect(footingHeight({ baseY: 10, minY: 7 })).toBe(3);
    expect(footingHeight({ baseY: 10, minY: 12 })).toBe(0);
    for (const seed of SEEDS) {
      const p = frontPlan(gridOf(newRealm(seed)));
      expect(p.minY).toBeLessThanOrEqual(p.maxY);
      expect(footingHeight(p)).toBeGreaterThanOrEqual(0);
    }
  });
  it('windows keep inside the wall and off the door', () => {
    for (const dx of [-3, -1, 0, 1, 3]) {
      for (const x of windowOffsets(9, dx)) {
        expect(Math.abs(x)).toBeLessThanOrEqual(4.5 - 0.9);
        expect(Math.abs(x - dx)).toBeGreaterThan(2);
      }
    }
    expect(windowOffsets(9, 0)).toEqual([-2.6, 2.6]);
  });
  it('the protected refusal has its toast', () => {
    expect(REALM_REFUSALS.protected).toBe('That is your tavern - build around it');
  });
});

describe('roof fade (TESTER 3 DEC #2)', () => {
  it('the roof is gone on the doorstep, back far away, and never grows nearer', () => {
    for (const seed of SEEDS) {
      const p = frontPlan(gridOf(newRealm(seed)));
      expect(roofOpacity(p.plot, { x: p.doorstep.x + 0.5, z: p.doorstep.z + 0.5 })).toBe(0);
      expect(roofOpacity(p.plot, { x: p.plot.x0 + 2, z: p.plot.z0 + 2 })).toBe(0);
      expect(roofOpacity(p.plot, { x: p.plot.x0 - ROOF_FADE_FAR - 1, z: p.plot.z0 })).toBe(1);
      let last = 0;
      for (let d = 0; d <= ROOF_FADE_FAR + 2; d += 0.5) {
        const o = roofOpacity(p.plot, { x: p.plot.x0 - d, z: p.plot.z0 + 1 });
        expect(o).toBeGreaterThanOrEqual(last);
        last = o;
      }
      expect(roofOpacity(p.plot, { x: p.plot.x0 - ROOF_FADE_NEAR, z: p.plot.z0 + 1 })).toBe(0);
    }
  });

  it('the roof is also gone for an avatar on the bank BEHIND the building, and comes back far behind or to the side', () => {
    for (const seed of SEEDS) {
      const p = frontPlan(gridOf(newRealm(seed)));
      const sign = p.side === 'south' ? -1 : 1;
      const backZ = p.side === 'south' ? p.plot.z0 : p.plot.z0 + p.plot.d;
      const cx = p.plot.x0 + p.plot.w / 2;
      // Behind and a bit out: without `side` the old distance rule says closed (1) from 9 cells, with it the roof is gone.
      const feet = { x: cx, z: backZ + sign * 9 };
      expect(roofOpacity(p.plot, feet)).toBeGreaterThan(0.9);
      expect(roofOpacity(p.plot, feet, p.side)).toBe(0);
      // Far behind: back to 1.
      expect(roofOpacity(p.plot, { x: cx, z: backZ + sign * (ROOF_BEHIND_DEPTH + ROOF_FADE_FAR + 1) }, p.side)).toBe(1);
      // In FRONT the new rule changes nothing.
      expect(roofOpacity(p.plot, { x: cx, z: backZ - sign * (p.plot.d + 12) }, p.side)).toBe(1);
    }
  });
});
