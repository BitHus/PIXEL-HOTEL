import { describe, expect, it } from 'vitest';
import { paletteColor } from '@pixel-hotel/shared';
import { luminance, contrastOver } from '../room/threeValues.ts';
import { guideMark, MARK, markMotion, markSize, markTouchBox, oneMarkPerThing, stationMark } from './worldMarks.ts';
import { WorldMarks3d } from './worldMarks3d.ts';

describe('Station guide', () => {
  it('keeps the existing mark and tap geometry', () => {
    expect(typeof WorldMarks3d).toBe('function');
    const pointer = guideMark(7);
    expect(markSize(pointer)).toEqual({w:20,h:24});
    expect(markTouchBox({x:100,y:100})).toMatchObject({w:44,h:44});
    expect(markMotion(pointer,true)).toBe('none');
    expect(markMotion(pointer,false)).toBe('bob');
    expect(oneMarkPerThing([stationMark(7,'ready',1)!,pointer])).toEqual([pointer]);
  });
  it('separates the cyan arrow from its rim and the gold ready badge', () => {
    const { guide, guideRim, guideShade, guideShine, ready } = MARK.color;
    expect([guide,guideRim,guideShade,guideShine,ready]).toEqual([
      paletteColor('cyan'),paletteColor('night'),paletteColor('navy'),paletteColor('white'),paletteColor('gold')
    ]);
    expect(contrastOver(luminance(guideRim),luminance(guide))).toBeGreaterThan(8);
    expect(contrastOver(luminance(guideRim),luminance(ready))).toBeGreaterThan(6);
  });
});
