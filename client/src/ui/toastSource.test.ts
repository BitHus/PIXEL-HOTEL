import { describe, expect, it } from 'vitest';
import { toastDropped, type ToastScene } from './toastSource.ts';

const calm: ToastScene = { guideShows: false, orderCard: false, pourMeter: false, teaching: false };

describe('toastDropped (FIRST MINUTES 20 DEC: tag by source)', () => {
  it('an untagged toast (error, reward, answer to a press) always shows', () => {
    for (const s of [calm, { guideShows: true, orderCard: true, pourMeter: true, teaching: true }]) expect(toastDropped(undefined, s)).toBe(false);
  });
  it('an echo is dropped while the guide, an order card or the pour meter says it already', () => {
    expect(toastDropped('echo', calm)).toBe(false);
    expect(toastDropped('echo', { ...calm, guideShows: true })).toBe(true);
    expect(toastDropped('echo', { ...calm, orderCard: true })).toBe(true);
    expect(toastDropped('echo', { ...calm, pourMeter: true })).toBe(true);
  });
  it('chatter waits out a hands-on lesson and the pour, but not a plain guide pill', () => {
    expect(toastDropped('chatter', calm)).toBe(false);
    expect(toastDropped('chatter', { ...calm, guideShows: true })).toBe(false);
    expect(toastDropped('chatter', { ...calm, teaching: true })).toBe(true);
    expect(toastDropped('chatter', { ...calm, pourMeter: true })).toBe(true);
  });
});
