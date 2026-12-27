import { CATCH_TYPES, CHOP_CUTS, CHOP_SWEEP_MS, chopNeat, chopOffset, CROP_TYPES, isChopped } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { BOARD, BOWL, CHOP_MS, COOK, FOOD, greenAt, hasLook, hop, knifeAt, lift, LINGER_MS, placeOf, SIZE, spotAt, STEP, SWEEP, thick, type Shape } from './chopShot.ts';

const SHAPES: readonly Shape[] = ['root', 'round', 'cap', 'fish'];

describe('the chopping board over the shoulder', () => {
  it('the cleaver hangs in the painted green exactly while the rule says neat', () => {
    for (let n = 0; n < CHOP_CUTS; n++) for (let ms = 0; ms < CHOP_SWEEP_MS * 2; ms += 7) {
      const [a, b] = greenAt(n, 1);
      const at = knifeAt(n, chopOffset(ms));
      expect(at >= a - 1e-9 && at <= b + 1e-9).toBe(chopNeat(ms));
    }
  });
  it('whatever the taps, every cut takes something off and leaves a piece in the hand', () => {
    expect(SWEEP).toBeLessThan(STEP);
    for (let n = 1; n < CHOP_CUTS; n++) expect(knifeAt(n, 1)).toBeLessThan(knifeAt(n - 1, 0));
    expect(knifeAt(CHOP_CUTS - 1, -1)).toBeGreaterThan(0.12);
  });
  it('every vegetable and mushroom has its own look; a fish takes the shape of a fish', () => {
    for (const c of CROP_TYPES) if (isChopped(c.id)) expect(hasLook(c.id), c.id).toBe(true);
    for (const c of CATCH_TYPES) expect(hasLook(c.id)).toBe(false);
  });
  it('it all lies on the board, which stays on the table and clear of the bowl', () => {
    for (const s of SHAPES) {
      expect(placeOf(s, 0)).toBeGreaterThan(BOARD.x - BOARD.w / 2);
      expect(SIZE[s].r).toBeLessThan(BOARD.d / 2);
      for (let u = 0; u <= 1; u += 0.05) expect(thick(s, u)).toBeLessThanOrEqual(SIZE[s].r + 1e-9);
      expect(thick(s, spotAt(CHOP_CUTS - 1))).toBeGreaterThan(0.05);
    }
    expect(BOARD.x + BOARD.w / 2).toBeLessThan(BOWL.x - BOWL.r);
    expect(BOWL.x + BOWL.r).toBeLessThan(1);
    expect(COOK.z).toBeGreaterThan(0.5 + 0.16);
    expect(FOOD.right).toBeLessThan(BOARD.x + BOARD.w / 2);
  });
  it('the cleaver falls at once and is up again before the next sweep; at the end all of it is in the bowl', () => {
    expect([lift(0), lift(CHOP_MS.fall), lift(CHOP_MS.stand - 1), lift(CHOP_MS.up)]).toEqual([1, 0, 0, 1]);
    expect(CHOP_MS.fall).toBeLessThanOrEqual(100);
    expect(hop(0, 0)).toBe(0);
    expect(hop(LINGER_MS, CHOP_CUTS)).toBe(1);
  });
});
