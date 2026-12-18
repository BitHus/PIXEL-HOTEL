import { describe, expect, it } from 'vitest';
import { GUIDE_FIRST_SEED_PITY_SEED } from './config/guideV2.ts';
import { GUIDE_GRANT_MAX_EACH, GUIDE_GRANT_MAX_GEMS, GUIDE_GRANT_MAX_TOTAL, capGuideGrant, largestGuideGems } from './guideGrantCap.ts';
import { GUIDE_V2_STARTER_SEEDS, GUIDE_V2_STEPS } from './guideV2.ts';

describe('guide grant cap', () => {
  it('the cap is the largest real guide reward: every step gift and bonus fits, alone and per event', () => {
    for (const s of GUIDE_V2_STEPS) {
      expect(s.gift ?? 0).toBeLessThanOrEqual(GUIDE_GRANT_MAX_GEMS);
      expect(s.bonus?.gift ?? 0).toBeLessThanOrEqual(GUIDE_GRANT_MAX_GEMS);
    }
    // Today's data: biggest gift 10 + the traveller bonus 10.
    expect(GUIDE_GRANT_MAX_GEMS).toBe(20);
    expect(largestGuideGems([{ event: 'a', gift: 5 }, { event: 'a', gift: 7 }, { event: 'b', gift: 9, bonus: { gift: 3 } }])).toBe(15);
  });

  it('real rewards pass unchanged', () => {
    expect(capGuideGrant(10, {})).toEqual({ gems: 10, materials: {} });
    expect(capGuideGrant(GUIDE_GRANT_MAX_GEMS, {})).toEqual({ gems: GUIDE_GRANT_MAX_GEMS, materials: {} });
    expect(capGuideGrant(0, { ...GUIDE_V2_STARTER_SEEDS })).toEqual({ gems: 0, materials: { ...GUIDE_V2_STARTER_SEEDS } });
    expect(capGuideGrant(0, { [GUIDE_FIRST_SEED_PITY_SEED]: 1 })).toEqual({ gems: 0, materials: { [GUIDE_FIRST_SEED_PITY_SEED]: 1 } });
  });

  it('bigger requests are clamped; junk is dropped', () => {
    expect(capGuideGrant(300, {}).gems).toBe(GUIDE_GRANT_MAX_GEMS);
    expect(capGuideGrant(-5, {}).gems).toBe(0);
    expect(capGuideGrant(Number.POSITIVE_INFINITY, {}).gems).toBe(0);
    expect(capGuideGrant(Number.NaN, {}).gems).toBe(0);
    const m = capGuideGrant(0, { a: 99, b: 99, c: 99, d: 99, e: -1, f: Number.NaN }).materials;
    for (const n of Object.values(m)) expect(n).toBeLessThanOrEqual(GUIDE_GRANT_MAX_EACH);
    expect(Object.values(m).reduce((a, b) => a + b, 0)).toBe(GUIDE_GRANT_MAX_TOTAL);
    expect(m.e).toBeUndefined();
    expect(m.f).toBeUndefined();
  });
});
