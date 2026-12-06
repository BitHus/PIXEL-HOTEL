// F10 CATALOG TILE ICONS: every hub cover charm builds from Endesga 32 parts, names a real hub tile and ships as a 256 x 320 cover.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '@pixel-hotel/shared';
import hub from '../../../../shared/data/shopHub.json';
import { HUB_BAKE, HUB_COVER_TILES, HUB_SHAPES } from './hubCharms3d.ts';

const PAL = new Set(PALETTE.map((c) => c.toLowerCase()));
const ASSETS = path.resolve(import.meta.dirname, '../../assets');
const tileIds = new Set<string>([(hub as { featured: { id: string } }).featured.id, ...(hub as { nodes: { id: string }[] }).nodes.map((n) => n.id)]);

describe('hub tile cover charms', () => {
  for (const id of HUB_COVER_TILES) {
    it(`${id}: a real hub tile, palette colours only, in the bake list, shipped as a 256 x 320 cover`, () => {
      expect(tileIds.has(id), id).toBe(true);
      const parts = HUB_SHAPES[`hb_${id}`]!.parts({ d: '#733e39', m: '#b86f50', l: '#e4a672' });
      expect(parts.length).toBeGreaterThan(8);
      for (const p of parts) {
        expect(PAL.has(p.c.toLowerCase()), `${id} colour ${p.c}`).toBe(true);
        p.geo.dispose();
      }
      expect(HUB_BAKE.some((b) => b.out === `ui/shop/hub_${id}.png` && b.shape === `hb_${id}`)).toBe(true);
      const png = PNG.sync.read(fs.readFileSync(path.join(ASSETS, `ui/shop/hub_${id}.png`)));
      expect([png.width, png.height]).toEqual([256, 320]);
    });
  }
});
