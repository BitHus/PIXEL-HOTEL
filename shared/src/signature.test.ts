import { describe, expect, it } from 'vitest';
import { SIGNATURE_MIN_SERVED, SIGNATURE_RENOWN } from './config.ts';
import { FOOD_TYPES } from './materials.ts';
import { recordServed } from './seen.ts';
import { bestSellingDish, renameSignature, SIGNATURE_FIRST, SIGNATURE_SECOND, signatureHint, signatureLine, signatureName, signatureNightLine, signatureRenown, signatureView } from './signature.ts';
import type { SeenMap } from './types.ts';

const serve = (seen: SeenMap, item: string, n: number): SeenMap => {
  let s = seen;
  for (let k = 0; k < n; k++) s = recordServed(s, item, k);
  return s;
};
const dishA = FOOD_TYPES[0]!.id;
const dishB = FOOD_TYPES[1]!.id;
const state = (seen: SeenMap, signature?: { item: string; pick: number }) => ({ player: { id: 7, seen }, tavern: signature ? { signature } : {} });

describe('D-TR6 house signature (signature.ts)', () => {
  it('two lists of 24 plain words, no duplicates', () => {
    expect(SIGNATURE_FIRST.length).toBe(24);
    expect(SIGNATURE_SECOND.length).toBe(24);
    expect(new Set(SIGNATURE_FIRST).size).toBe(24);
    expect(new Set(SIGNATURE_SECOND).size).toBe(24);
    for (const w of [...SIGNATURE_FIRST, ...SIGNATURE_SECOND]) expect(w).toMatch(/^[A-Za-z][A-Za-z -]*$/);
  });

  it('no signature until a dish was served SIGNATURE_MIN_SERVED times; drinks never count', () => {
    expect(bestSellingDish(serve({}, dishA, SIGNATURE_MIN_SERVED - 1))).toBeNull();
    expect(bestSellingDish(serve({}, 'root_ale', 50))).toBeNull();
    expect(bestSellingDish(serve({}, dishA, SIGNATURE_MIN_SERVED))).toBe(dishA);
  });

  it('the best seller wins; a tie goes to the lower id', () => {
    const seen = serve(serve({}, dishA, 6), dishB, 9);
    expect(bestSellingDish(seen)).toBe(dishB);
    const tie = serve(serve({}, dishA, 6), dishB, 6);
    expect(bestSellingDish(tie)).toBe(dishA < dishB ? dishA : dishB);
  });

  it('the name is a stable word-list pick; renames walk all 576 pairs', () => {
    expect(signatureName(dishA, 0, 7)).toBe(signatureName(dishA, 0, 7));
    expect(signatureName(dishA, 0, 7)).toMatch(/^The .+ .+$/);
    const names = new Set<string>();
    for (let p = 0; p < 24 * 24; p++) names.add(signatureName(dishA, p, 7));
    expect(names.size).toBe(24 * 24);
  });

  it('view, rename and the name following a new best seller', () => {
    const seen = serve({}, dishA, SIGNATURE_MIN_SERVED);
    const v = signatureView(state(seen))!;
    expect(v.item).toBe(dishA);
    expect(v.served).toBe(SIGNATURE_MIN_SERVED);
    expect(v.renown).toBe(SIGNATURE_RENOWN);
    const r = renameSignature(state(seen))!;
    expect(r.tavern.signature).toEqual({ item: dishA, pick: 1 });
    expect(signatureView(r)!.name).toBe(signatureName(dishA, 1, 7));
    expect(renameSignature(state({}))).toBeNull();
    // Another dish overtakes: its own name at step 0 (A's step does not carry over).
    const over = serve(seen, dishB, SIGNATURE_MIN_SERVED + 3);
    expect(signatureView(state(over, { item: dishA, pick: 4 }))!.name).toBe(signatureName(dishB, 0, 7));
  });

  it('renown only for a sale of the signature dish', () => {
    const s = state(serve({}, dishA, SIGNATURE_MIN_SERVED));
    expect(signatureRenown(s, dishA)).toBe(SIGNATURE_RENOWN);
    expect(signatureRenown(s, dishB)).toBe(0);
    expect(signatureRenown(state({}), dishA)).toBe(0);
  });

  it('texts', () => {
    const v = signatureView(state(serve({}, dishA, SIGNATURE_MIN_SERVED)))!;
    expect(signatureLine(v)).toContain(v.name);
    expect(signatureNightLine(v)).toContain(v.dish);
    expect(signatureHint()).toContain(String(SIGNATURE_MIN_SERVED));
  });
});
