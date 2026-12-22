import { describe, expect, it } from 'vitest';
import { cellarCardDue } from './layoutOffer3d.ts';

describe('the cellar door card (review 21 Dec)', () => {
  it('waits for the end of the guide or a built cellar', () => {
    expect(cellarCardDue({ guideOn: true, cellarBuilt: false, closed: false })).toBe(false);
    expect(cellarCardDue({ guideOn: false, cellarBuilt: false, closed: false })).toBe(true);
    expect(cellarCardDue({ guideOn: true, cellarBuilt: true, closed: false })).toBe(true);
  });
  it('a close ends it', () => {
    expect(cellarCardDue({ guideOn: false, cellarBuilt: true, closed: true })).toBe(false);
  });
});
