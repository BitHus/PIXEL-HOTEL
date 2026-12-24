import { describe, expect, it } from 'vitest';
import { HOW_TO_REEL, reelLines, TEACH_REELS, touchWord } from './fishTouch3d.ts';

describe('the one fishing button', () => {
  it('says what to do now', () => {
    expect(touchWord('bite', false)).toBe('Tap!');
    expect(touchWord('reel', false)).toBe('Hold to reel');
    expect(touchWord('reel', true)).toBe('Let go!');
  });
  it('teaches the first reels, then only the kind of fight', () => {
    expect(reelLines('A darter: quick dashes!', 1)).toEqual([HOW_TO_REEL, 'A darter: quick dashes!']);
    expect(reelLines('A darter: quick dashes!', TEACH_REELS + 1)).toEqual(['A darter: quick dashes!']);
    expect(reelLines('', TEACH_REELS + 1)).toEqual([]);
  });
});
