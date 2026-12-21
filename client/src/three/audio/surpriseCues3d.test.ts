import { SURPRISE_TIERS } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { surpriseCue } from './surpriseCues3d.ts';
import { cueMs } from './voiceLimiter.ts';

describe('surprise ladder sounds', () => {
  it('every tier starts with the same wooden tap; bells added per tier: 0, 1, 2, 3 notes', () => {
    const wood = surpriseCue('bronze');
    const notes = SURPRISE_TIERS.map((t) => {
      const c = surpriseCue(t);
      expect(c.slice(0, wood.length)).toEqual(wood);
      return new Set(c.slice(wood.length).map((p) => ('delay' in p ? p.delay : 0))).size;
    });
    expect(notes).toEqual([0, 1, 2, 3]);
  });

  it('gold and diamond go up; all are soft and short', () => {
    for (const t of ['gold', 'diamond'] as const) {
      const f = surpriseCue(t).slice(2).flatMap((p) => (p.t === 'tone' && p.f0 < 2200 && p.g >= 0.03 ? [p.f0] : []));
      expect(f).toEqual([...f].sort((a, b) => a - b));
    }
    for (const t of SURPRISE_TIERS) {
      expect(cueMs(surpriseCue(t))).toBeLessThan(1200);
      for (const p of surpriseCue(t)) expect(p.g).toBeLessThanOrEqual(0.1);
    }
  });
});
