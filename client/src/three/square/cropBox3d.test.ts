import { describe, expect, it } from 'vitest';
import { cropBoxPayText, cropBoxThanksText } from './cropBox3d.ts';

describe('FV13 crop box texts', () => {
  it('names the seeds, the renown and the gift; no gift = no gift words; never coins', () => {
    const r = { seedName: 'Pumpkin seeds', seeds: 3, renown: 24, giftName: 'Bird bath' };
    expect(cropBoxThanksText(r)).toBe('Crop box handed in! 3 x Pumpkin seeds, 24 renown and a Bird bath.');
    expect(cropBoxThanksText({ ...r, giftName: null })).toBe('Crop box handed in! 3 x Pumpkin seeds, 24 renown.');
    expect(cropBoxPayText(r)).toBe('In thanks: 3 x Pumpkin seeds, 24 renown, and a Bird bath.');
    expect(cropBoxPayText({ ...r, giftName: null })).not.toMatch(/coin|gem|gold/i);
  });
});
