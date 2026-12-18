import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CLOTHING, STARTER_WARDROBE, UNDERCLOTHES } from '../clothing.ts';
import type { AvatarLook } from '../avatar.ts';
import { START_LOOK } from '../config.ts';
import { WORN_FIELDS } from '../wardrobe.ts';
import { parseLook } from './live.ts';
import { CHECKED_BOTTOMS, CHECKED_TOP, checkedLook, pieceVouched } from './checkedLook.ts';

const FANCY: AvatarLook = { ...START_LOOK, top: 'ember_robe', bottoms: 'moonweave', hat: 'gold_crown', outer: 'cloak', back: 'short_cape', hand: 'orb_staff' };

describe('AD6 checkedLook', () => {
  it('keeps every piece the wardrobe holds (same object back)', () => {
    const w = { ember_robe: 1, moonweave: 2, gold_crown: 1, cloak: 1, short_cape: 1, orb_staff: 1 };
    expect(checkedLook(FANCY, w)).toBe(FANCY);
  });

  it('takes off a piece without a copy: top / bottoms become the plain start pieces, optional pieces go; the wire still takes it', () => {
    const out = checkedLook(FANCY, { cloak: 1 });
    expect(out.top).toBe(CHECKED_TOP);
    expect(out.bottoms).toBe(CHECKED_BOTTOMS);
    expect(parseLook(out)).toEqual(out);
    expect(out.hat).toBeUndefined();
    expect(out.back).toBeUndefined();
    expect(out.hand).toBeUndefined();
    expect(out.outer).toBe('cloak');
    expect(out.skin).toBe(FANCY.skin);
    expect(out.hairStyle).toBe(FANCY.hairStyle);
    expect(FANCY.hat).toBe('gold_crown'); // the input is not changed
  });

  it('a count of 0 is no copy', () => {
    expect(checkedLook({ ...START_LOOK, hat: 'gold_crown' }, { gold_crown: 0 }).hat).toBeUndefined();
  });

  it('no save (null): only the start set and the underclothes stay', () => {
    const out = checkedLook(FANCY, null);
    expect(out.top).toBe(CHECKED_TOP);
    expect(out.hat).toBeUndefined();
    expect(out.outer).toBeUndefined();
    const plain = { ...START_LOOK, top: STARTER_WARDROBE.find((id) => CLOTHING.find((c) => c.id === id)?.slot === 'top')!, bottoms: 'trousers' };
    expect(checkedLook(plain, null)).toBe(plain);
    expect(checkedLook({ ...START_LOOK, top: UNDERCLOTHES, bottoms: UNDERCLOTHES }, null).top).toBe(UNDERCLOTHES);
  });

  it('start pieces are never stripped, even from a wardrobe that lacks them', () => {
    for (const id of STARTER_WARDROBE) expect(pieceVouched(id, {})).toBe(true);
    expect(STARTER_WARDROBE).toContain(CHECKED_TOP);
    expect(STARTER_WARDROBE).toContain(CHECKED_BOTTOMS);
    expect(pieceVouched(UNDERCLOTHES, null)).toBe(true);
    expect(pieceVouched('gold_crown', {})).toBe(false);
  });

  it('property: every piece left is vouched for, and a vouched piece is never taken off', () => {
    const ids = CLOTHING.map((c) => c.id);
    fc.assert(
      fc.property(fc.dictionary(fc.constantFrom(...ids), fc.integer({ min: 0, max: 3 })), fc.boolean(), (w, none) => {
        const wardrobe = none ? null : w;
        const out = checkedLook(FANCY, wardrobe);
        for (const f of WORN_FIELDS) {
          const id = out[f];
          if (id !== undefined) expect(pieceVouched(id, wardrobe)).toBe(true);
          const was = FANCY[f];
          if (was !== undefined && pieceVouched(was, wardrobe)) expect(out[f]).toBe(was);
        }
      }),
    );
  });
});
