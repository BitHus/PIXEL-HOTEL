import { describe, expect, it } from 'vitest';
import { FRAME_DT_MAX_S, everyMs, frameDt } from './frameClock.ts';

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

describe('everyMs', () => {
  it('is due once per beat and keeps the beat through frame jitter', () => {
    const due = everyMs(250, 1000);
    const hits = [1100, 1249, 1250, 1260, 1499, 1516, 1750, 1760].filter((t) => due(t));
    expect(hits).toEqual([1250, 1516, 1750]);
  });
  it('skips the beats missed in a long hitch (one call, not a burst)', () => {
    const due = everyMs(250, 0);
    expect(due(2000)).toBe(true);
    expect(due(2016)).toBe(false);
    expect(due(2250)).toBe(true);
  });
});
