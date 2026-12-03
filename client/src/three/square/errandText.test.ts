import { describe, expect, it } from 'vitest';
import { errandThanksText } from './errandText.ts';

describe('errandThanksText', () => {
  it('joins the note and the gift', () => {
    expect(errandThanksText(' Thanks. ', 'Cart')).toBe('Thanks. Gift: Cart.');
  });
  it('leaves out an empty gift', () => {
    expect(errandThanksText('Thanks.', '')).toBe('Thanks.');
  });
});
