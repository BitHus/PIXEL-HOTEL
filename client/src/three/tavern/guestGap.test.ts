import { describe, expect, it } from 'vitest';
import { GUEST_BODY_GAP_PX, guestGapOffset } from './guests3d.ts';

describe('RUN 3D-5 #12: guests are never drawn inside the own avatar', () => {
  it('steps a standing guest out to the gap, straight away from the avatar', () => {
    const o = guestGapOffset({ x: 105, y: 100 }, { x: 100, y: 100 }, false);
    expect(o.y).toBe(0);
    expect(105 + o.x - 100).toBeCloseTo(GUEST_BODY_GAP_PX);
  });
  it('steps aside sideways when exactly on top of the avatar', () => {
    const o = guestGapOffset({ x: 50, y: 50 }, { x: 50, y: 50 }, false);
    expect(Math.hypot(o.x, o.y)).toBeCloseTo(GUEST_BODY_GAP_PX);
  });
  it('leaves far, seated and avatar-less guests where they are', () => {
    expect(guestGapOffset({ x: 200, y: 100 }, { x: 100, y: 100 }, false)).toEqual({ x: 0, y: 0 });
    expect(guestGapOffset({ x: 101, y: 100 }, { x: 100, y: 100 }, true)).toEqual({ x: 0, y: 0 });
    expect(guestGapOffset({ x: 101, y: 100 }, null, false)).toEqual({ x: 0, y: 0 });
  });
});
