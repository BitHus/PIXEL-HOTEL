import { describe, expect, it } from 'vitest';
import { catchMoment, starText } from './fishShowCatch3d.ts';

describe('catchMoment (D14 K5 + K7)', () => {
  it('a new best over an old one = fanfare, no close line', () => {
    const m = catchMoment('mudfin', 'common', 17, 12);
    expect(m.fanfare).toBe(true);
    expect(m.closeLine).toBeNull();
    expect(m.stars).toBe(3);
  });
  it('a first catch = no fanfare (the card already says first catch)', () => {
    expect(catchMoment('mudfin', 'common', 10, 0).fanfare).toBe(false);
  });
  it('just under the best = So close', () => {
    const m = catchMoment('lantern_carp', 'rare', 49, 50);
    expect(m.closeLine).toBe('So close! 1 cm short of your best (50 cm)');
    expect(m.fanfare).toBe(false);
  });
  it('a thing has no stars; an unknown id is safe', () => {
    expect(catchMoment('old_boot', 'common', null, 0).stars).toBe(0);
    expect(catchMoment('nope', 'rare', 10, 0)).toMatchObject({ stars: 0, closeLine: null, fanfare: false });
  });
  it('rarer fish are held up longer', () => {
    expect(catchMoment('old_king_barbel', 'legendary', 150, 0).holdMs).toBeGreaterThan(catchMoment('mudfin', 'common', 10, 0).holdMs);
  });
  it('star text', () => {
    expect(starText(0)).toBe('');
    expect(starText(2)).toBe('★★☆');
    expect(starText(3)).toBe('★★★');
  });
});
