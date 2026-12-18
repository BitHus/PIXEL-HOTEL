import { describe, expect, it } from 'vitest';
import { GUIDE_V2_LEGACY_DONE, GUIDE_V2_NEW, GUIDE_V2_STEPS } from '@pixel-hotel/shared';
import { GUIDE_DOTS_PER_CHAPTER, guideDots, guideShort } from './guideDots.ts';

const shown = GUIDE_V2_STEPS.filter((s) => s.available !== false && s.movedTo === undefined); // the steps the card shows (cut steps moved to New cards)

describe('guideDots (LF6: dots, never a percent)', () => {
  it('a new guide: the first chapter, step 1 is now', () => {
    const d = guideDots(GUIDE_V2_NEW, shown[0]?.id ?? null);
    expect(d.dots.length).toBe(GUIDE_DOTS_PER_CHAPTER);
    expect(d.dots[0]).toBe('now');
    expect(d.dots.slice(1).every((x) => x === 'todo')).toBe(true);
    expect(d.step).toBe(1);
  });
  it('after the first chapter the second chapter shows', () => {
    const done = shown.slice(0, GUIDE_DOTS_PER_CHAPTER + 1).map((s) => s.id);
    const d = guideDots({ ...GUIDE_V2_NEW, done }, null);
    expect(d.dots[0]).toBe('done');
    expect(d.dots[1]).toBe('now');
    expect(d.step).toBe(2);
  });
  it('a finished guide is all done dots', () => {
    const d = guideDots(GUIDE_V2_LEGACY_DONE, null);
    expect(d.dots.every((x) => x === 'done')).toBe(true);
  });
});

describe('guideShort (folded pill)', () => {
  it('every shown step has at most 3 words', () => {
    for (const s of shown) expect(guideShort(s.id, s.text).split(' ').length).toBeLessThanOrEqual(3);
  });
  it('unknown step: first three words', () => {
    expect(guideShort('zzz', 'Stack three red blocks')).toBe('Stack three red');
    expect(guideShort(null, 'Climb up to the roof')).toBe('Climb up');
    expect(guideShort(null, "Walk to your tavern's lit door")).toBe('To the tavern');
    // FIRST HOUR 18 DEC: the land door line never folds to 'Go out' (it read like a pantry door).
    expect(guideShort(null, 'Through the garden door to your land')).toBe('To your land');
  });
});
