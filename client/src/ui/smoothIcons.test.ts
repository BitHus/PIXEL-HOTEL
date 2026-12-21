import { describe, expect, it } from 'vitest';
import { isHiresIcon } from './smoothIcons.ts';

describe('smooth icons', () => {
  it('only baked pictures (64 px and wider) are shown smooth; 32 px pixel icons stay crisp', () => {
    expect(isHiresIcon(32)).toBe(false);
    expect(isHiresIcon(48)).toBe(false);
    expect(isHiresIcon(96)).toBe(true);
  });
});
