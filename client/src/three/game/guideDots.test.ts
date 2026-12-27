import { describe, expect, it } from 'vitest';
import { GUIDE_V2_LEGACY_DONE, GUIDE_V2_NEW, GUIDE_V2_STEPS } from '@pixel-hotel/shared';
import { GO_TAVERN_LINE, GUIDE_DOTS_PER_CHAPTER, guideDots, pillLine } from './guideDots.ts';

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

describe('pillLine (FIRST MINUTES 20 DEC: the folded pill says the card sentence)', () => {
  it('the pill is the card line itself, never a 2-word label', () => {
    for (const s of shown) expect(pillLine(false, s.text)).toBe(s.text);
  });
  it('away from the tavern a tavern step says go back, as a sentence', () => {
    expect(pillLine(true, 'Tap the barrel, then tap the root ale')).toBe(GO_TAVERN_LINE);
    expect(GO_TAVERN_LINE.split(' ').length).toBeGreaterThan(3);
  });
  it('a blank line never leaves an empty pill', () => {
    expect(pillLine(false, '  ')).toBe('Guide');
  });
});
