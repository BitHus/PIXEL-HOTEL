import { describe, expect, it } from 'vitest';
import { lookAllowed, START_LOOK, SLOT_FIELD } from '@pixel-hotel/shared';
import { optionsFor, randomLook, TABS, tabsFor, withPiece } from './lookOptions.ts';

describe('3D character maker options', () => {
  it('a new player sees Body, Hair, Top, Legs and Shoes (no hat or cloak owned)', () => {
    expect(tabsFor([]).map((t) => t.id)).toEqual(['body', 'hair', 'top', 'bottoms', 'shoes']);
  });

  it('every free piece and every colour on offer gives an allowed look', () => {
    for (const t of TABS) {
      if (t.slot && !t.optional) for (const o of optionsFor(t.slot)) expect(lookAllowed(withPiece(START_LOOK, t.slot, o.id))).toBe(true);
      if (t.color) for (const i of t.color.list) expect(lookAllowed({ ...START_LOOK, [t.color.field]: i })).toBe(true);
    }
  });

  it('random looks are always allowed (rng at both ends too)', () => {
    let s = 1;
    const rng = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 200; i++) expect(lookAllowed(randomLook(START_LOOK, rng))).toBe(true);
    expect(lookAllowed(randomLook(START_LOOK, () => 0))).toBe(true);
    expect(lookAllowed(randomLook(START_LOOK, () => 0.999999))).toBe(true);
  });

  it('an owned hat shows the Hat tab; None takes it off', () => {
    expect(tabsFor(['straw_hat']).map((t) => t.id)).toContain('hat');
    expect(lookAllowed({ ...START_LOOK, hat: 'straw_hat' }, ['straw_hat'])).toBe(true);
    const look = withPiece({ ...START_LOOK, hat: 'straw_hat' }, 'hat', '');
    expect(look[SLOT_FIELD.hat]).toBeUndefined();
  });
});
