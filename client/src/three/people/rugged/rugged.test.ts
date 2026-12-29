// Doll E (live since SAVE 85) and its wardrobe: real items, within the triangle limit.
import { describe, expect, it } from 'vitest';
import { getClothing } from '@pixel-hotel/shared';
import { BlockyBuilder } from '../blocky/builder.ts';
import { blockyFigureOf, blockyStandIn, buildBlocky, DETAIL_MAX_TRIS } from '../blocky/figure.ts';
import { BLOCKY, DOLLS } from '../blocky/proportions.ts';
import type { Look } from '../look3d.ts';
import { ROLE_ONLY } from '../roles3d.ts';
import { OUTFITS } from './wardrobe.ts';

describe('doll E', () => {
  it('is the live doll, with the detail texture', () => {
    expect(BLOCKY).toBe(DOLLS.E);
    expect(DOLLS.E.detail).toBe(true);
  });
  it('every piece of the outfits is a real item; the faces are for townsfolk only', () => {
    for (const l of Object.values(OUTFITS)) {
      for (const id of [l.top, l.bottoms, l.shoesStyle, l.outer, l.hat]) if (id) expect(getClothing(id), id).toMatchObject({ pack: false, free: false });
      if (l.face) expect(ROLE_ONLY.face).toContain(l.face);
    }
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
  it('the older doll takes every piece too (the switch in flag.ts can go back)', () => {
    for (const [n, look] of Object.entries(OUTFITS)) expect(blockyFigureOf(look, DOLLS.D).geo.getAttribute('position').count, n).toBeGreaterThan(3000);
  });
  it('the stand-in draws nothing and is as big as a doll', () => {
    const { geo } = blockyStandIn();
    expect(geo.groups).toEqual([]);
    geo.computeBoundingSphere();
    expect(geo.boundingSphere!.radius).toBeGreaterThan(0.7);
  });
});
