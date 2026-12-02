import { describe, expect, it } from 'vitest';
import { WHOLE_ROUND_RENOWN } from '@pixel-hotel/shared';
import { guessLine, RIDDLE_HOW, riddleChipTitle, riddleQuote, wholeRoundLine } from './riddleText.ts';

describe('riddle words (2.13)', () => {
  it('the sheet, the toasts and the chip title', () => {
    expect(RIDDLE_HOW).toContain('25%');
    expect(riddleQuote('Something warm.')).toBe('"Something warm."');
    expect(guessLine('root_ale', true, 2)).toBe('Right! Root ale it is (+2 tip).');
    expect(guessLine('root_ale', false, 0)).toBe('Not quite, but they will take the root ale.');
    expect(riddleChipTitle('Something cold.')).toBe('A riddle: Something cold. Tap to guess.');
  });

  it('the whole round toast: renown, and a tip only when there is one', () => {
    expect(wholeRoundLine(3, 0)).toBe(`A whole round! The table raises a toast (+${3 * WHOLE_ROUND_RENOWN} renown).`);
    expect(wholeRoundLine(3, 6)).toContain('+6 tip');
  });
});
