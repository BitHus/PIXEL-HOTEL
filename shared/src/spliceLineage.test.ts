import { describe, expect, it } from 'vitest';
import { SPLICE_RECIPES, pairKey } from './splice.ts';
import { allRecipes } from './spliceRule.ts';
import { firstFoundText, hasLineage, lineageText, spliceLineage } from './spliceLineage.ts';

const r = SPLICE_RECIPES[0]!;

describe('spliceLineage', () => {
  it('knows the pair(s) behind a result seed', () => {
    const l = spliceLineage(r.result, [], {})!;
    expect(l).not.toBeNull();
    expect(l.lines.some((x) => pairKey(x.a, x.b) === pairKey(r.a, r.b) && x.special)).toBe(true);
    expect(l.firstFoundAt).toBeNull();
    expect(hasLineage(r.result)).toBe(true);
  });
  it('is null for a seed no pair makes', () => {
    const made = new Set(allRecipes().map((x) => x.result));
    expect(spliceLineage('no_such_seed' as never, [], {})).toBeNull();
    expect(made.has('no_such_seed' as never)).toBe(false);
  });
  it('puts found pairs first and reads the date from the Book', () => {
    const rec = allRecipes().find((x) => allRecipes().filter((y) => y.result === x.result).length > 1)!;
    const l0 = spliceLineage(rec.result, [], {})!;
    const last = l0.lines[l0.lines.length - 1]!;
    const l = spliceLineage(rec.result, [pairKey(last.a, last.b)], { [rec.result]: { count: 1, firstSeenAt: Date.UTC(2026, 11, 3) } })!;
    expect(l.lines[0]!.found).toBe(true);
    expect(pairKey(l.lines[0]!.a, l.lines[0]!.b)).toBe(pairKey(last.a, last.b));
    expect(firstFoundText(l)).toBe('First found 3 Dec 2026');
  });
  it('words the line', () => {
    const l = spliceLineage(r.result, [], {})!;
    expect(lineageText(l, (id) => id.toUpperCase())).toMatch(/^Grown from .+ \+ .+/);
  });
});
