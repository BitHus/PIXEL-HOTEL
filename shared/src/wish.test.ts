import { describe, expect, it } from 'vitest';
import { WISH_LINES, wishLine } from './wish.ts';

describe('wishLine', () => {
  it('gives one line a day, the next day another, and wraps round', () => {
    expect(wishLine(20_800)).toBe(wishLine(20_800));
    expect(wishLine(20_801)).not.toBe(wishLine(20_800));
    expect(wishLine(WISH_LINES.length + 3)).toBe(wishLine(3));
    expect(wishLine(-1)).toBe(WISH_LINES.at(-1));
  });

  it('keeps every line short and plain', () => {
    for (const l of WISH_LINES) expect(l.length, l).toBeLessThanOrEqual(60);
    expect(new Set(WISH_LINES).size).toBe(WISH_LINES.length);
  });
});
