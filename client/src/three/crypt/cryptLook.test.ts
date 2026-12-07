import { DAILY_TWISTS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { CRYPT_DARK_LOOK, CRYPT_LOOK, cryptLook, twistChip } from './cryptLook.ts';

describe('cryptLook', () => {
  it('a random run is drawn as always, with no chip', () => {
    expect(cryptLook({})).toBe(CRYPT_LOOK);
    expect(CRYPT_LOOK.dim.max).toBe(0);
    expect(twistChip({})).toBeNull();
  });

  it('only a dark twist darkens, every twist is named on the chip', () => {
    for (const t of DAILY_TWISTS) {
      const run = { daily: { day: 1, twist: t.id } };
      expect(cryptLook(run)).toBe(t.dark ? CRYPT_DARK_LOOK : CRYPT_LOOK);
      expect(twistChip(run)).toBe(`Today: ${t.name}`);
    }
    expect(cryptLook({ daily: { day: 1, twist: 'dark_floor' } }).dark).toBe(true);
  });

  it('an unknown twist id changes nothing', () => {
    const run = { daily: { day: 1, twist: 'gone' } };
    expect(cryptLook(run)).toBe(CRYPT_LOOK);
    expect(twistChip(run)).toBeNull();
  });
});
