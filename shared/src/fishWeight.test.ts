import { describe, expect, it } from 'vitest';
import { FISH_TYPES, THING_TYPES } from './fish.ts';
import { fishWeightG, formatWeight } from './fishWeight.ts';

describe('fishWeight', () => {
  it('is monotonic in length and sane for every fish', () => {
    for (const f of FISH_TYPES) {
      const lo = fishWeightG(f.id, f.minCm!)!;
      const mid = fishWeightG(f.id, (f.minCm! + f.maxCm!) / 2)!;
      const hi = fishWeightG(f.id, f.maxCm!)!;
      expect(lo).toBeGreaterThanOrEqual(1);
      expect(mid).toBeGreaterThan(lo);
      expect(hi).toBeGreaterThan(mid);
      expect(hi).toBeLessThan(100_000);
    }
  });
  it('is deterministic', () => {
    expect(fishWeightG('lantern_carp', 44)).toBe(fishWeightG('lantern_carp', 44));
  });
  it('returns null for things, unknown ids and missing length', () => {
    for (const t of THING_TYPES) expect(fishWeightG(t.id, 20)).toBeNull();
    expect(fishWeightG('nope', 20)).toBeNull();
    expect(fishWeightG('mudfin', null)).toBeNull();
  });
  it('formats', () => {
    expect(formatWeight(320)).toBe('320 g');
    expect(formatWeight(1400)).toBe('1.4 kg');
    expect(formatWeight(12_340)).toBe('12 kg');
  });
});
