import { describe, expect, it } from 'vitest';
import { BAG_LIFT_CLEAR_PX, BAG_LIFT_MIN_FEET_PX, bagLiftPx } from './bagLift3d.ts';

describe('bagLiftPx (T15-6)', () => {
  it('lifts low feet above the hotbar (360x780, bag open)', () => {
    expect(bagLiftPx(430, 340)).toBe(430 - (340 - BAG_LIFT_CLEAR_PX));
  });
  it('no lift while the feet are well above the hotbar', () => {
    expect(bagLiftPx(457, 700)).toBe(0);
  });
  it('never lifts the feet into the top band', () => {
    expect(bagLiftPx(390, 100)).toBe(390 - BAG_LIFT_MIN_FEET_PX);
  });
});
