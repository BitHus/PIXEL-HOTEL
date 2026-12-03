import { describe, expect, it } from 'vitest';
import { ambienceGain, bedTargets, BED_LAYERS, BED_SUM_MAX, scaleParts, seamlessNoise, type SoundZone } from './ambienceMix.ts';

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

describe('LW4 rain bed (weather as a modifier on the zone bed)', () => {
  const sum = (t: Record<string, number>): number => Object.values(t).reduce((a, b) => a + b, 0);
  const zones: (SoundZone | null)[] = [null, 'lake', 'coast', 'pine', 'stones', 'mill'];
  it('clear, amount 0 or null changes nothing; indoors ignores weather', () => {
    const base = bedTargets('outdoor', 0, false, 'lake');
    expect(bedTargets('outdoor', 0, false, 'lake', { kind: 'clear', amount: 1 })).toEqual(base);
    expect(bedTargets('outdoor', 0, false, 'lake', { kind: 'rain', amount: 0 })).toEqual(base);
    expect(bedTargets('tavern', 0, false, null, { kind: 'rain', amount: 1 })).toEqual(bedTargets('tavern', 0, false));
  });
  it('rain is louder than drizzle, both grow with amount, drizzle is mostly the high air hiss', () => {
    const at = (kind: 'rain' | 'drizzle', amount: number) => bedTargets('outdoor', 0, false, null, { kind, amount });
    expect(at('rain', 1).air).toBeGreaterThan(at('drizzle', 1).air);
    expect(at('rain', 1).air).toBeGreaterThan(at('rain', 0.5).air);
    expect(at('rain', 0.5).air).toBeGreaterThan(at('rain', 0.2).air);
    const d = at('drizzle', 1);
    const b = bedTargets('outdoor', 0, false);
    expect(d.air - b.air).toBeGreaterThan(d.wind - b.wind);
  });
  it('snow ducks every layer, never adds', () => {
    const base = bedTargets('outdoor', 0, true, 'pine');
    const snow = bedTargets('outdoor', 0, true, 'pine', { kind: 'snow', amount: 1 });
    for (const l of BED_LAYERS) expect(snow[l]).toBeLessThanOrEqual(base[l]);
    expect(snow.wind).toBeCloseTo(base.wind * 0.6, 6);
  });
  it('every zone + weather + night stays quiet (sum under 0.07) and finite', () => {
    for (const z of zones) for (const night of [false, true]) for (const kind of ['rain', 'drizzle', 'snow'] as const) for (const amount of [0.3, 1, 5]) {
      const t = bedTargets('outdoor', 0, night, z, { kind, amount });
      expect(sum(t)).toBeLessThanOrEqual(BED_SUM_MAX + 1e-9);
      for (const l of BED_LAYERS) expect(t[l]).toBeGreaterThanOrEqual(0);
    }
  });
});
