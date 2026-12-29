import { describe, expect, it } from 'vitest';
import { cravings, CRAVING_TASTE_EVERY } from '@pixel-hotel/shared';
import { boardClosedText, boardDayLine, cardPay, cardState, cardTitle, cravingHow, cravingLine, handInToast, pairingsLine, refusalText, weekLabel, weeklyCravingLine } from './commissionText.ts';

describe('commission board and cravings words', () => {
  it('board lines', () => {
    expect(boardClosedText(1)).toBe('The board opens at renown rank 1 (Known door). Serve guests to earn renown.');
    expect(boardDayLine({ cap: 25, paidToday: 11, handInsLeft: 1 })).toBe('Today: 11 of 25 gems paid, 1 hand-in left.');
    expect(cardTitle({ item: 'root_ale', qty: 2 })).toBe('2 x Root ale');
    expect(cardPay({ gems: 22, renown: 16 })).toBe('Pays 22 gems + 16 renown');
    expect(cardState({ have: 2, qty: 2, filled: false, refusal: null })).toBe('In your bag: 2 of 2. Ready to hand in.');
    expect(cardState({ have: 0, qty: 2, filled: true, refusal: 'filled' })).toBe('Done. A new request comes tomorrow.');
    expect(refusalText('short', 1, 2)).toBe('In your bag: 1 of 2.');
    expect(refusalText('day_cap')).toContain('tomorrow');
    expect(refusalText('day_cap')).not.toContain('reached'); // 17 of 30 paid: a smaller request still fits
    expect(handInToast(22, 16)).toBe('Commission done: +22 gems, +16 renown.');
    expect(handInToast(22, 16, 1)).toBe('Commission done: +22 gems, +16 renown, +1 carnival ticket.');
    expect(handInToast(22, 16, 2)).toBe('Commission done: +22 gems, +16 renown, +2 carnival tickets.');
  });
  it('chalkboard lines', () => {
    const week = cravings(900 * CRAVING_TASTE_EVERY);
    expect(weeklyCravingLine(week, {})).toContain(cravingLine(week) + ' or ');
    expect(weeklyCravingLine({ ...week, drink: 'root_ale', taste: 'sweet' }, {})).toBe('Root ale + something sweet');
    expect([0, 1, 2].map(weekLabel)).toEqual(['This week', 'Next week', 'In 2 weeks']);
    expect(cravingLine({ drink: 'root_ale', dish: 'potato_stew' })).toBe('Root ale + Potato stew');
    expect(cravingHow(false, 2)).toContain('rank 2 (Warm stop)');
    expect(cravingHow(true, 2)).toContain('15% more');
  });
  it('pairings line', () => {
    expect(pairingsLine([], 14)).toBe('Pairings: 14 of 14 to find');
    expect(pairingsLine([{ drink: 'root_ale', dish: 'roasted_turnip' }], 14)).toBe('Pairings found: Root ale + Roasted turnip (13 to find)');
    const all = Array.from({ length: 14 }, () => ({ drink: 'root_ale', dish: 'roasted_turnip' }));
    expect(pairingsLine(all, 14)).not.toContain('to find)');
  });
});
