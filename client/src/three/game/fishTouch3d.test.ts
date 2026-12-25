import { describe, expect, it } from 'vitest';
import { guideV2Step } from '@pixel-hotel/shared';
import { FROG_LINE_MAX_WORDS } from '../../../../shared/src/frogStory.ts';
import { reelTurn, tensionColor } from './fishTouch3d.ts';

describe('the reel of the fishing panel', () => {
  it('winds while the thumb holds, slower on a tight line; the fish takes line at the bite and when the thumb lets go', () => {
    expect(reelTurn('reel', true, 0)).toBeGreaterThan(reelTurn('reel', true, 0.9));
    expect(reelTurn('reel', true, 1)).toBeGreaterThan(0);
    expect(reelTurn('reel', false, 0)).toBeLessThan(0);
    expect(reelTurn('bite', false, 0)).toBeLessThan(reelTurn('reel', false, 0));
    expect(reelTurn('wait', false, 0)).toBe(0);
  });
  it('the tension runs from blue over amber to red without a step', () => {
    const rgb = (t: number): number[] => tensionColor(t).match(/\d+/g)!.map(Number);
    expect(rgb(0)).toEqual([79, 164, 214]);
    expect(rgb(1)).toEqual([217, 64, 60]);
    for (let t = 0; t < 1; t += 0.01) rgb(t + 0.01).forEach((x, i) => expect(Math.abs(x - rgb(t)[i]!)).toBeLessThan(8));
  });
  it('the frog explains it once, short', () => {
    const say = guideV2Step('fishing')?.say ?? '';
    expect(say).toContain('Tap');
    expect(say.split(/\s+/).length).toBeLessThanOrEqual(FROG_LINE_MAX_WORDS);
  });
});
