import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { BASE_CATCH_TYPES, FISH_BAR, FISH_SIZE_POWER } from '@pixel-hotel/shared';
import {
  LET_GO_NOTE, LINE_CALM_AT, LINE_RED_AT, lineMix, lineStrain, pondTally, pondTallyText, rareInWater, redLineNote, reelNote, reelSide, SHADOW_APPROACH_MS, SHADOW_BITE, SHADOW_FAR,
  SHADOW_NEAR, SHADOW_REEL, shadowDistance, shadowLength, shadowOpacity, shadowShimmers, STYLE_NOTE, tugBuzz, tugNow,
} from './fishLook.ts';

describe('FISHING LOOK 10 Dec', () => {
  it('the waiting shadow is far early, closes in before the bite, and sits on the bobber at the bite', () => {
    expect(shadowDistance('wait', SHADOW_APPROACH_MS * 2)).toBeCloseTo(SHADOW_FAR);
    expect(shadowDistance('wait', 0)).toBeCloseTo(SHADOW_NEAR);
    expect(shadowDistance('bite', 500)).toBe(SHADOW_BITE);
    expect(shadowDistance('reel', 0)).toBe(SHADOW_REEL);
    expect(SHADOW_BITE).toBeLessThan(SHADOW_NEAR);
    // A nibble darts it nearer.
    expect(shadowDistance('wait', 1000, 1)).toBeLessThan(shadowDistance('wait', 1000, 0));
  });
  it('the shadow never moves away while the wait runs down (smooth approach)', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 9000 }), fc.integer({ min: 1, max: 500 }), (w, d) => shadowDistance('wait', w - d) <= shadowDistance('wait', w) + 1e-9));
  });
  it('opacity rises as it nears, inside 0.2 .. 0.55', () => {
    expect(shadowOpacity(SHADOW_NEAR)).toBeCloseTo(0.55);
    expect(shadowOpacity(SHADOW_FAR)).toBeCloseTo(0.2);
    expect(shadowOpacity(0)).toBeLessThanOrEqual(0.55);
  });
  it('a bigger fish casts a longer shadow, clamped; a thing a small blob', () => {
    expect(shadowLength(150)).toBeGreaterThan(shadowLength(10));
    expect(shadowLength(400)).toBe(1.6);
    expect(shadowLength(1)).toBe(0.42);
    expect(shadowLength(null)).toBeGreaterThan(0);
  });
  it('only ultra rare and legendary shimmer', () => {
    expect(shadowShimmers('common')).toBe(false);
    expect(shadowShimmers('rare')).toBe(false);
    expect(shadowShimmers('ultra_rare')).toBe(true);
    expect(shadowShimmers('legendary')).toBe(true);
  });
  it('only a rare FISH shows itself in the water: no common, no fished-up thing', () => {
    expect(rareInWater({ rank: 'rare', cm: 40 })).toBe(true);
    expect(rareInWater({ rank: 'legendary', cm: 150 })).toBe(true);
    expect(rareInWater({ rank: 'common', cm: 12 })).toBe(false);
    expect(rareInWater({ rank: 'ultra_rare', cm: null })).toBe(false);
  });
  it('reel side maps the bar to -1 .. 1', () => {
    expect(reelSide(0)).toBe(-1);
    expect(reelSide(FISH_BAR)).toBe(1);
    expect(reelSide(FISH_BAR / 2)).toBe(0);
    expect(reelSide(FISH_BAR * 3)).toBe(1);
  });
  it('line strain grows with tension and draining, inside 0 .. 1', () => {
    expect(lineStrain(0, false)).toBe(0);
    expect(lineStrain(1, true)).toBe(1);
    expect(lineStrain(0.5, true)).toBeGreaterThan(lineStrain(0.5, false));
  });
  it('a tug only at the start of a burst', () => {
    expect(tugNow('swim', 'burst')).toBe(true);
    expect(tugNow('burst', 'burst')).toBe(false);
    expect(tugNow(undefined, 'swim')).toBe(false);
  });
  it('the pond tally counts the base table (the lakeside and tavern pond catches)', () => {
    expect(pondTally({})).toEqual({ found: 0, total: BASE_CATCH_TYPES.length });
    const one = BASE_CATCH_TYPES[0]!.id;
    expect(pondTally({ [one]: { count: 2, firstSeenAt: 1 }, dune_goby: { count: 1, firstSeenAt: 1 } }).found).toBe(1); // dune goby: not this pond
    expect(pondTallyText({ found: 3, total: 17 })).toBe('In your Book: 3 of 17 from this pond');
    expect(pondTallyText({ found: 17, total: 17 })).toMatch(/Every catch/);
  });
  it('the reel note names the fight; a small common says nothing', () => {
    expect(reelNote('common', 1)).toBe('');
    expect(reelNote('common', 1 + FISH_SIZE_POWER)).toMatch(/big one/);
    expect(reelNote('rare', 1)).toMatch(/strong/);
    expect(reelNote('legendary', 1)).toMatch(/huge/);
  });
});

describe('D3 FISH FIGHT STYLES (look)', () => {
  it('a tug at the start of every strain move; the buzz grows dash < pull < dive', () => {
    expect(tugNow('swim', 'pull')).toBe(true);
    expect(tugNow('pause', 'dive')).toBe(true);
    expect(tugNow('dive', 'dive')).toBe(false);
    expect(tugBuzz('burst')).toBe('tug');
    expect(tugBuzz('pull')).toBe('bite');
    expect(tugBuzz('dive')).toBe('hurt');
  });
  it('with a style the line colour IS the rule tension; without one the old strain', () => {
    expect(lineMix(0.7, 0.1)).toBe(0.7);
    expect(lineMix(1.4, 0)).toBe(1);
    expect(lineMix(undefined, 0.3)).toBe(0.3);
  });
  it('the red-line note comes on from LINE_RED_AT and goes under LINE_CALM_AT (no flicker), never without a style', () => {
    expect(redLineNote(false, LINE_RED_AT)).toBe(true);
    expect(redLineNote(false, LINE_RED_AT - 0.01)).toBe(false);
    expect(redLineNote(true, LINE_CALM_AT + 0.01)).toBe(true);
    expect(redLineNote(true, LINE_CALM_AT - 0.01)).toBe(false);
    expect(redLineNote(true, undefined)).toBe(false);
    expect(LET_GO_NOTE.length).toBeLessThan(24);
  });
  it('the reel note names the style in a few words (no text walls)', () => {
    expect(reelNote('common', 1, 'heavy')).toBe(''); // F4: read it in the water
    expect(reelNote('rare', 1, 'heavy')).toBe(STYLE_NOTE.heavy);
    expect(reelNote('rare', 1, 'dart')).toBe(STYLE_NOTE.dart);
    expect(reelNote('ultra_rare', 1, 'dive')).toBe('A rare one! A diver.');
    expect(reelNote('legendary', 1, 'dive')).toMatch(/huge/);
    for (const t of Object.values(STYLE_NOTE)) expect(t.length).toBeLessThan(28);
  });
});
