// R21-GT-3: the words of the one buying card.
import { describe, expect, it } from 'vitest';
import { FURNITURE_TYPES } from '@pixel-hotel/shared';
import { NONE_YET, bondText, haveShort, haveText, kindLine } from './buyFacts.ts';

describe('what you have', () => {
  it('counts the bag and the rooms together and names the placed ones', () => {
    expect(haveText(3, 1)).toBe('You have 4 (1 placed)');
    expect(haveText(3)).toBe('You have 3');
    expect(haveText(0, 2)).toBe('You have 2 (all placed)');
    expect(haveText(0, 0)).toBe(NONE_YET);
  });
  it('is short on a tile and empty at zero', () => {
    expect(haveShort(3, 1)).toBe('Have 4 (1 placed)');
    expect(haveShort(0, 0)).toBe('');
  });
});

describe('the kind line', () => {
  it('says rank, kind and whether it can change hands', () => {
    expect(kindLine('dirt', 'Block')).toMatch(/^Common · Block( · Tradeable)?$/);
    const bound = FURNITURE_TYPES.find((f) => f.noDrop === true)!;
    expect(bondText(bound.id)).toBe('Bound to you');
  });
});
