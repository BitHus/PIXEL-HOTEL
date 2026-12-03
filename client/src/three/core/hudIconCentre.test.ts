// A1 (PLAN-HUD-TUTORIAL-REDO): every HUD glyph is centred in its disc by its VISIBLE pixels: the bbox centre of the
// non-transparent pixels is at most MAX_OFF px off the canvas centre. Reads the PNGs named in hudIcons.ts.
// HUD CENTRE R1 (owner 3 Dec, shot 6): also every other glyph that sits in a round HUD disc (hotbar punch toggle + bag, realm Punch /
// Jump, run Attack / Dodge, gem pill + gain chip gem) and every drink / dish an ORDER CHIP shows (the beer mug in its patience ring).
// The disc side (CSS: grid-centred, no padding, disc at the box centre) is measured in a browser by e2e/tools/hudcentre.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import drinks from '../../../../shared/data/drinks.json';
import food from '../../../../shared/data/food.json';
import { HUD_ICON } from './hudIcons.ts';

const DIR = path.resolve(import.meta.dirname, '../../assets/ui/icons');
const SPRITE_DIR = path.resolve(import.meta.dirname, '../../assets/sprites/icons');
export const MAX_OFF = 1;
/** The round HUD discs the owner looks at most: no off-centre at all beyond the half pixel an odd-sized glyph cannot avoid. */
export const DISC_MAX_OFF = 0.5;

/** Glyphs in round HUD discs that are not in HUD_ICON (pixelIcon names used directly by the HUD code). */
const DISC_GLYPHS = ['pickaxe', 'punch', 'jump', 'dodge', 'sword', 'bag', 'gem-small', 'smile'];
/** The corner stack, the Menu disc and the guide disc: held to DISC_MAX_OFF. */
const STRICT = new Set<string>([HUD_ICON.worlds, HUD_ICON.shop, HUD_ICON.build, HUD_ICON.menu, HUD_ICON.firstSteps, 'pickaxe', 'bag', 'punch', 'jump']);

function bboxCentre(file: string): { cx: number; cy: number; w: number; h: number } {
  const png = PNG.sync.read(fs.readFileSync(file));
  let x0 = png.width, y0 = png.height, x1 = -1, y1 = -1;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      if ((png.data[(y * png.width + x) * 4 + 3] ?? 0) === 0) continue;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  // bbox centre in px units, canvas centre = width / 2 (pixel x covers [x, x + 1]); scaled to a 32 px canvas so 64 px bakes compare fairly
  const k = 32 / png.width;
  return { cx: ((x0 + x1 + 1) / 2 - png.width / 2) * k, cy: ((y0 + y1 + 1) / 2 - png.height / 2) * k, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const ids = (list: unknown): string[] => (Array.isArray(list) ? list : Object.values(list as object).flat()).map((x) => (x as { id: string }).id);

describe('HUD icon centring', () => {
  const names = [...new Set([...Object.values(HUD_ICON), ...DISC_GLYPHS])].filter((n) => fs.existsSync(path.join(DIR, `${n}.png`)));
  it('finds the HUD icon PNGs', () => expect(names.length).toBeGreaterThan(30));
  it('finds every disc glyph and the corner stack + Menu + guide PNGs', () => {
    for (const n of [...DISC_GLYPHS, ...STRICT]) expect(fs.existsSync(path.join(DIR, `${n}.png`)), n).toBe(true);
  });
  for (const n of names) {
    const max = STRICT.has(n) ? DISC_MAX_OFF : MAX_OFF;
    it(`${n}: visible box centre within ${max} px of the canvas centre`, () => {
      const b = bboxCentre(path.join(DIR, `${n}.png`));
      expect(Math.abs(b.cx), `${n} x off ${b.cx}`).toBeLessThanOrEqual(max);
      expect(Math.abs(b.cy), `${n} y off ${b.cy}`).toBeLessThanOrEqual(max);
    });
  }
});

describe('order chip glyphs (drinks and dishes) centred', () => {
  const orderIds = [...new Set([...ids(drinks), ...ids(food)])].filter((n) => fs.existsSync(path.join(SPRITE_DIR, `${n}.png`)));
  it('finds the drink and dish pictures', () => expect(orderIds.length).toBeGreaterThan(10));
  for (const n of orderIds) {
    it(`${n}: visible box centre within ${MAX_OFF} px of the canvas centre`, () => {
      const b = bboxCentre(path.join(SPRITE_DIR, `${n}.png`));
      expect(Math.abs(b.cx), `${n} x off ${b.cx}`).toBeLessThanOrEqual(MAX_OFF);
      expect(Math.abs(b.cy), `${n} y off ${b.cy}`).toBeLessThanOrEqual(MAX_OFF);
    });
  }
});
