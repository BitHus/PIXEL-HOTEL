import { describe, expect, it } from 'vitest';
import { OFFER_QUIET_MS, OFFER_SHORT_MS, offerForm } from './toolTake3d.ts';

describe('the missing tool hint does not keep coming back', () => {
  it('whole hint first, quiet while it is read, then the short form, whole again much later', () => {
    expect(offerForm(-Infinity, -Infinity, 1000)).toBe('full');
    expect(offerForm(1000, 1000, 1000 + OFFER_QUIET_MS - 1)).toBeNull();
    expect(offerForm(1000, 1000, 1000 + OFFER_QUIET_MS)).toBe('short');
    expect(offerForm(1000, 60_000, 1000 + OFFER_SHORT_MS)).toBe('full');
  });
});
