import { describe, expect, it } from 'vitest';
import { foldNote, foldOpen, RUN_TOP_HOLD_MS } from './runTopFold3d.ts';

describe('CALM PLACES 20 DEC run top fold', () => {
  it('opens when the lines change, folds after the hold, stays folded while they say the same', () => {
    let s = { key: '', until: 0 };
    s = foldNote(s, 'veins 0/9|Goal: Leather armor', 1000);
    expect(foldOpen(s, 1000)).toBe(true);
    expect(foldOpen(s, 1000 + RUN_TOP_HOLD_MS - 1)).toBe(true);
    expect(foldOpen(s, 1000 + RUN_TOP_HOLD_MS)).toBe(false);
    const same = foldNote(s, 'veins 0/9|Goal: Leather armor', 20_000);
    expect(same).toBe(s);
    expect(foldOpen(same, 20_000)).toBe(false);
    // A vein mined: open again.
    s = foldNote(s, 'veins 1/9|Goal: Leather armor', 30_000);
    expect(foldOpen(s, 30_500)).toBe(true);
  });

  it('nothing to say never opens', () => {
    const s = foldNote({ key: 'a', until: 5000 }, '', 1000);
    expect(foldOpen(s, 1000)).toBe(false);
  });
});
