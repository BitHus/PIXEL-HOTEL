import { BOON_IDS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { boonPicture, boonToast, shrineCardKey } from './shrineCards.ts';

describe('D23 shrine cards', () => {
  it('every boon has its own picture and a short toast', () => {
    const pics = BOON_IDS.map(boonPicture);
    expect(new Set(pics).size).toBe(BOON_IDS.length);
    expect(pics).not.toContain('star');
    for (const id of BOON_IDS) expect(boonToast(id).length).toBeLessThan(45);
  });

  it('the card key changes with the floor and the offer', () => {
    const s = { floor: 1, x: 0, y: 0, offer: ['mend', 'long_torch'] as ['mend', 'long_torch'] };
    expect(shrineCardKey(undefined)).toBe('');
    expect(shrineCardKey(s)).not.toBe(shrineCardKey({ ...s, floor: 2 }));
    expect(shrineCardKey(s)).toBe(shrineCardKey({ ...s, taken: 'mend' }));
  });
});
