import { describe, expect, it } from 'vitest';
import { guideV2Step } from '@pixel-hotel/shared';
import { FIGHT_STYLES, tensionRise } from '../../../../shared/src/fishFight.ts';
import { FROG_LINE_MAX_WORDS } from '../../../../shared/src/frogStory.ts';
import { reelTurn, STRAIN_ON, strainNow, tensionColor } from './fishTouch3d.ts';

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
  it("'Let go!' comes while the thumb pulls on a straining line, well before it breaks, and goes when the thumb or the fish lets go", () => {
    expect(strainNow(false, STRAIN_ON - 0.01, 0.4, true)).toBe(false);
    expect(strainNow(false, STRAIN_ON, 0.4, true)).toBe(true);
    expect(strainNow(true, 0.8, 0.8, true)).toBe(true); // two pictures of one tick
    expect(strainNow(false, 0.8, 0.9, true)).toBe(false); // it eases by itself
    expect(strainNow(true, 0.8, 0.9, true)).toBe(false);
    expect(strainNow(true, 0.9, 0.8, false)).toBe(false);
    // The hardest pull of a rare fish still leaves a thumb its reaction time.
    for (const style of FIGHT_STYLES) expect((1 - STRAIN_ON) / tensionRise(style, 'rare')).toBeGreaterThan(0.35);
  });
  it('the frog explains it once, short', () => {
    const say = guideV2Step('fishing')?.say ?? '';
    expect(say).toContain('Tap');
    expect(say.split(/\s+/).length).toBeLessThanOrEqual(FROG_LINE_MAX_WORDS);
  });
});
