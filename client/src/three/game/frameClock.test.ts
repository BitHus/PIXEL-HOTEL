import { describe, expect, it } from 'vitest';
import { FRAME_DT_MAX_S, frameDt } from './frameClock.ts';

describe('frameDt', () => {
  it('follows real time at normal and slow frame rates (walks keep their speed at 6 to 20 fps)', () => {
    expect(frameDt(1016.7, 1000)).toBeCloseTo(0.0167, 4);
    expect(frameDt(1050, 1000)).toBeCloseTo(0.05, 6);
    // About 6 fps (software GL at 1280x800): no longer cut to 0.05 s.
    expect(frameDt(1080, 1000)).toBeCloseTo(0.08, 6);
    expect(frameDt(1100, 1000)).toBeCloseTo(0.1, 6);
  });
  it('caps a long hitch or a hidden tab and never runs backwards', () => {
    expect(frameDt(6000, 1000)).toBe(FRAME_DT_MAX_S);
    expect(frameDt(1000, 1005)).toBe(0);
  });
});
