import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getClothing, PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { DYED, dyePixels } from './clothingDye.ts';

const px = (...names: (PaletteName | null)[]): Uint8ClampedArray =>
  new Uint8ClampedArray(names.flatMap((n) => (n ? [...PALETTE[PALETTE_NAMES.indexOf(n)]!.slice(1).match(/../g)!.map((h) => Number.parseInt(h, 16)), 255] : [0, 0, 0, 0])));

describe('the pictures of the clothes that take your colour', () => {
  it('the list is exactly the pieces the doll cuts from your colours', () => {
    const used = new Set<string>();
    for (const file of ['blocky/clothes', 'blocky/bottoms', 'rugged/wardrobe']) {
      let id = '';
      for (const line of readFileSync(new URL(`../people/${file}.ts`, import.meta.url), 'utf8').split(/\r?\n/)) {
        id = /^ {2}([a-z_]+): \(f/.exec(line)?.[1] ?? id;
        if (getClothing(id) && /L\.(topColor|legsColor)/.test(line)) used.add(id);
      }
    }
    expect([...DYED].sort()).toEqual([...used].sort());
    for (const id of DYED) expect(['top', 'bottoms'], id).toContain(getClothing(id)?.slot);
  });
  it('the main cloth and its shades change, the edge, the trim and what is see-through stay', () => {
    const p = px('ink', 'crimson', 'crimson', 'crimson', 'cream', null);
    p.set([0x70, 0x18, 0x24, 255], 12); // a darker crimson
    dyePixels(p, 'sky', 'crimson');
    const want = px('ink', 'sky', 'sky', 'sky', 'cream', null);
    expect([...p.slice(0, 12)]).toEqual([...want.slice(0, 12)]);
    expect(p[14]!).toBeLessThan(want[14]!);
    expect(p[14]!).toBeGreaterThan(p[12]!);
    expect([...p.slice(16)]).toEqual([...want.slice(16)]);
  });
  it('the piece\'s own colour points at the cloth: a pale shirt under a leather jerkin stays pale', () => {
    const p = px('cream', 'cream', 'cream', 'walnut', 'walnut');
    dyePixels(p, 'forest', 'walnut');
    expect(p).toEqual(px('cream', 'cream', 'cream', 'forest', 'forest'));
  });
  it('your colour is the colour of the picture already: nothing changes', () => {
    const p = px('ink', 'sky', 'sky');
    dyePixels(p, 'sky', 'sky');
    expect(p).toEqual(px('ink', 'sky', 'sky'));
  });
});
