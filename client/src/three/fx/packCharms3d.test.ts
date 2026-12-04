// PACK COVERS R2: every pack in packs.json has a cover charm that builds from Endesga 32 parts, and a shipped 4:5 cover of 256 x 320.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '@pixel-hotel/shared';
import packs from '../../../../shared/data/packs.json';
import { PACK_BAKE, PACK_SHAPES } from './packCharms3d.ts';

const PAL = new Set(PALETTE.map((c) => c.toLowerCase()));
const ASSETS = path.resolve(import.meta.dirname, '../../assets');

describe('pack cover charms', () => {
  for (const { id } of packs as { id: string }[]) {
    it(`${id}: a charm with palette colours only, in the bake list, shipped as a 256 x 320 cover`, () => {
      const shape = PACK_SHAPES[`pk_${id}`];
      expect(shape, id).toBeDefined();
      const parts = shape!.parts({ d: '#733e39', m: '#b86f50', l: '#e4a672' });
      expect(parts.length).toBeGreaterThan(8);
      for (const p of parts) expect(PAL.has(p.c.toLowerCase()), `${id} colour ${p.c}`).toBe(true);
      expect(PACK_BAKE.some((b) => b.out === `ui/shop/pack_${id}.png` && b.shape === `pk_${id}`)).toBe(true);
      const png = PNG.sync.read(fs.readFileSync(path.join(ASSETS, `ui/shop/pack_${id}.png`)));
      expect([png.width, png.height]).toEqual([256, 320]);
    });
  }
});
