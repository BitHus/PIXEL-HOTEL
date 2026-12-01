import { describe, expect, it } from 'vitest';
import { PALETTE } from '@pixel-hotel/shared';
import { bevelEdge } from './bevel.ts';
import { bevelColors } from './blockTextures.ts';

describe('directional block bevel', () => {
  it('top row and left column are light, bottom row and right column dark, the inside plain', () => {
    const S = 32;
    expect(bevelEdge(0, 0, S)).toBe('light');
    expect(bevelEdge(10, 0, S)).toBe('light');
    expect(bevelEdge(0, 10, S)).toBe('light');
    expect(bevelEdge(10, S - 1, S)).toBe('dark');
    expect(bevelEdge(S - 1, 10, S)).toBe('dark');
    expect(bevelEdge(S - 1, S - 1, S)).toBe('dark');
    expect(bevelEdge(S - 1, 0, S)).toBe('dark');
    expect(bevelEdge(0, S - 1, S)).toBe('dark');
    expect(bevelEdge(5, 5, S)).toBeNull();
  });
  it('exactly one texel wide: 4 * 31 edge texels', () => {
    let n = 0;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (bevelEdge(x, y, 32)) n++;
    expect(n).toBe(124);
  });
  it('light is lighter and dark is darker than the face (within a hue-shift dip of 8 luma), for every palette colour', () => {
    const lum = (h: string): number => 0.2126 * parseInt(h.slice(1, 3), 16) + 0.7152 * parseInt(h.slice(3, 5), 16) + 0.0722 * parseInt(h.slice(5, 7), 16);
    for (const c of PALETTE) {
      const b = bevelColors(c);
      expect(lum(b.light)).toBeGreaterThanOrEqual(lum(c) - 8);
      expect(lum(b.dark)).toBeLessThanOrEqual(lum(c) + 8);
    }
  });
});
