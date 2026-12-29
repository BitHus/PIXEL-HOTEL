import { describe, expect, it } from 'vitest';
import { tavernGoalLine, guestLimitLine, levelToast, RAMP_START_TOAST, rankUpText, renownBarLine, renownTitle } from './renownText.ts';

describe('renown texts', () => {
  it('shows actual capacity and announces only the increase, including a multi-level jump', () => {
    // Guest ramp off: the level rule of before.
    expect(guestLimitLine({ guestBase: 2, renown: 0 }, 1, undefined, false, false)).toBe('Guest limit 2 at once. Level 2 adds one.');
    expect(guestLimitLine({ guestBase: 9, renown: 1500 }, 7, undefined, false, false)).toBe('Guest limit 10 at once.');
    expect(levelToast(1, 2, 0, false)).toBe('Level 2! +1 guest');
    expect(levelToast(5, 8, 3, false)).toBe('Level 8! +2 guests, 3 skill points');
    expect(levelToast(7, 8, 1, false)).toBe('Level 8! 1 skill point');
  });

  it('GUEST RAMP: the guest line names the next step, or the seats when they are the limit; level toasts only at 7, 10', () => {
    expect(guestLimitLine({ guestBase: 3, renown: 30 }, 1, 6)).toBe('Guest limit 3 at once. Next: rank Known door or level 7 adds one.');
    expect(guestLimitLine({ guestBase: 3, renown: 150 }, 4, 6)).toBe('Guest limit 4 at once. Next: rank Warm stop or level 7 adds one.');
    expect(guestLimitLine({ guestBase: 4, renown: 1500 }, 7, 6)).toBe('Guest limit 6 at once. Every seat is taken: add a table or stools for more guests.');
    expect(guestLimitLine({ guestBase: 1, renown: 0 }, 1, 6, true)).toBe('Guest limit 1 at once. Serve your first guests and more may sit at once.');
    expect(guestLimitLine({ guestBase: 5, renown: 12000 }, 12, 20)).toBe('Guest limit 10 at once.');
    expect(levelToast(1, 2, 0)).toBe('Level 2!');
    expect(levelToast(3, 4, 1)).toBe('Level 4! 1 skill point');
    expect(levelToast(6, 7, 1)).toBe('Level 7! One more guest at a time, 1 skill point');
    expect(levelToast(6, 10, 0)).toBe('Level 10! 2 more guests at a time');
    expect(RAMP_START_TOAST).toBe('Next goal: two more chairs at your table. See Try next.');
  });

  it('title and bar line', () => {
    expect(renownTitle({ rank: 0, name: 'New tavern' })).toBe('New tavern');
    expect(renownTitle({ rank: 2, name: 'Warm stop' })).toBe('Rank 2: Warm stop');
    expect(renownBarLine({ renown: 1050, next: 1500 })).toBe('1,050 / 1,500 renown');
    expect(renownBarLine({ renown: 12400, next: null })).toBe('12,400 renown: the top rank');
  });
  it('the rank-up toast names the unlock', () => {
    expect(rankUpText(3, 2)).toBe("Renown rank 3: Busy house! Guest limit 6, Gift: Regulars' tally board, Big tray: carry 5."); // D22
    expect(rankUpText(1, 8)).toContain('Commission board');
    expect(rankUpText(99, 8)).toBe('');
  });
});

it('offers a playable goal every 80 renown up to the claw and recognises earlier successes', () => {
  expect(tavernGoalLine(679)).toBeNull();
  expect(tavernGoalLine(680)).toContain('bench');
  expect(tavernGoalLine(760)).toContain('5 times');
  expect(tavernGoalLine(839, 'Rose Pie')).toContain('Rose Pie');
  expect(tavernGoalLine(840)).toContain('curio shelf');
  expect(tavernGoalLine(920)).toContain('note');
  expect(tavernGoalLine(1000)).toContain('15 seconds');
  expect(tavernGoalLine(1079, undefined, true)).toContain('earned');
  expect(tavernGoalLine(1080)).toBeNull();
});
