// W6 POND CATCH-RATE GATE: fish per hour from the pond by the tavern stay at or under the lakeside's. When this fails, raise
// REALM_POND_WAIT_MULT (config/realm.ts, PROPOSAL); never loosen the test.
import { describe, expect, it } from 'vitest';
import { REALM_POND_WAIT_MULT } from './config/realm.ts';
import { fishPerHour, meanBiteWaitMs } from './balancePond.ts';
import { newWaterSession } from './realm/pondFish.ts';
import { seededRng } from './rng.ts';

describe('W6 pond catch-rate gate', () => {
  it('the pond never gives more fish per hour than the lakeside (both fishers recast from where they stand: no walks)', () => {
    expect(fishPerHour('pond', 0)).toBeLessThanOrEqual(fishPerHour('lake', 0));
    // Any equal walk keeps the order too.
    for (const walk of [500, 1000, 3000]) expect(fishPerHour('pond', walk)).toBeLessThanOrEqual(fishPerHour('lake', walk));
  });
  it('the multiplier is at least 1 and the mean pond wait is the lake wait times it', () => {
    expect(REALM_POND_WAIT_MULT).toBeGreaterThanOrEqual(1);
    expect(meanBiteWaitMs('pond')).toBeCloseTo(meanBiteWaitMs('lake') * REALM_POND_WAIT_MULT, 6);
  });
  it('the real sessions agree: over 2000 seeded casts the pond waits at least as long in total, catches are the same rolls', () => {
    let lake = 0;
    let pond = 0;
    for (let i = 0; i < 2000; i++) {
      const a = newWaterSession('lake', seededRng(i * 31 + 7));
      const b = newWaterSession('pond', seededRng(i * 31 + 7));
      expect(b.catchId).toBe(a.catchId);
      lake += a.waitMs;
      pond += b.waitMs;
    }
    expect(pond).toBeGreaterThanOrEqual(lake);
    expect(pond / lake).toBeCloseTo(REALM_POND_WAIT_MULT, 2);
  });
});
