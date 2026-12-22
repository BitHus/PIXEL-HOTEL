import { describe, expect, it } from 'vitest';
import { reelLines, TEACH_REELS } from './fishBar.ts';

describe('the reel says one short line at a time (F1)', () => {
  it('the first reels start with how to do it, then the fight; later only the fight', () => {
    expect(reelLines('Keep the box on the fish!', 'A darter: quick dashes!', 1)).toEqual(['Keep the box on the fish!', 'A darter: quick dashes!']);
    expect(reelLines('Keep the box on the fish!', 'A darter: quick dashes!', TEACH_REELS + 1)).toEqual(['A darter: quick dashes!']);
    expect(reelLines('Keep the box on the fish!', '', 9)).toEqual(['Keep the box on the fish!']);
  });
});
