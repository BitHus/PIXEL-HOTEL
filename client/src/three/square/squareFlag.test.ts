import { describe, expect, it } from 'vitest';
import { CASTLE_SQUARE_ENABLED, SHOP_PACKS_ONLY } from '@pixel-hotel/shared';
import { packsOnlyOn, squareOn } from './squareFlag.ts';

describe('castle square flag (CS1)', () => {
  it('is OFF by default again (4 Dec night: the new-player guide had no way from the square to the tavern; back on after the guide fix)', () => {
    expect(CASTLE_SQUARE_ENABLED).toBe(false);
    expect(squareOn(CASTLE_SQUARE_ENABLED, null, null)).toBe(false);
    expect(squareOn(false, null, null)).toBe(false);
  });
  it('?square=1 or the Debug row turns it on; ?square=0 turns it off', () => {
    expect(squareOn(false, '1', null)).toBe(true);
    expect(squareOn(false, null, '1')).toBe(true);
    expect(squareOn(true, '0', '1')).toBe(false);
    expect(squareOn(true, null, null)).toBe(true);
  });
});

describe('CS4 packsOnlyOn (shop shrink)', () => {
  it('is off by default (CQ5: only after a tester pass and the owner)', () => {
    expect(SHOP_PACKS_ONLY).toBe(false);
  });
  it('needs the square; the flag or ?packsonly=1 turns it on, =0 off', () => {
    expect(packsOnlyOn(false, true, '1')).toBe(false);
    expect(packsOnlyOn(true, false, null)).toBe(false);
    expect(packsOnlyOn(true, true, null)).toBe(true);
    expect(packsOnlyOn(true, false, '1')).toBe(true);
    expect(packsOnlyOn(true, true, '0')).toBe(false);
  });
});
