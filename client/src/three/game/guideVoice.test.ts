import { afterEach, describe, expect, it } from 'vitest';
import { guideSpeaking, guideSpeaksUntil, guideUnfolded, resetGuideVoice } from './guideVoice.ts';

describe('guide voice (Slice A: never two voices at once)', () => {
  afterEach(() => resetGuideVoice());
  it('quiet by default, speaking until the cheer ends, never shortened', () => {
    expect(guideSpeaking(0)).toBe(false);
    guideSpeaksUntil(1000);
    guideSpeaksUntil(500);
    expect(guideSpeaking(999)).toBe(true);
    expect(guideSpeaking(1000)).toBe(false);
  });
  it('an unfolded card speaks until it folds', () => {
    guideUnfolded(true);
    expect(guideSpeaking(5000)).toBe(true);
    guideUnfolded(false);
    expect(guideSpeaking(5000)).toBe(false);
  });
});
