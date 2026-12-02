import { describe, expect, it } from 'vitest';
import { isPaletteName } from './palette.ts';
import { inSeasonWindow, SEASONS, seasonAt, seasonForceFrom, seasonLookAt } from './seasons.ts';

const day = (y: number, m: number, d: number, h = 0, min = 0): number => Date.UTC(y, m - 1, d, h, min);

describe('ST3-1 seasons', () => {
  it('Midwinter runs 15 Dec 00:00 UTC to 5 Jan 23:59 UTC, both ends inclusive, wrapping the new year', () => {
    expect(seasonAt(day(2026, 12, 14, 23, 59))).toBeNull();
    expect(seasonAt(day(2026, 12, 15, 0, 0))?.id).toBe('midwinter');
    expect(seasonAt(day(2026, 12, 25, 12))?.id).toBe('midwinter');
    expect(seasonAt(day(2027, 1, 1))?.id).toBe('midwinter');
    expect(seasonAt(day(2027, 1, 5, 23, 59))?.id).toBe('midwinter');
    expect(seasonAt(day(2027, 1, 6, 0, 0))).toBeNull();
    expect(seasonAt(day(2026, 12, 2))).toBeNull();
    expect(seasonAt(day(2027, 7, 1))).toBeNull();
  });

  it('a window that does not wrap works too', () => {
    const w = { from: '03-20', to: '04-10' };
    expect(inSeasonWindow(w, day(2027, 3, 19))).toBe(false);
    expect(inSeasonWindow(w, day(2027, 3, 20))).toBe(true);
    expect(inSeasonWindow(w, day(2027, 4, 10, 23))).toBe(true);
    expect(inSeasonWindow(w, day(2027, 4, 11))).toBe(false);
  });

  it('a forced season shows whatever the date; an unknown force shows nothing', () => {
    expect(seasonAt(day(2026, 6, 1), 'midwinter')?.id).toBe('midwinter');
    expect(seasonAt(day(2026, 12, 20), 'nope')).toBeNull();
    expect(seasonLookAt(day(2026, 6, 1))).toBeNull();
    expect(seasonLookAt(day(2026, 6, 1), 'midwinter')?.snow).toBeGreaterThan(0);
  });

  it('reads the override from a page query', () => {
    expect(seasonForceFrom('?season=midwinter')).toBe('midwinter');
    expect(seasonForceFrom('?e2e&season=midwinter&x=1')).toBe('midwinter');
    expect(seasonForceFrom('?season=summer')).toBeNull();
    expect(seasonForceFrom('')).toBeNull();
  });

  it('every look is sane: snow 0..1, palette colours, a tint near 1', () => {
    for (const s of SEASONS) {
      expect(s.look.snow).toBeGreaterThanOrEqual(0);
      expect(s.look.snow).toBeLessThanOrEqual(1);
      for (const c of [s.look.snowColor, s.look.lanternLight, s.look.sky]) expect(isPaletteName(c)).toBe(true);
      expect(s.look.groundTint).toHaveLength(3);
      for (const t of s.look.groundTint) expect(Math.abs(t - 1)).toBeLessThan(0.2);
    }
  });
});
