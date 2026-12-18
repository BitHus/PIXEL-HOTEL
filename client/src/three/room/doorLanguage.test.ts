import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CASTLE_ROOM_ID } from '@pixel-hotel/shared';
import { chevronGlow, doorPlace, DOOR_GLOW, frontMatOn, frontPlace, MAT_CHEVRONS, MAT_DIM, MAT_STILL, MAT_WAVE_S } from './doorLanguage.ts';

describe('door language (DOORS D1)', () => {
  it('names the place behind every door', () => {
    expect(doorPlace('front', 'shop')).toBe('square');
    expect(doorPlace('front', 'hotel')).toBe('landing');
    expect(doorPlace('suite_to_tavern', 'hotel')).toBe('tavern');
    expect(doorPlace('garden_to_tavern', 'farm')).toBe('tavern');
    expect(doorPlace('cellar_to_tavern', 'cellar')).toBe('tavern');
    expect(doorPlace('tavern_to_suite', 'shop')).toBe('suite');
    expect(doorPlace('tavern_to_garden', 'shop')).toBe('garden');
    expect(doorPlace('tavern_to_cellar', 'shop')).toBe('cellar');
  });

  it('outdoors glows like the sun, the cellar amber, indoors gold', () => {
    expect(DOOR_GLOW.garden).toBe(DOOR_GLOW.square);
    expect(DOOR_GLOW.cellar).not.toBe(DOOR_GLOW.tavern);
    expect(DOOR_GLOW.suite).toBe(DOOR_GLOW.tavern);
  });

  it('a front mat only where the front door leads somewhere', () => {
    expect(frontMatOn({ id: 2, kind: 'shop' })).toBe(true);
    expect(frontMatOn({ id: 1, kind: 'hotel' })).toBe(true);
    expect(frontMatOn({ id: -3, kind: 'hotel' })).toBe(false);
    expect(frontMatOn({ id: 4, kind: 'farm' })).toBe(false);
    expect(frontMatOn({ id: 5, kind: 'cellar' })).toBe(false);
  });

  it('DOORS D5 / D9: the great hall and the town park lead back to the square; the park only while it is on', () => {
    expect(frontPlace({ id: CASTLE_ROOM_ID, kind: 'hotel' })).toBe('square');
    expect(frontPlace({ id: 6, kind: 'lakeside' }, true)).toBe('square');
    expect(frontPlace({ id: 6, kind: 'lakeside' }, false)).toBeNull();
    expect(frontPlace({ id: 1, kind: 'hotel' })).toBe('landing');
    expect(frontPlace({ id: -3, kind: 'hotel' })).toBeNull();
    expect(DOOR_GLOW.crypt).not.toBe(DOOR_GLOW.mine);
    expect(DOOR_GLOW.hall).toBe(DOOR_GLOW.tavern);
  });

  it('the light runs toward the door: farthest chevron first, the one at the door last', () => {
    const peak = (i: number): number => {
      let best = 0;
      let at = 0;
      for (let k = 0; k < 120; k++) {
        const t = (k / 120) * MAT_WAVE_S;
        const g = chevronGlow(i, t, false);
        if (g > best) [best, at] = [g, t];
      }
      return at;
    };
    expect(peak(MAT_CHEVRONS - 1)).toBeLessThan(peak(1));
    expect(peak(1)).toBeLessThan(peak(0));
  });

  it('stays in range, repeats every wave, and stands still for reduced motion', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: MAT_CHEVRONS - 1 }), fc.double({ min: 0, max: 1000, noNaN: true }), (i, t) => {
        const g = chevronGlow(i, t, false);
        expect(g).toBeGreaterThanOrEqual(MAT_DIM - 1e-9);
        expect(g).toBeLessThanOrEqual(1 + 1e-9);
        expect(chevronGlow(i, t, true)).toBe(MAT_STILL);
      }),
    );
    for (const t of [0.1, 0.5, 0.9]) for (let i = 0; i < MAT_CHEVRONS; i++) expect(chevronGlow(i, t + 3 * MAT_WAVE_S, false)).toBeCloseTo(chevronGlow(i, t, false), 6);
  });
});
