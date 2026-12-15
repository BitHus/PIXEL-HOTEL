import { describe, expect, it } from 'vitest';
import { rankUpText, renownBarLine, renownTitle } from './renownText.ts';

describe('renown texts', () => {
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
