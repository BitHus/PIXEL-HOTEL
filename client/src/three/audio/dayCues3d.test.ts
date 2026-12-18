import { describe, expect, it } from 'vitest';
import { DAY_GAP_MS, dayParts, topMark, weighInMark, type DayCue } from './dayCues3d.ts';
import { cueMs } from './voiceLimiter.ts';

const kinds = Object.keys(DAY_GAP_MS) as DayCue[];

describe('dayCues3d', () => {
  it('every cue is quiet, short and well formed', () => {
    for (const k of kinds) {
      const parts = dayParts(k, () => 0.5, 'gold');
      expect(parts.length).toBeGreaterThan(0);
      for (const p of parts) {
        expect(p.g).toBeGreaterThan(0);
        expect(p.g).toBeLessThanOrEqual(0.07);
        expect(p.s).toBeGreaterThan(0);
        if (p.t === 'tone') expect(p.f0).toBeGreaterThan(0);
      }
      expect(cueMs(parts)).toBeLessThan(1500);
    }
  });
  it('a higher weigh-in mark rings more notes', () => {
    expect(weighInMark('bronze').length).toBe(2);
    expect(weighInMark('silver').length).toBe(3);
    expect(weighInMark('gold').length).toBe(4);
  });
  it('topMark reads the last newly passed mark', () => {
    expect(topMark(undefined)).toBeNull();
    expect(topMark({ marks: [] })).toBeNull();
    expect(topMark({ marks: [{ id: 'bronze' }, { id: 'silver' }] })).toBe('silver');
  });
});
