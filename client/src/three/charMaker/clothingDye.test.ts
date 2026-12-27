import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getClothing, PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';
import { ramp4 } from '../people/look3d.ts';
import { DYED, dyePixels } from './clothingDye.ts';

const px = (...names: (PaletteName | null)[]): Uint8ClampedArray =>
  new Uint8ClampedArray(names.flatMap((n) => (n ? [...PALETTE[PALETTE_NAMES.indexOf(n)]!.slice(1).match(/../g)!.map((h) => Number.parseInt(h, 16)), 255] : [0, 0, 0, 0])));

describe('the pictures of the clothes that take your colour', () => {
  it('the list is exactly the pieces the doll cuts from your colours', () => {
    const used = new Set<string>();
    for (const file of ['clothes', 'bottoms']) {
      let id = '';
      for (const line of readFileSync(new URL(`../people/blocky/${file}.ts`, import.meta.url), 'utf8').split(/\r?\n/)) {
        id = /^ {2}([a-z_]+): \(f/.exec(line)?.[1] ?? id;
        if (getClothing(id) && /L\.(topColor|legsColor)/.test(line)) used.add(id);
      }
    }
    expect([...DYED].sort()).toEqual([...used].sort());
    for (const id of DYED) expect(['top', 'bottoms'], id).toContain(getClothing(id)?.slot);
  });
  it('the main cloth and its shade change, the edge, the trim and what is see-through stay', () => {
    const [, sky, skyShade] = ramp4('sky');
    const [, orange, orangeShade] = ramp4('orange');
    const p = px('ink', sky, sky, sky, skyShade, 'cream', null);
    dyePixels(p, 'orange');
    expect(p).toEqual(px('ink', orange, orange, orange, orangeShade, 'cream', null));
  });
  it('your colour is the colour of the picture already: nothing changes', () => {
    const p = px('ink', 'sky', 'sky');
    dyePixels(p, 'sky');
    expect(p).toEqual(px('ink', 'sky', 'sky'));
  });
});
