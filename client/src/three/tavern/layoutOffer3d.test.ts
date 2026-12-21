import { describe, expect, it } from 'vitest';
import { stairsCardDue } from './layoutOffer3d.ts';

describe('the cellar stairs card (review 21 Dec)', () => {
  it('waits for the end of the guide or a built cellar', () => {
    expect(stairsCardDue({ guideOn: true, cellarBuilt: false, closed: false })).toBe(false);
    expect(stairsCardDue({ guideOn: false, cellarBuilt: false, closed: false })).toBe(true);
    expect(stairsCardDue({ guideOn: true, cellarBuilt: true, closed: false })).toBe(true);
  });
  it('a close ends it', () => {
    expect(stairsCardDue({ guideOn: false, cellarBuilt: true, closed: true })).toBe(false);
  });
});
