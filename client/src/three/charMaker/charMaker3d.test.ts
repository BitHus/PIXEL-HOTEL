import { describe, expect, it } from 'vitest';
import { LOOK_COLORS, lookAllowed, START_LOOK, SLOT_FIELD, STARTER_WARDROBE } from '@pixel-hotel/shared';
import { optionsFor, randomLook, TABS, tabsFor, withPiece } from './lookOptions.ts';

describe('3D character maker options', () => {
  it('a new player sees Body, Top, Legs and Shoes (no Hair tab since NO HAIR; no hat or cloak owned)', () => {
    expect(tabsFor([]).map((t) => t.id)).toEqual(['body', 'top', 'bottoms', 'shoes']);
    expect(TABS.some((t) => t.slot === 'hair' || (t.color?.field as string) === 'hair')).toBe(false);
  });

  it('a random look keeps the (undrawn) hair style and colour, so old saves stay as they were', () => {
    const base = { ...START_LOOK, hairStyle: 'mohawk', hair: LOOK_COLORS.hair[2]! };
    const r = randomLook(base, () => 0.5);
    expect(r.hairStyle).toBe('mohawk');
    expect(r.hair).toBe(base.hair);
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
    expect(lookAllowed({ ...START_LOOK, hat: 'straw_hat' }, [...STARTER_WARDROBE, 'straw_hat'])).toBe(true); // EI-R1: the worn top and bottoms need copies too
    const look = withPiece({ ...START_LOOK, hat: 'straw_hat' }, 'hat', '');
    expect(look[SLOT_FIELD.hat]).toBeUndefined();
  });
});
