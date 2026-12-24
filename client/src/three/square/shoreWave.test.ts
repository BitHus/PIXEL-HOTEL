import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { findLanding, findPhase, runUp, TOWN_SHORE as S, waterline, waveAt, waveHash, waveSize, wetness } from './shoreWave.ts';
import { beachTideSpots } from '@pixel-hotel/shared';
import { HIGH_SHORE as H } from '../beach/beachLand.ts';

const T0 = 1_797_000_000; // a December 2026 clock in seconds

describe('shore wave height field', () => {
  it('is a pure function of time and x', () => {
    expect(waterline(S, T0 + 3.3, 2)).toBe(waterline(S, T0 + 3.3, 2));
    expect(waveHash(12)).toBe(waveHash(12));
  });

  it('never runs past the biggest wave or below the calm edge', () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 1e6, noNaN: true }), fc.double({ min: -12, max: 12, noNaN: true }), (dt, x) => {
      const line = waterline(S, T0 + dt, x);
      expect(line).toBeLessThanOrEqual(S.rest(x) + 1e-9);
      expect(line).toBeGreaterThanOrEqual(S.rest(x) - S.maxRun - 1e-9);
    }));
  });

  it('rolls up fast and slides back slowly, without a jump between waves', () => {
    expect(runUp(S, 0)).toBe(0);
    expect(runUp(S, S.riseShare)).toBeCloseTo(1);
    expect(runUp(S, 0.999)).toBeLessThan(0.001);
    // Continuous in time: a 1/60 s step never moves the edge more than a few cm.
    let prev = waterline(S, T0, 3);
    for (let i = 1; i < 60 * 30; i++) {
      const line = waterline(S, T0 + i / 60, 3);
      expect(Math.abs(line - prev)).toBeLessThan(0.08);
      prev = line;
    }
  });

  it('has a calm rhythm with some bigger waves', () => {
    const sizes = Array.from({ length: 200 }, (_, k) => waveSize(S, k + 239_000_000, 0));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(S.minShare * 0.92);
    expect(sizes.filter(s => s > 0.85).length).toBeGreaterThan(10);
    expect(waveAt(S, T0, 0).k + 1).toBe(waveAt(S, T0 + S.periodS, 0).k);
  });

  it('wet sand is wet under the water and dries slowly after', () => {
    const x = 1;
    // Find a moment at the peak of a big wave.
    let t = T0;
    while (!(waveAt(S, t, x).p > S.riseShare && waveAt(S, t, x).p < S.riseShare + 0.02 && waveSize(S, waveAt(S, t, x).k, x) > 0.7)) t += 0.05;
    const z = waveAt(S, t, x).peak + 0.05;
    expect(wetness(S, t, x, z)).toBe(1);
    const later = wetness(S, t + S.periodS * 0.8, x, z);
    expect(later).toBeGreaterThan(0.3);
    expect(later).toBeLessThan(1);
    // Never wetter above the highest wave of the last five.
    expect(wetness(S, t, x, S.rest(x) - S.maxRun - 0.1)).toBe(0);
  });
});

describe('finds wash up with a wave', () => {
  it('lands exactly where the water edge reaches the spot, and rests after the backwash', () => {
    const x = 4, z = 4.8;
    const l = findLanding(S, T0, 0, x, z);
    expect(l.rideS).toBeLessThan(l.landS);
    expect(l.landS).toBeLessThan(l.restS);
    expect(waterline(S, l.landS, x)).toBeCloseTo(z, 3);
    expect(waterline(S, l.restS, x)).toBeCloseTo(z, 3);
    expect(waterline(S, (l.landS + l.restS) / 2, x)).toBeLessThan(z);
    expect(findPhase(l, l.rideS - 0.1)).toBe('away');
    expect(findPhase(l, l.rideS + 0.01)).toBe('riding');
    expect(findPhase(l, l.landS + 0.01)).toBe('washed');
    expect(findPhase(l, l.restS + 0.01)).toBe('resting');
  });

  it('every tide spot is reached by a real wave soon (median about 25 s, never past 160 s)', () => {
    for (let id = 1_497_000; id < 1_497_300; id++) {
      const start = (id * 20 * 60_000) / 1000;
      beachTideSpots(id).forEach(([x, z], i) => {
        const l = findLanding(H, start, i, x, z);
        expect(l.rideS).toBeGreaterThanOrEqual(start - 1e-6);
        expect(l.restS - start).toBeLessThan(160);
        expect(H.maxRun * waveSize(H, l.k, x)).toBeGreaterThanOrEqual(H.rest(x) - z - 1e-9);
      });
    }
  });
});
