import { MINE_BLOCKS, PALETTE, PALETTE_NAMES, isPaletteName, type MineBlockId } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { allBlockIds, blockLook } from '../blocks/blockLooks.ts';
import { drawPattern } from '../blocks/blockTextures.ts';
import { mineBlockLook } from '../mine/mineLooks.ts';
import { RAMPS, RAMP_NAMES, darken, fadeSteps, inPalette, lighten, rampHex, rampShade, rampStep, shiftStep } from './ramps.ts';

const DIP = 8;
const lum = (h: string): number => 0.2126 * parseInt(h.slice(1, 3), 16) + 0.7152 * parseInt(h.slice(3, 5), 16) + 0.0722 * parseInt(h.slice(5, 7), 16);

describe('ramps (STYLE-GUIDE-FIVE section 3)', () => {
  it('there are 11 ramps of 3 to 5 palette names, dark to light (hue shift may dip a step by under 8 luma, the top beats the bottom)', () => {
    expect(RAMP_NAMES).toHaveLength(11);
    for (const n of RAMP_NAMES) {
      expect(RAMPS[n].length).toBeGreaterThanOrEqual(3);
      expect(RAMPS[n].length).toBeLessThanOrEqual(5);
      for (const c of RAMPS[n]) expect(isPaletteName(c), `${n} ${c}`).toBe(true);
      const l = rampHex(n).map(lum);
      for (let i = 1; i < l.length; i++) expect(l[i]!, `${n} step ${i}`).toBeGreaterThanOrEqual(l[i - 1]! - DIP);
      expect(l[l.length - 1]!, n).toBeGreaterThan(l[0]!);
    }
  });
  it('rampStep walks the ramp from t 0 to 1', () => {
    expect(rampStep('wood', 0)).toBe(rampHex('wood')[0]);
    expect(rampStep('wood', 1)).toBe(rampHex('wood')[4]);
    expect(rampStep('wood', 2)).toBe(rampHex('wood')[4]);
  });
  it('lighten and darken stay in the palette for every palette colour, and are never off in direction', () => {
    for (const c of PALETTE) {
      for (const s of [1, 2, 3]) {
        expect(inPalette(lighten(c, s))).toBe(true);
        expect(inPalette(darken(c, s))).toBe(true);
        expect(lum(lighten(c, s))).toBeGreaterThanOrEqual(lum(shiftStep(c, 0)) - DIP);
        expect(lum(darken(c, s))).toBeLessThanOrEqual(lum(shiftStep(c, 0)) + DIP);
      }
    }
  });
  it('a ramp colour moves exactly one step; ends clamp', () => {
    expect(lighten('#733e39')).toBe(rampHex('wood')[2]); // walnut -> oak
    expect(darken('#733e39')).toBe(rampHex('wood')[0]); // walnut -> outline
    expect(darken('#181425', 3)).toBe('#181425'); // ink is the bottom
  });
  it('the old free fades map to whole steps', () => {
    expect([fadeSteps(0.05), fadeSteps(0.2), fadeSteps(0.45), fadeSteps(-0.15), fadeSteps(-0.45)]).toEqual([0, 1, 2, -1, -2]);
    for (const c of PALETTE) for (const k of [-0.45, -0.2, 0.1, 0.35]) expect(inPalette(rampShade(c, k))).toBe(true);
  });
});

/** A fake 2D context that records every colour the textures paint with. */
function recorder(): { g: CanvasRenderingContext2D; seen: Set<string> } {
  const seen = new Set<string>();
  const noop = (): void => {};
  const g = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : noop),
    set: (t, k: string, v) => {
      t[k] = v;
      if (k === 'fillStyle' || k === 'strokeStyle') seen.add(String(v).toLowerCase());
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { g, seen };
}

describe('block and mine textures stay inside the palette', () => {
  it('every surface colour of every block and mine look is an Endesga 32 colour', () => {
    const looks = [...allBlockIds().map(blockLook), ...MINE_BLOCKS.map((b) => mineBlockLook(b.id as MineBlockId))];
    expect(looks.length).toBeGreaterThan(20);
    const outside: string[] = [];
    for (const look of looks) {
      for (const top of [true, false]) {
        const { g, seen } = recorder();
        let s = 12345;
        const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
        drawPattern(g, rnd, look, top);
        for (const c of seen) if (!inPalette(c)) outside.push(`${look.key} ${top ? 'top' : 'side'} ${c}`);
      }
    }
    expect(outside).toEqual([]);
    expect(PALETTE_NAMES.length).toBe(32);
  });
});
