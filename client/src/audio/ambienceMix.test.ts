import { describe, expect, it } from 'vitest';
import { ambienceGain, bedTargets, BED_LAYERS, scaleParts, seamlessNoise } from './ambienceMix.ts';

function lcg(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

describe('ambienceGain', () => {
  it('is 1 at the default, 0 when off, rising and capped', () => {
    expect(ambienceGain(0.6)).toBeCloseTo(1);
    expect(ambienceGain(0)).toBe(0);
    expect(ambienceGain(0.3)).toBeLessThan(ambienceGain(0.6));
    expect(ambienceGain(5)).toBeCloseTo(ambienceGain(1));
    expect(ambienceGain(-1)).toBe(0);
  });
});

describe('bedTargets', () => {
  it('is silent with no scene', () => {
    for (const l of BED_LAYERS) expect(bedTargets(null, 1, false)[l]).toBe(0);
  });
  it('the tavern murmur grows with the crowd and the wind stays out', () => {
    const a = bedTargets('tavern', 0, false);
    const b = bedTargets('tavern', 1, false);
    expect(b.murmur).toBeGreaterThan(a.murmur * 3);
    expect(a.wind).toBe(0);
    expect(a.hearth).toBeGreaterThan(0);
  });
  it('outdoors has wind and no tavern layers; the air hiss is day only', () => {
    const d = bedTargets('outdoor', 1, false);
    const n = bedTargets('outdoor', 1, true);
    expect(d.wind).toBeGreaterThan(0);
    expect(d.murmur + d.rumble + d.hearth).toBe(0);
    expect(d.air).toBeGreaterThan(0);
    expect(n.air).toBe(0);
  });
  it('every layer stays quiet', () => {
    for (const s of ['tavern', 'outdoor'] as const) for (const l of BED_LAYERS) expect(bedTargets(s, 1, true)[l]).toBeLessThan(0.08);
  });
});

describe('scaleParts', () => {
  it('multiplies gains only', () => {
    expect(scaleParts([{ g: 0.1, x: 1 }], 2)).toEqual([{ g: 0.2, x: 1 }]);
  });
});

describe('seamlessNoise', () => {
  const rms = (a: Float32Array, from: number, to: number): number => {
    let s = 0;
    for (let i = from; i < to; i++) s += a[i]! * a[i]!;
    return Math.sqrt(s / (to - from));
  };
  it('has the length, stays in range (equal power peaks at root 2) and is deterministic', () => {
    const a = seamlessNoise(4000, 500, lcg(1));
    const b = seamlessNoise(4000, 500, lcg(1));
    expect(a.length).toBe(4000);
    expect(Array.from(a.slice(0, 50))).toEqual(Array.from(b.slice(0, 50)));
    for (const v of a) expect(Math.abs(v)).toBeLessThanOrEqual(1.4143);
  });
  it('keeps the level through the seam (equal power)', () => {
    const a = seamlessNoise(40000, 8000, lcg(7));
    const body = rms(a, 12000, 40000);
    const seam = rms(a, 0, 8000);
    expect(seam / body).toBeGreaterThan(0.9);
    expect(seam / body).toBeLessThan(1.1);
  });
});
