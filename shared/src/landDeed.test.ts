import { describe, expect, it } from 'vitest';
import { GUIDE_V2_TEXT_MAX_WORDS, LAND_DEED_KEY, GUIDE_V2_KEY, TEXT_MIN_MS } from './config.ts';
import { GUIDE_V2_STEPS } from './guideV2.ts';
import { LAND_DEED_LINE, LAND_DEED_TITLE, landDeedDue, landDeedMs, onOwnLand } from './landDeed.ts';
import { world2 } from './realm/gen2/world.ts';
import { inWilds } from './realm/plots.ts';
import { readingMs, wordCount } from './text.ts';

describe('FCC2 deed moment', () => {
  it('shows once: only on the own land and only while nothing is stored', () => {
    expect(landDeedDue(null, true)).toBe(true);
    expect(landDeedDue(null, false)).toBe(false);
    expect(landDeedDue('1', true)).toBe(false);
    expect(landDeedDue('', true)).toBe(false); // anything stored = seen
    expect(landDeedDue('1', false)).toBe(false);
  });
  it('says the land is yours, calmly: short title, no reward words, no numbers', () => {
    expect(LAND_DEED_TITLE).toBe('This land is yours');
    expect(wordCount(LAND_DEED_TITLE)).toBeLessThanOrEqual(GUIDE_V2_TEXT_MAX_WORDS);
    for (const text of [LAND_DEED_TITLE, LAND_DEED_LINE]) {
      expect(text).not.toMatch(/gem|coin|gold|reward|gift|free|\d|!/i);
      expect(text).not.toMatch(/\binn\b/i);
    }
  });
  it('stays at reading pace: the title and the line together, never under the minimum', () => {
    expect(landDeedMs()).toBe(readingMs(`${LAND_DEED_TITLE} ${LAND_DEED_LINE}`));
    expect(landDeedMs()).toBeGreaterThan(TEXT_MIN_MS);
    expect(landDeedMs()).toBeGreaterThanOrEqual(readingMs(LAND_DEED_LINE));
  });
  it('has its own device key (not the guide state); the same standing-on-your-land moment is the land_walk step, which pays nothing', () => {
    expect(LAND_DEED_KEY).not.toBe(GUIDE_V2_KEY);
    expect(GUIDE_V2_STEPS.find((s) => s.event === 'land_entered')).toMatchObject({ id: 'land_walk', gift: null });
  });
});

describe('onOwnLand', () => {
  it('a gen 1 land has no wilds: every column is yours', () => {
    const land = { seed: 5, size: 64 };
    for (const [x, z] of [[0, 0], [10.5, 20.9], [63.99, 63.99]] as const) expect(onOwnLand(land, x, z)).toBe(true);
  });
  it('a gen 2 island: the claim is yours, the wilds round it are not (same answer as the dig rule)', () => {
    for (const seed of [1, 77, 4242]) {
      const land = { seed, size: 64, gen: 2 };
      const c = world2(seed).claim;
      expect(onOwnLand(land, c.x0 + 0.5, c.z0 + 0.5)).toBe(true);
      expect(onOwnLand(land, c.x0 + c.w - 0.01, c.z0 + c.d - 0.01)).toBe(true);
      expect(onOwnLand(land, c.x0 + c.w / 2, c.z0 + c.d / 2)).toBe(true);
      expect(onOwnLand(land, c.x0 - 0.01, c.z0 + 1)).toBe(false);
      expect(onOwnLand(land, c.x0 + 1, c.z0 + c.d)).toBe(false);
      for (const [x, z] of [[c.x0 - 3, c.z0 - 3], [c.x0 + 5, c.z0 + 7], [c.x0 + c.w + 2, c.z0 + 2]] as const) expect(onOwnLand(land, x + 0.5, z + 0.5)).toBe(!inWilds(land, x, z));
      // the door (where the player arrives) is on the claim: arriving is standing on your land
      const d = world2(seed).door;
      expect(onOwnLand(land, d.x + 0.5, d.z + 0.5)).toBe(true);
    }
  });
  it('a position that is no number is never your land', () => {
    expect(onOwnLand({ seed: 1, size: 64 }, Number.NaN, 3)).toBe(false);
    expect(onOwnLand({ seed: 1, size: 64, gen: 2 }, 3, Number.POSITIVE_INFINITY)).toBe(false);
  });
});
