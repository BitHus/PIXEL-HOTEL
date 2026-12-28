// The trial body E and its wardrobe (29 Dec): it exists beside the live doll, never instead of it, and keeps to its triangle limit.
import { describe, expect, it } from 'vitest';
import { CLOTHING } from '@pixel-hotel/shared';
import { BlockyBuilder } from '../blocky/builder.ts';
import { blockyFigureOf, blockyStandIn, buildBlocky, DETAIL_MAX_TRIS } from '../blocky/figure.ts';
import { BLOCKY, DOLLS } from '../blocky/proportions.ts';
import type { Look } from '../look3d.ts';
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
  it.each(Object.keys(OUTFITS))('%s: whole numbers everywhere and within the triangle limit', (n) => {
    const f = new BlockyBuilder(DOLLS.E);
    buildBlocky(f, OUTFITS[n]!);
    for (const p of f.pieces) expect([...(p.geo.getAttribute('position').array as Float32Array)].every(Number.isFinite)).toBe(true);
    expect(f.triangles()).toBeGreaterThan(2500);
    expect(f.triangles()).toBeLessThan(DETAIL_MAX_TRIS);
  });
  it('a doll built from kept slots is the same as one built fresh', () => {
    const { adventurer, fisher } = OUTFITS;
    const mix: Look = { ...adventurer!, hat: fisher!.hat, hatDye: fisher!.hatDye };
    const make = (look: Look, fresh = false): unknown[] => {
      const f = new BlockyBuilder(DOLLS.E);
      if (fresh) f.part = (_key, draw) => draw();
      buildBlocky(f, look);
      const { geo } = f.bake();
      return [geo.groups, geo.index!.array, ...Object.values(geo.attributes).map((a) => a.array)];
    };
    make(adventurer!);
    make(fisher!);
    for (const l of [mix, OUTFITS.mixPlum!, OUTFITS.mixGreen!]) expect(make(l)).toEqual(make(l, true));
  });
  it('shares its corners: every corner is used, every triangle points at a real one, groups cover all', () => {
    const { geo, mats } = blockyFigureOf(OUTFITS.sellsword!, DOLLS.E);
    const n = geo.getAttribute('position').count;
    expect(new Set(geo.index!.array).size).toBe(n);
    expect(Math.max(...geo.index!.array)).toBe(n - 1);
    expect(n).toBeLessThan(geo.index!.count / 2);
    expect(geo.groups.reduce((s, g) => s + g.count, 0)).toBe(geo.index!.count);
    expect(geo.groups).toHaveLength(mats.length);
  });
  it('the stand-in draws nothing and is as big as a doll', () => {
    const { geo } = blockyStandIn();
    expect(geo.groups).toEqual([]);
    geo.computeBoundingSphere();
    expect(geo.boundingSphere!.radius).toBeGreaterThan(0.7);
  });
});
