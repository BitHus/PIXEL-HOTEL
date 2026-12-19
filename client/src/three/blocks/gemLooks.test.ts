import { describe, expect, it } from 'vitest';
import { PALETTE, PALETTE_NAMES, isPaletteName, type PaletteName } from '@pixel-hotel/shared';
import { blockLook, makeLook, type BlockLookEntry } from './blockLooks.ts';
import {
  BAND_FROM, BAND_OFF, BAND_TO, GEM_KINDS, GEM_LOOKS, GEM_RAMPS, PRISM_FACETS, PRISM_FIRE, PRISM_OPAL, bandAt, gemCutColor, gemShimmerOf, gemZone,
  shimmerBand, shimmerColor, shimmerSpec,
} from './gemLooks.ts';

const lum = (n: PaletteName): number => {
  const h = PALETTE[PALETTE_NAMES.indexOf(n)]!;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r! + 0.587 * g! + 0.114 * b!;
};

describe('gem family colours', () => {
  it('uses palette names only', () => {
    for (const k of GEM_KINDS) for (const c of Object.values(GEM_RAMPS[k])) expect(isPaletteName(c)).toBe(true);
    for (const c of [...Object.values(PRISM_FACETS), ...PRISM_FIRE, ...PRISM_OPAL]) expect(isPaletteName(c)).toBe(true);
  });
  it('is lit from the top-left: the top bevel is lighter than the bottom one, the rim the darkest of the cut', () => {
    for (const k of GEM_KINDS) {
      const top = gemCutColor(k, 16, 2)!;
      const bottom = gemCutColor(k, 16, 29)!;
      expect(lum(top), k).toBeGreaterThan(lum(bottom));
      expect(lum(gemCutColor(k, 0, 0)!), k).toBeLessThanOrEqual(lum(bottom));
    }
  });
  it('gives every gem its own table colour (the prism table is the opal bands)', () => {
    const faces = GEM_KINDS.filter((k) => k !== 'prism').map((k) => GEM_RAMPS[k].face);
    expect(new Set(faces).size).toBe(faces.length);
  });
});

describe('the cut', () => {
  it('has a rim on the edges and the chamfer corners, the table in the middle', () => {
    expect(gemZone(0, 16).zone).toBe('rim');
    expect(gemZone(31, 16).zone).toBe('rim');
    expect(gemZone(1, 1).zone).toBe('rim'); // chamfer notch
    expect(gemZone(16, 16).zone).toBe('table');
    expect(gemZone(16, 2)).toEqual({ zone: 'bevel', facet: 'top' });
    expect(gemZone(2, 16)).toEqual({ zone: 'bevel', facet: 'left' });
    expect(gemZone(16, 6)).toEqual({ zone: 'step', facet: 'top' });
  });
  it('is mirror-symmetric in its zones (left/right, top/bottom)', () => {
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        expect(gemZone(x, y).zone).toBe(gemZone(31 - x, y).zone);
        expect(gemZone(x, y).zone).toBe(gemZone(x, 31 - y).zone);
      }
  });
  it('leaves a table of a fair size (readable at phone scale)', () => {
    let n = 0;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (gemZone(x, y).zone === 'table') n++;
    expect(n).toBeGreaterThan(250);
    expect(n).toBeLessThan(450);
  });
});

describe('shimmer', () => {
  it('only rare+ gems and the prism shimmer', () => {
    expect(gemShimmerOf(null, 'legendary')).toBe('none');
    expect(gemShimmerOf('ruby', 'common')).toBe('none');
    expect(gemShimmerOf('ruby', 'rare')).toBe('glint');
    expect(gemShimmerOf('prism', 'common')).toBe('prism');
  });
  it('sweeps in whole texels, rests between sweeps and parks with reduced motion', () => {
    const s = shimmerSpec('sapphire', 'ultra_rare');
    for (let t = 0; t < s.periodS * 2; t += 0.05) {
      const p = shimmerBand(s, t, 0, false);
      if (p === BAND_OFF) continue;
      expect(Number.isInteger(p)).toBe(true);
      expect(p).toBeGreaterThanOrEqual(BAND_FROM);
      expect(p).toBeLessThanOrEqual(BAND_TO);
    }
    expect(shimmerBand(s, s.sweepS + 0.1, 0, false)).toBe(BAND_OFF);
    for (let t = 0; t < 10; t += 0.3) expect(shimmerBand(s, t, 0, true)).toBe(BAND_OFF);
  });
  it('is slower and fainter for rare than for legendary', () => {
    expect(shimmerSpec('ruby', 'rare').periodS).toBeGreaterThan(shimmerSpec('ruby', 'legendary').periodS);
    expect(shimmerSpec('ruby', 'rare').amp).toBeLessThan(shimmerSpec('ruby', 'legendary').amp);
  });
  it('the prism changes colour every sweep', () => {
    const s = shimmerSpec('prism', 'legendary');
    const seen = new Set<string>();
    for (let i = 0; i < s.colors.length; i++) seen.add(shimmerColor(s, i * s.periodS + 0.1, 0));
    expect(seen.size).toBe(s.colors.length);
  });
  it('the band is a 2-texel core with soft edges on the anti-diagonal', () => {
    expect(bandAt(10, 10, 20)).toBe(1);
    expect(bandAt(10, 11, 20)).toBe(1);
    expect(bandAt(9, 10, 20)).toBe(0.4);
    expect(bandAt(0, 0, 20)).toBe(0);
  });
});

describe('looks', () => {
  it('a gem line makes a full gem face with its own key', () => {
    const keys = new Set<string>();
    for (const k of GEM_KINDS) {
      const l = makeLook(`gem_${k}`, k, [], 'rare', GEM_LOOKS[k] as BlockLookEntry);
      expect(l.pattern).toBe('gem');
      expect(l.gem).toBe(k);
      keys.add(l.key);
    }
    expect(keys.size).toBe(GEM_KINDS.length);
    expect(makeLook('gem_crystal', 'crystal', [], 'rare', GEM_LOOKS.crystal as BlockLookEntry).opacity).toBeLessThan(1);
  });
  it('the precious blocks keep their emblem inside the cut', () => {
    expect(blockLook('hearthstar')).toMatchObject({ pattern: 'hearth', gem: 'topaz', shimmer: 'glint' });
    expect(blockLook('moonwell')).toMatchObject({ pattern: 'moon', gem: 'sapphire', shimmer: 'glint' });
    expect(blockLook('stone').gem).toBeNull();
    expect(blockLook('stone').shimmer).toBe('none');
  });
});
