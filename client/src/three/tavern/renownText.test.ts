import { describe, expect, it } from 'vitest';
import { guestLimitLine, levelToast, rankUpText, renownBarLine, renownTitle } from './renownText.ts';

describe('renown texts', () => {
  it('shows actual capacity and announces only the increase, including a multi-level jump', () => {
    expect(guestLimitLine({ guestBase: 2, renown: 0 }, 1)).toBe('Guest limit 2 at once. Level 2 adds one.');
    expect(guestLimitLine({ guestBase: 9, renown: 1500 }, 7)).toBe('Guest limit 10 at once.');
    expect(levelToast(1, 2, 0)).toBe('Level 2! +1 guest');
    expect(levelToast(5, 8, 3)).toBe('Level 8! +2 guests, 3 skill points');
    expect(levelToast(7, 8, 1)).toBe('Level 8! 1 skill point');
  });

  it('title and bar line', () => {
    expect(renownTitle({ rank: 0, name: 'New tavern' })).toBe('New tavern');
    expect(renownTitle({ rank: 2, name: 'Warm stop' })).toBe('Rank 2: Warm stop');
    expect(renownBarLine({ renown: 1050, next: 1500 })).toBe('1,050 / 1,500 renown');
    expect(renownBarLine({ renown: 12400, next: null })).toBe('12,400 renown: the top rank');
  });
  it('the rank-up toast names the unlock', () => {
    expect(rankUpText(3, 8)).toBe("Renown rank 3: Busy house! Guest limit 9, Gift: Regulars' tally board, Big tray: carry 5."); // D22
    expect(rankUpText(1, 8)).toContain('Commission board');
    expect(rankUpText(99, 8)).toBe('');
  });
});
