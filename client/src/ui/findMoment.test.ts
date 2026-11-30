import { describe, expect, it } from 'vitest';
import { FIND_GAP_MS, FIND_SLOW_FACTOR, findAllowed, isFindRank, slowFactor } from './findMoment.ts';
import { toastPlain } from './toast.ts';

describe('find moment', () => {
  it('common is silent, rare and above play', () => {
    expect(isFindRank('common')).toBe(false);
    expect(isFindRank('rare')).toBe(true);
    expect(isFindRank('legendary')).toBe(true);
  });
  it('slow-down only while it lasts', () => {
    expect(slowFactor(100, 350)).toBe(FIND_SLOW_FACTOR);
    expect(slowFactor(350, 350)).toBe(1);
  });
  it('rate limit: a higher rank always plays, the same rank waits', () => {
    expect(findAllowed(1, 100, 0, 1)).toBe(false);
    expect(findAllowed(1, FIND_GAP_MS, 0, 1)).toBe(true);
    expect(findAllowed(3, 100, 0, 1)).toBe(true);
  });
});

describe('toast parts', () => {
  it('joins parts to plain text', () => {
    expect(toastPlain(['Caught: ', { name: 'Moon Carp', rank: 'legendary' }, ' 40 cm'])).toBe('Caught: Moon Carp 40 cm');
    expect(toastPlain('plain')).toBe('plain');
  });
});
