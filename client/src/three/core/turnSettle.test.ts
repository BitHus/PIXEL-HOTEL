// T18-1: after a player turn in a small room the view eases toward the room's middle, the avatar kept near the centre.
import { describe, expect, it } from 'vitest';
import { TURN_SETTLE_SHARE, turnSettleTarget } from './isoCamera.ts';

describe('turnSettleTarget', () => {
  it('pulls toward the room middle but keeps the avatar within the share of the view width', () => {
    const t = turnSettleTarget({ x: 1, z: 10 }, { w: 20, d: 20 }, 9, 20);
    expect(t).not.toBeNull();
    const d = Math.hypot((t?.x ?? 0) - 1, (t?.z ?? 0) - 10);
    expect(d).toBeCloseTo(9 * TURN_SETTLE_SHARE, 5);
    expect(t?.x ?? 0).toBeGreaterThan(1);
  });
  it('centres the room when the avatar is near the middle', () => {
    expect(turnSettleTarget({ x: 10, z: 9.5 }, { w: 20, d: 20 }, 9, 20)).toEqual({ x: 10, z: 10 });
  });
  it('leaves big places alone', () => {
    expect(turnSettleTarget({ x: 1, z: 1 }, { w: 200, d: 200 }, 9, 20)).toBeNull();
  });
});
