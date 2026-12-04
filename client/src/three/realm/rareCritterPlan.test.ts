// WA2 the card's device memory, WA3 the rare critter of the weather: the pure client parts.
import { RARE_CRITTER_STAY_MS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { CRITTER_BUDGET, CRITTER_FLEE_R, CRITTER_MIN_R, CRITTER_NEAR_R, CRITTER_TRIS_MAX, type CritterLand, critterPose, crittersOf, newCritter, rareCritterSpot, stepCritter } from './critterPlan.ts';
import { readLastVisit, writeLastVisit } from './landTodayCard3d.ts';

const flat: CritterLand = () => ({ stand: 5, top: 'grass' });
/** Grass with a water column every 6th column on x (x % 6 = 3; the banks x % 6 = 2 and 4 lie on the even scan lattice). */
const banks: CritterLand = (x) => (((x % 6) + 6) % 6 === 3 ? { stand: -1, top: 'water' } : { stand: 5, top: 'grass' });
const mem = (): Pick<Storage, 'getItem' | 'setItem'> => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('WA3 rare critter of the weather', () => {
  it('the critter budget still holds with the one rare critter', () => {
    expect(CRITTER_TRIS_MAX).toBeLessThanOrEqual(CRITTER_BUDGET.tris);
  });
  it('sits on its habitat near the avatar; same input = same spot; none without a rare kind', () => {
    expect(rareCritterSpot(flat, 7, 100, 50, 50, null)).toBeNull();
    const a = rareCritterSpot(flat, 7, 100, 50, 50, 'silver_hare')!;
    expect(a).toEqual(rareCritterSpot(flat, 7, 100, 50, 50, 'silver_hare'));
    const d = Math.hypot(a.x + 0.5 - 50, a.z + 0.5 - 50);
    expect(d).toBeLessThanOrEqual(CRITTER_NEAR_R);
    expect(d).toBeGreaterThanOrEqual(CRITTER_MIN_R);
    // the heron and the glow frog need a bank, the hare dry grass
    expect(rareCritterSpot(flat, 7, 100, 50, 50, 'mist_heron')).toBeNull();
    const h = rareCritterSpot(banks, 7, 100, 50, 50, 'glow_frog')!;
    expect([2, 4]).toContain(((h.x % 6) + 6) % 6);
  });
  it('a rare critter stays RARE_CRITTER_STAY_MS with the avatar near, then leaves; a common one leaves at once', () => {
    const c = newCritter({ id: 'h', kind: 'silver_hare', x: 10, y: 5, z: 10, k: 0.3 });
    const az = 10.5 + CRITTER_FLEE_R - 0.5;
    expect(stepCritter(c, 10.5, az, 0, flat, false)).toBe(false);
    expect(stepCritter(c, 10.5, az, RARE_CRITTER_STAY_MS - 1, flat, false)).toBe(false);
    expect(stepCritter(c, 10.5, az, RARE_CRITTER_STAY_MS, flat, false)).toBe(true);
    expect(critterPose(c, RARE_CRITTER_STAY_MS + 300, false).z).toBeLessThan(10.5);
    // stepping back calms it: the next approach gives the full time again
    const d = newCritter({ id: 'f', kind: 'snow_fox', x: 10, y: 5, z: 10, k: 0.3 });
    stepCritter(d, 10.5, az, 0, flat, false);
    stepCritter(d, 10.5, 30, 1500, flat, false);
    expect(stepCritter(d, 10.5, az, 2000, flat, false)).toBe(false);
    const r = newCritter({ id: 'r', kind: 'rabbit', x: 10, y: 5, z: 10, k: 0.3 });
    expect(stepCritter(r, 10.5, az, 0, flat, false)).toBe(true);
  });
  it('C3: rain sends rabbits and birds in, the night sends the birds to sleep (frogs and crabs stay)', () => {
    const land: CritterLand = (x, z) => (((x + z) % 7 === 0 ? { stand: -1, top: 'water' } : { stand: 5, top: x % 3 === 0 ? 'path' : 'grass' }));
    let wetLeft = 0;
    for (let day = 0; day < 30; day++) {
      const wet = crittersOf(land, 3, day, 40, 40, { wet: true });
      expect(wet.some((c) => c.kind === 'rabbit' || c.kind === 'bird')).toBe(false);
      wetLeft += wet.length;
      expect(crittersOf(land, 3, day, 40, 40, { night: true }).some((c) => c.kind === 'bird')).toBe(false);
    }
    expect(wetLeft).toBeGreaterThan(0);
  });
});

describe('WA2 last visit (device memory)', () => {
  it('per land: another seed or a broken entry = no last visit', () => {
    const s = mem();
    expect(readLastVisit(5, s)).toBeNull();
    writeLastVisit(5, 1234, s);
    expect(readLastVisit(5, s)).toBe(1234);
    expect(readLastVisit(6, s)).toBeNull();
    s.setItem('pb_land_lastvisit', '{broken');
    expect(readLastVisit(5, s)).toBeNull();
    expect(readLastVisit(5, null)).toBeNull();
  });
});
