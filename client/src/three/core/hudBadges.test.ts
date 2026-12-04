import { describe, expect, it } from 'vitest';
import { badgeCount, pickDots } from './hudBadges.ts';

describe('HI4 badge rule', () => {
  it('counts cap at 9+', () => {
    expect(badgeCount(0)).toBe('');
    expect(badgeCount(-2)).toBe('');
    expect(badgeCount(1)).toBe('1');
    expect(badgeCount(9)).toBe('9');
    expect(badgeCount(10)).toBe('9+');
    expect(badgeCount(250)).toBe('9+');
  });
  it('at most 2 dotted buttons, in priority order', () => {
    expect(pickDots(['letter', 'menu', 'chat'])).toEqual(['letter', 'menu']);
    expect(pickDots(['chat'])).toEqual(['chat']);
    expect(pickDots([])).toEqual([]);
  });
});
