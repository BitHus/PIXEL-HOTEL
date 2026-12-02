import { describe, expect, it } from 'vitest';
import { CASTLE_SQUARE_ENABLED } from '@pixel-hotel/shared';
import { squareOn } from './squareFlag.ts';

describe('castle square flag (CS1)', () => {
  it('is off by default until the owner has seen it', () => {
    expect(CASTLE_SQUARE_ENABLED).toBe(false);
    expect(squareOn(false, null, null)).toBe(false);
  });
  it('?square=1 or the Debug row turns it on; ?square=0 turns it off', () => {
    expect(squareOn(false, '1', null)).toBe(true);
    expect(squareOn(false, null, '1')).toBe(true);
    expect(squareOn(true, '0', '1')).toBe(false);
    expect(squareOn(true, null, null)).toBe(true);
  });
});
