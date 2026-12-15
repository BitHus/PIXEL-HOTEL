import { describe, expect, it } from 'vitest';
import { campfireLevel, FIRE_FAR, FIRE_NEAR, FIRE_POP_GAP_MS, popGapMs } from './campfireLoop3d.ts';

describe('D19 campfire loop level', () => {
  const fires = [{ c: 4, r: 4 }, { c: 20, r: 20 }];
  it('full next to a fire, silent far away and with no fires', () => {
    expect(campfireLevel(fires, 4.5, 4.5 + FIRE_NEAR)).toBe(1);
    expect(campfireLevel(fires, 4.5, 4.5 + FIRE_FAR)).toBe(0);
    expect(campfireLevel([], 4, 4)).toBe(0);
  });
  it('falls smoothly with distance and follows the NEAREST fire', () => {
    let last = 2;
    for (let d = 0; d <= FIRE_FAR + 1; d += 0.25) {
      const v = campfireLevel(fires, 4.5 + d, 4.5);
      expect(v).toBeLessThanOrEqual(last);
      last = v;
    }
    expect(campfireLevel(fires, 20.5, 21)).toBe(1);
  });
  it('crackles come less often when farther', () => {
    expect(popGapMs(1, () => 0)).toBe(FIRE_POP_GAP_MS[0]);
    expect(popGapMs(0.2, () => 0)).toBeGreaterThan(popGapMs(1, () => 0));
  });
});
