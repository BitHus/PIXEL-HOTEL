import { describe, expect, it } from 'vitest';
import type { CuePart } from './cues3d.ts';
import { ceremonyTone, drumRoll, rankBangCue } from './feelCues3d.ts';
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
  it('the ceremony tone and the drum roll are soft and short', () => {
    soft(ceremonyTone());
    soft(drumRoll());
    expect(drumRoll().filter((p) => p.t === 'hiss').length).toBeGreaterThan(6);
  });
});
