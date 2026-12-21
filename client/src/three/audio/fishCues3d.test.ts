import { describe, expect, it } from 'vitest';
import type { CuePart } from './cues3d.ts';
import { bitePlunge, fishSplash, landedFlourish, lineZing, nibblePlip, rodCreak, strikeZing } from './fishCues3d.ts';

const rng = (seed = 1): (() => number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

const sane = (parts: readonly CuePart[]): void => {
  expect(parts.length).toBeGreaterThan(0);
  for (const p of parts) {
    expect(p.g).toBeGreaterThan(0);
    expect(p.g).toBeLessThanOrEqual(0.12);
    expect(p.s).toBeGreaterThan(0);
    if (p.t === 'tone') expect(p.f0 > 0 && p.f1 > 0).toBe(true);
    else expect(p.freq).toBeGreaterThan(0);
  }
};

describe('fishing cues', () => {
  it('are all soft and playable', () => {
    sane(nibblePlip(rng()));
    sane(bitePlunge());
    sane(strikeZing());
    sane(lineZing(0, rng()));
    sane(lineZing(1, rng()));
    sane(lineZing(9, rng()));
    sane(rodCreak(rng()));
    sane(fishSplash(0, rng()));
    sane(fishSplash(1, rng()));
    for (const r of ['common', 'rare', 'ultra_rare', 'legendary'] as const) sane(landedFlourish(r));
  });
  it('the bite is deeper, longer and louder than a nibble', () => {
    const n = nibblePlip(rng());
    const b = bitePlunge();
    const max = (p: readonly CuePart[], k: 'g' | 's'): number => Math.max(...p.map((x) => x[k]));
    const low = (p: readonly CuePart[]): number => Math.min(...p.map((x) => (x.t === 'tone' ? x.f1 : Infinity)));
    expect(max(b, 'g')).toBeGreaterThan(max(n, 'g') * 3);
    expect(max(b, 's')).toBeGreaterThan(max(n, 's') * 3);
    expect(low(b)).toBeLessThan(low(n) / 3);
  });
  it('the line sings higher under more tension', () => {
    const f = (t: number): number => (lineZing(t, () => 0.5)[0] as { f0: number }).f0;
    expect(f(1)).toBeGreaterThan(f(0));
  });
  it('a rarer catch lands with more notes', () => {
    const tones = (r: 'common' | 'rare' | 'ultra_rare' | 'legendary'): number => landedFlourish(r).filter((p) => p.t === 'tone').length;
    expect(tones('rare')).toBeGreaterThan(tones('common'));
    expect(tones('legendary')).toBeGreaterThan(tones('ultra_rare'));
  });
});
