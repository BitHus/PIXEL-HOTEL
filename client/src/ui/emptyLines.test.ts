// EUI12: each empty line is ONE sentence that says what to do (a colon before the how), short enough for a 360 px phone.
import { describe, expect, it } from 'vitest';
import { EMPTY_LINES } from './emptyLines.ts';

describe('empty list lines (EUI12)', () => {
  it('one sentence, a how after the colon, at most 12 words', () => {
    for (const [k, t] of Object.entries(EMPTY_LINES)) {
      expect(t.split(/[.!?]/).filter((x) => x.trim() !== '').length, k).toBe(1);
      expect(t.includes(': '), k).toBe(true);
      expect(t.split(/\s+/).length, k).toBeLessThanOrEqual(12);
    }
  });
});
