// The trial body E and its wardrobe (29 Dec): it exists beside the live doll, never instead of it, and keeps to its triangle limit.
import { describe, expect, it } from 'vitest';
import { CLOTHING } from '@pixel-hotel/shared';
import { BlockyBuilder } from '../blocky/builder.ts';
import { buildBlocky } from '../blocky/figure.ts';
import { BLOCKY, DOLLS } from '../blocky/proportions.ts';
import { OUTFITS, register } from './wardrobe.ts';

register();
describe('trial doll E', () => {
  it('the live doll stays D, without the detail texture', () => {
    expect(BLOCKY).toBe(DOLLS.D);
    expect(DOLLS.D.detail).toBeFalsy();
  });
  it('no trial piece is in the game data', () => {
    expect(CLOTHING.filter((c) => c.id.startsWith('rug_'))).toEqual([]);
  });
  it.each(Object.keys(OUTFITS))('%s: whole numbers everywhere and at most 9000 triangles', (n) => {
    const f = new BlockyBuilder(DOLLS.E);
    buildBlocky(f, OUTFITS[n as keyof typeof OUTFITS]);
    for (const p of f.pieces) expect([...(p.geo.getAttribute('position').array as Float32Array)].every(Number.isFinite)).toBe(true);
    expect(f.triangles()).toBeGreaterThan(3000);
    expect(f.triangles()).toBeLessThanOrEqual(9000);
  });
});
