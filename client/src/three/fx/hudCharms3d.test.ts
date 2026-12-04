// HUD ICONS R13: the corner stack charms build, use Endesga 32 only, and every bake target is a shipped 64 px PNG.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '@pixel-hotel/shared';
import { HUD_BAKE, HUD_SHAPES } from './hudCharms3d.ts';
import { SHAPE_IDS } from './iconCharms3d.ts';
import { HUD_ICON } from '../core/hudIcons.ts';

const PAL = new Set(PALETTE.map((c) => c.toLowerCase()));
const ASSETS = path.resolve(import.meta.dirname, '../../assets');

describe('HUD charms', () => {
  for (const [id, shape] of Object.entries(HUD_SHAPES)) {
    it(`${id}: builds with palette colours only`, () => {
      const parts = shape.parts({ d: '#733e39', m: '#b86f50', l: '#e4a672' });
      expect(parts.length).toBeGreaterThan(3);
      for (const p of parts) {
        expect(PAL.has(p.c.toLowerCase()), `${id} colour ${p.c}`).toBe(true);
        expect(p.geo.getAttribute('position').count).toBeGreaterThan(0);
      }
    });
  }
  it('bakes the corner stack and the punch disc', () => {
    const names = HUD_BAKE.map((b) => path.basename(b.out, '.png'));
    expect(names).toEqual(expect.arrayContaining([HUD_ICON.worlds, HUD_ICON.shop, HUD_ICON.build, 'pickaxe']));
    for (const b of HUD_BAKE) expect(b.shape in HUD_SHAPES || SHAPE_IDS.includes(b.shape), b.shape).toBe(true);
  });
  for (const b of HUD_BAKE) {
    it(`${b.out} is shipped at ${b.size} px`, () => {
      const png = PNG.sync.read(fs.readFileSync(path.join(ASSETS, b.out)));
      expect(png.width).toBe(b.size);
      expect(png.height).toBe(b.size);
    });
  }
});
