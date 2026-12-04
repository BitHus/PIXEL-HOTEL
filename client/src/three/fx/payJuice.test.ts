// LF3 PAY JUICE: the tip mark, the "+N" pop and the reused flight pose (moneyChips.ts). The beat numbers are gemBeat.test.ts.
import { describe, expect, it } from 'vitest';
import { chipAt, payPopAt, TIP_MARK_MS, tipActive } from './moneyChips.ts';

describe('LF3 pay juice', () => {
  it('the tip mark counts for TIP_MARK_MS and not before it was made', () => {
    expect(tipActive(null, 1000)).toBe(false);
    expect(tipActive(1000, 1000)).toBe(true);
    expect(tipActive(1000, 1000 + TIP_MARK_MS)).toBe(true);
    expect(tipActive(1000, 1001 + TIP_MARK_MS)).toBe(false);
    expect(tipActive(1000, 999)).toBe(false);
  });

  it('the "+N" pops, rises and fades out by the end', () => {
    expect(payPopAt(0).scale).toBeCloseTo(0.5);
    expect(payPopAt(0.15).scale).toBeCloseTo(1.2);
    expect(payPopAt(0.5).opacity).toBe(1);
    expect(payPopAt(1).opacity).toBe(0);
    expect(payPopAt(1).dy).toBeCloseTo(-26);
  });

  it('chipAt writes into the pose it is given (no new object per frame); a bend moves the middle, not the ends', () => {
    const pose = { x: 0, y: 0, scale: 0, opacity: 0 };
    const r = chipAt({ x: 0, y: 300 }, { x: 300, y: 10 }, 0.5, pose);
    expect(r).toBe(pose);
    const bent = chipAt({ x: 0, y: 300 }, { x: 300, y: 10 }, 0.5, undefined, 0.2);
    expect(bent.x).not.toBeCloseTo(pose.x);
    expect(chipAt({ x: 0, y: 300 }, { x: 300, y: 10 }, 1, undefined, 0.2)).toMatchObject({ x: 300, y: 10 });
  });
});
