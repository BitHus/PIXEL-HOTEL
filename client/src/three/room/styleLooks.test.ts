import { STYLE_TYPES } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { lookFor, lookIds, validLook } from './styleLooks.ts';

describe('3D style looks', () => {
  it('every style in styles.json has an explicit, valid look', () => {
    for (const s of STYLE_TYPES) {
      expect(lookIds(s.kind), `${s.kind} ${s.id}`).toContain(s.id);
      expect(validLook(s.kind, lookFor(s.kind, s.id)), s.id).toBe(true);
    }
  });
  it('an unknown style id gets a keyword look, else the bare look', () => {
    expect(lookFor('floor', 'blue_carpet').pattern).toBe('carpet');
    expect(lookFor('wall', 'mossy_brick').pattern).toBe('brick');
    expect(lookFor('floor', 'zzz')).toEqual(lookFor('floor', 'bare'));
  });
  it('hotel and cellar have their own bare interior', () => {
    expect(lookFor('wall', 'bare', 'cellar').pattern).toBe('fieldstone');
    expect(lookFor('floor', 'bare', 'cellar').pattern).toBe('flagstones');
    expect(lookFor('wall', 'bare', 'hotel')).not.toEqual(lookFor('wall', 'bare', 'shop'));
    for (const k of ['hotel', 'cellar'] as const) for (const kind of ['floor', 'wall'] as const) expect(validLook(kind, lookFor(kind, 'bare', k))).toBe(true);
  });
});
