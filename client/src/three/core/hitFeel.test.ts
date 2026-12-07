import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { type FeelKind, feelOn, HIT_STOP_MS, hitStopS, NUDGE, nextNudge, nudgeLeft, nudgeOffset, shakeAmp } from './hitFeel.ts';

const KINDS = Object.keys(NUDGE) as FeelKind[];

describe('AF10 hit feel', () => {
  it('no camera feel in the tavern, nor anywhere with reduced motion', () => {
    expect(feelOn('tavern', false)).toBe(false);
    expect(feelOn('crypt', false)).toBe(true);
    expect(feelOn('mine', false)).toBe(true);
    expect(feelOn('crypt', true)).toBe(false);
  });

  it('hit-stop stays in the 30-70 ms band and is off with reduced motion', () => {
    for (const k of KINDS) {
      const ms = HIT_STOP_MS[k];
      if (ms > 0) expect(ms >= 30 && ms <= 70).toBe(true);
      expect(hitStopS(k, true)).toBe(0);
    }
    expect(hitStopS('kill', false)).toBeGreaterThan(hitStopS('hit', false));
  });

  it('a nudge goes along the blow, peaks at a quarter, and is gone after its length', () => {
    const n = nextNudge(null, 'hit', 3, 4, 10, false)!;
    expect(n.dx).toBeCloseTo(0.6);
    expect(n.dz).toBeCloseTo(0.8);
    const len = NUDGE.hit.ms / 1000;
    const peak = nudgeOffset(n, 10 + len * 0.25);
    expect(Math.hypot(peak.x, peak.z)).toBeCloseTo(NUDGE.hit.u, 5);
    expect(peak.x).toBeGreaterThan(0);
    expect(nudgeOffset(n, 10 + len)).toEqual({ x: 0, z: 0 });
    expect(nudgeOffset(n, 9.99)).toEqual({ x: 0, z: 0 });
    expect(nudgeOffset(null, 10)).toEqual({ x: 0, z: 0 });
  });

  it('reduced motion or no direction never starts a nudge', () => {
    expect(nextNudge(null, 'hurt', 1, 0, 0, true)).toBeNull();
    expect(nextNudge(null, 'hurt', 0, 0, 0, false)).toBeNull();
  });

  it('a small dig never cuts a big hurt short; a fresh hurt replaces a fading hit', () => {
    const hurt = nextNudge(null, 'hurt', 1, 0, 0, false)!;
    expect(nextNudge(hurt, 'dig', 0, 1, 0.05, false)).toBe(hurt);
    const hit = nextNudge(null, 'hit', 1, 0, 0, false)!;
    const next = nextNudge(hit, 'hurt', 0, 1, 0.1, false)!;
    expect(next.kind).toBe('hurt');
    expect(next.at).toBe(0.1);
  });

  it('property: a nudge never moves the camera more than its size', () => {
    fc.assert(
      fc.property(fc.constantFrom(...KINDS), fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: -5, max: 5, noNaN: true }), fc.double({ min: -1, max: 2, noNaN: true }), (k, dx, dz, t) => {
        const n = nextNudge(null, k, dx, dz, 0, false);
        const o = nudgeOffset(n, t);
        expect(Math.hypot(o.x, o.z)).toBeLessThanOrEqual(NUDGE[k].u + 1e-9);
        expect(nudgeLeft(n, t)).toBeLessThanOrEqual(NUDGE[k].u + 1e-9);
      }),
    );
  });

  it('the big random shake is off with reduced motion', () => {
    expect(shakeAmp(0.3, true)).toBe(0);
    expect(shakeAmp(0.3, false)).toBeCloseTo(0.105);
    expect(shakeAmp(0, false)).toBe(0);
  });
});
