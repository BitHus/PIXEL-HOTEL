import { describe, expect, it } from 'vitest';
import { newRealm, protectedPlot, tavernPlot } from '@pixel-hotel/shared';
import { gridOf } from './realmSync.ts';
import { gatePlan, groundY } from './gardenGatePlan.ts';
import { PORTAL_USE_R, portalStep } from './realmPortal.ts';
import { PROTECTED_TEXT, REALM_REFUSALS } from './realm3d.ts';

const SEEDS = [1, 2, 3, 12345, 777, 9001, 424242, 31337];

describe('garden gate plan (the way back to the tavern)', () => {
  it('stands on the plot at the doorstep column, faces the doorstep, and the doorstep is outside the plot', () => {
    for (const seed of SEEDS) {
      const g = gridOf(newRealm(seed));
      const p = gatePlan(g)!;
      expect(p.plot).toEqual(tavernPlot(g).tavern);
      expect(protectedPlot(g, p.door.x, p.door.z)).toBe('tavern');
      expect(protectedPlot(g, p.doorstep.x, p.doorstep.z)).toBeNull();
      expect(p.door.x).toBe(p.doorstep.x);
      expect(Math.abs(p.door.z - p.doorstep.z)).toBe(1);
      expect(p.side).toBe(p.doorstep.z > p.door.z ? 'south' : 'north');
      expect(p.awayYaw).toBe(p.side === 'south' ? 0 : Math.PI);
      expect(p.doorstep.y).toBe(groundY(g, p.doorstep.x, p.doorstep.z));
      expect(p.fence.every((c) => c.z === p.door.z && c.x !== p.door.x)).toBe(true);
    }
    expect(gatePlan(gridOf(newRealm(5, undefined, 2)))).toBeNull();
  });
  it('a new realm arrives on the doorstep without firing the gate; stepping into it fires it', () => {
    const p = gatePlan(gridOf(newRealm(12345)))!;
    const feet = { x: p.doorstep.x + 0.5, y: p.doorstep.y, z: p.doorstep.z + 0.5 };
    expect(portalStep(true, feet, p.door).fire).toBe(false);
    const dz = p.side === 'south' ? -0.4 : 0.4;
    expect(portalStep(true, { ...feet, z: feet.z + dz }, p.door).fire).toBe(true);
    expect(Math.hypot(feet.x - (p.door.x + 0.5), feet.z - (p.door.z + 0.5))).toBeGreaterThan(PORTAL_USE_R);
  });
  it('the refusal texts name what stands there now, not a house', () => {
    for (const t of [REALM_REFUSALS.protected!, PROTECTED_TEXT.tavern, PROTECTED_TEXT.shaft]) {
      expect(t.length).toBeGreaterThan(0);
      expect(t).not.toMatch(/house|hut|is your tavern/i);
    }
  });
});
