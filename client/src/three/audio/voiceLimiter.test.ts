import { describe, expect, it } from 'vitest';
import { AMBIENT_RESERVE, cueMs, MAX_VOICES, VoiceLimiter } from './voiceLimiter.ts';

describe('VoiceLimiter', () => {
  it('never lets more than MAX_VOICES ring at once', () => {
    const v = new VoiceLimiter();
    let started = 0;
    for (let i = 0; i < 50; i++) if (v.tryStart(0, 500)) started++;
    expect(started).toBe(MAX_VOICES);
    expect(v.active(0)).toBe(MAX_VOICES);
  });

  it('frees a voice when its cue ends', () => {
    const v = new VoiceLimiter(2, 0);
    expect(v.tryStart(0, 100)).toBe(true);
    expect(v.tryStart(0, 300)).toBe(true);
    expect(v.tryStart(50, 100)).toBe(false);
    expect(v.tryStart(101, 100)).toBe(true);
    expect(v.active(250)).toBe(1);
    expect(v.active(301)).toBe(0);
  });

  it('keeps the reserve free for game events', () => {
    const v = new VoiceLimiter();
    let amb = 0;
    for (let i = 0; i < 50; i++) if (v.tryStart(0, 1000, { priority: 'ambient' })) amb++;
    expect(amb).toBe(MAX_VOICES - AMBIENT_RESERVE);
    for (let i = 0; i < AMBIENT_RESERVE; i++) expect(v.tryStart(0, 1000)).toBe(true);
    expect(v.tryStart(0, 1000)).toBe(false);
  });

  it('throttles a key inside its gap', () => {
    const v = new VoiceLimiter();
    expect(v.tryStart(0, 10, { key: 'tick', gapMs: 40 })).toBe(true);
    expect(v.tryStart(30, 10, { key: 'tick', gapMs: 40 })).toBe(false);
    expect(v.tryStart(30, 10, { key: 'other', gapMs: 40 })).toBe(true);
    expect(v.tryStart(41, 10, { key: 'tick', gapMs: 40 })).toBe(true);
  });

  it('a refused start does not take the key', () => {
    const v = new VoiceLimiter(1, 0);
    v.tryStart(0, 1000);
    expect(v.tryStart(10, 10, { key: 'a', gapMs: 500 })).toBe(false);
    expect(v.tryStart(1001, 10, { key: 'a', gapMs: 500 })).toBe(true);
  });
});

describe('cueMs', () => {
  it('is the latest end of the parts, delays and offsets included', () => {
    expect(
      cueMs([
        { t: 'tone', wave: 'sine', f0: 1, f1: 1, s: 0.1, g: 0.1, delay: 0.2 },
        { t: 'hiss', s: 0.05, g: 0.1, filter: 'lowpass', freq: 100, at: 0.5 },
      ]),
    ).toBe(550);
    expect(cueMs([])).toBe(0);
  });
});
