import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FISH_BIG_ESCAPE_T, FISH_REEL_MAX_MS } from './config.ts';
import { getCatchType } from './fish.ts';
import { baitKept, escapeSizeT, escapeText, escapedBig } from './fishEscape.ts';

const carp = getCatchType('lantern_carp');
const lo = carp.minCm!;
const hi = carp.maxCm!;

describe('F-E the one that got away', () => {
  it('explains a timeout, empty progress or a snap in the same order as the final reel tick', () => {
    const last = { catchId: 'lantern_carp', cm: lo, reelMs: FISH_REEL_MAX_MS, fill: 1 };
    expect(escapeText(last, false, false)).toContain('Time ran out');
    const drained = { ...last, fill: 0 };
    expect(escapeText(drained, false, true)).toMatch(/Progress ran out.*bait/);
    expect(escapeText(drained, true, false)).toBe(escapeText({ catchId: last.catchId, cm: lo }, true, false));
  });

  it('the size of an escaped fish is read against its own range; a thing has none', () => {
    expect(escapeSizeT({ catchId: 'lantern_carp', cm: lo })).toBe(0);
    expect(escapeSizeT({ catchId: 'lantern_carp', cm: hi })).toBe(1);
    expect(escapeSizeT({ catchId: 'cork_float', cm: null })).toBeNull();
    expect(escapedBig({ catchId: 'lantern_carp', cm: hi })).toBe(true);
    expect(escapedBig({ catchId: 'lantern_carp', cm: lo })).toBe(false);
  });

  it('the words: a big one says so, a small one gives its size, a thing only that it got away; never a species name', () => {
    expect(escapeText({ catchId: 'lantern_carp', cm: hi }, false, false)).toBe(`It got away: a big one, about ${hi} cm!`);
    expect(escapeText({ catchId: 'lantern_carp', cm: lo }, false, false)).toBe(`It got away (about ${lo} cm)!`);
    expect(escapeText({ catchId: 'cork_float', cm: null }, false, false)).toBe('It got away!');
    fc.assert(
      fc.property(fc.integer({ min: lo, max: hi }), fc.boolean(), fc.boolean(), (cm, snapped, kept) => {
        const text = escapeText({ catchId: 'lantern_carp', cm }, snapped, kept);
        expect(text).not.toContain(carp.name);
        expect(text.includes('a big one')).toBe((cm - lo) / (hi - lo) >= FISH_BIG_ESCAPE_T);
        expect(text.startsWith('Snap!')).toBe(snapped);
        expect(text.includes('bait')).toBe(kept);
      }),
    );
  });

  it('a snap never blames the rod (the rod does not change the tension): a big one gets the let-go-sooner hint', () => {
    const big = escapeText({ catchId: 'lantern_carp', cm: hi }, true, false);
    expect(big).toContain('Big ones pull harder');
    expect(big.toLowerCase()).not.toContain('rod');
    expect(escapeText({ catchId: 'lantern_carp', cm: lo }, true, false)).toContain('Let go when it turns red.');
  });
});

describe('BAIT KEPT', () => {
  it('only a perfect hook that got away keeps the bait; a catch, a miss, a plain hook or no bait keep nothing', () => {
    expect(baitKept({ outcome: 'escaped', perfect: true, bait: 'roasted_turnip' })).toBe('roasted_turnip');
    expect(baitKept({ outcome: 'escaped', perfect: true, bait: 'roasted_turnip' }, false)).toBeNull();
    expect(baitKept({ outcome: 'escaped', bait: 'roasted_turnip' })).toBeNull();
    expect(baitKept({ outcome: 'caught', perfect: true, bait: 'roasted_turnip' })).toBeNull();
    expect(baitKept({ outcome: 'missed', bait: 'roasted_turnip' })).toBeNull();
    expect(baitKept({ outcome: 'early', bait: 'roasted_turnip' })).toBeNull();
    expect(baitKept({ outcome: 'escaped', perfect: true })).toBeNull();
  });
});
