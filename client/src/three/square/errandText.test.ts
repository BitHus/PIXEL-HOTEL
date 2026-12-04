import { describe, expect, it } from 'vitest';
import { errandThanksText } from './errandText.ts';

describe('errandThanksText', () => {
  it('joins the note and the gift', () => {
    expect(errandThanksText(' Thanks. ', 'Cart')).toBe('Thanks. Gift: Cart.');
    expect(errandThanksText('Thanks.', 'Cart', 1)).toBe('Thanks. Gift: Cart. +1 carnival ticket.');
    expect(errandThanksText('Thanks.', '', 2)).toBe('Thanks. +2 carnival tickets.');
  });
  it('leaves out an empty gift', () => {
    expect(errandThanksText('Thanks.', '')).toBe('Thanks.');
  });
});
