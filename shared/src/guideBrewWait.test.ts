import { describe, expect, it } from 'vitest';
import { BREW_WAIT_TARGET, brewClock, brewWaitPoints, guideBrewWait } from './guideBrewWait.ts';
import { GUIDE_V2_NEW, type GuideV2State } from './guideV2.ts';
import { squareGuide } from './squareStart.ts';

const done: GuideV2State = { ...GUIDE_V2_NEW, done: ['brew'] };
describe('I2b BREW WAIT', () => {
  it('formats the clock', () => {
    expect(brewClock(8 * 60_000)).toBe('8:00');
    expect(brewClock(461_100)).toBe('7:42');
    expect(brewClock(-5)).toBe('0:00');
  });
  it('counts down while the brew runs, with no pointer of its own', () => {
    const w = guideBrewWait(done, [{ readyAt: 480_000 }], 18_000);
    expect(w).toMatchObject({ ready: false, clock: '7:42', line: 'Ale brewing: 7:42', target: null });
    expect(brewWaitPoints(w, null)).toBe(false);
  });
  it('is ready at the time and points at the barrel only when no step is doable', () => {
    const w = guideBrewWait(done, [{ readyAt: 100 }, { readyAt: 900 }], 100)!;
    expect(w.ready).toBe(true);
    expect(w.target).toEqual(BREW_WAIT_TARGET);
    expect(brewWaitPoints(w, null)).toBe(true);
    expect(brewWaitPoints(w, 'cook')).toBe(false);
  });
  it('is null without a brew, before the brew step, off, or skipped', () => {
    expect(guideBrewWait(done, [], 0)).toBeNull();
    expect(guideBrewWait(GUIDE_V2_NEW, [{ readyAt: 5 }], 0)).toBeNull();
    expect(guideBrewWait({ ...done, active: false }, [{ readyAt: 5 }], 0)).toBeNull();
    expect(guideBrewWait({ ...GUIDE_V2_NEW, skipped: ['brew'] }, [{ readyAt: 5 }], 0)).toBeNull();
  });
  it('works on the square: the ready barrel points at Worlds and the tavern pin; off the square nothing changes', () => {
    const w = guideBrewWait(done, [{ readyAt: 1 }], 5)!;
    expect(squareGuide({ target: w.target! }, true, false)).toMatchObject({ pin: 'tavern' });
    expect(squareGuide({ target: w.target! }, false, false)).toBeNull();
  });
});
