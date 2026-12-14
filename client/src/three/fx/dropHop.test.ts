import { describe, expect, it } from 'vitest';
import { HOP_HEIGHT, HOP_S, hopLift } from './gemLook.ts';

describe('the hop before a drop flies to you (JOYS D5)', () => {
  it('goes up and comes down where it lay, quickly', () => {
    expect(hopLift(0)).toBe(0);
    expect(hopLift(0.5)).toBeCloseTo(HOP_HEIGHT);
    expect(hopLift(1)).toBeCloseTo(0);
    expect(hopLift(1.4)).toBeCloseTo(0);
    expect(HOP_S).toBeLessThanOrEqual(0.25);
  });
});
