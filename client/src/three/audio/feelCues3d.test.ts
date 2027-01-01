import { describe, expect, it } from 'vitest';
import type { CuePart } from './cues3d.ts';
import { ceremonyTone, drumRoll, fightCue, fightStepPitch, rankBangCue } from './feelCues3d.ts';
import { cueMs } from './voiceLimiter.ts';

const soft = (parts: CuePart[]): void => {
  for (const p of parts) {
    expect(p.g).toBeGreaterThan(0);
    expect(p.g).toBeLessThanOrEqual(0.1);
    expect(Number.isFinite(p.s)).toBe(true);
  }
  expect(cueMs(parts)).toBeLessThan(2000);
};

describe('D18 feel cues', () => {
  it('common blocks get no extra bang; each higher rank has more to it', () => {
    expect(rankBangCue('common')).toEqual([]);
    const n = (['rare', 'ultra_rare', 'legendary'] as const).map((r) => rankBangCue(r).length);
    expect(n[0]!).toBeLessThan(n[1]!);
    expect(n[1]!).toBeLessThan(n[2]!);
    for (const r of ['rare', 'ultra_rare', 'legendary'] as const) soft(rankBangCue(r));
  });
  it('C1 fight 2: four own fight sounds, soft and short, the pitch climbs with the combo step, the finisher is the heaviest', () => {
    for (const k of ['swing', 'hit', 'finisher', 'kill'] as const) for (const s of [1, 2, 3]) soft(fightCue(k, s));
    expect(fightStepPitch(1)).toBe(1);
    expect(fightStepPitch(2)).toBeGreaterThan(fightStepPitch(1));
    expect(fightStepPitch(3)).toBeGreaterThan(fightStepPitch(2));
    expect(fightCue('finisher', 3).length).toBeGreaterThan(fightCue('hit', 1).length);
    expect(new Set((['swing', 'hit', 'finisher', 'kill'] as const).map((k) => JSON.stringify(fightCue(k)))).size).toBe(4);
    for (const k of ['wake', 'clear', 'open', 'block', 'bell', 'burrow', 'toll', 'ring', 'wind'] as const) soft(fightCue(k));
    expect(new Set((['wake', 'clear', 'open', 'kill', 'hit', 'block', 'bell', 'burrow', 'toll', 'ring', 'wind'] as const).map((k) => JSON.stringify(fightCue(k)))).size).toBe(11);
    // 1 JAN: a wind-up climbs (a question), a hit falls (the answer).
    expect(fightCue('wind').every((p) => p.t !== 'tone' || p.f1! > p.f0)).toBe(true);
    // One low strike for the bell keeper's first beat, a higher one for the second.
    const top = (k: 'toll' | 'ring'): number => Math.max(...fightCue(k).flatMap((p) => (p.t === 'tone' ? [p.f0] : [])));
    expect(top('toll')).toBeLessThan(top('ring') / 2);
    expect(fightCue('toll').every((p) => p.t !== 'tone' || !p.delay)).toBe(true);
  });
  it('the ceremony tone and the drum roll are soft and short', () => {
    soft(ceremonyTone());
    soft(drumRoll());
    expect(drumRoll().filter((p) => p.t === 'hiss').length).toBeGreaterThan(6);
  });
});
