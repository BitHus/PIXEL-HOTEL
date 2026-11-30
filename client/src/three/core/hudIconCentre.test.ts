// A1 (PLAN-HUD-TUTORIAL-REDO): every HUD glyph is centred in its disc by its VISIBLE pixels: the bbox centre of the
// non-transparent pixels is at most 1 px off the canvas centre. Reads the PNGs named in hudIcons.ts.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { HUD_ICON } from './hudIcons.ts';

const DIR = path.resolve(import.meta.dirname, '../../assets/ui/icons');
export const MAX_OFF = 1;

function bboxCentre(file: string): { cx: number; cy: number; w: number; h: number } {
  const png = PNG.sync.read(fs.readFileSync(file));
  let x0 = png.width, y0 = png.height, x1 = -1, y1 = -1;
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      if ((png.data[(y * png.width + x) * 4 + 3] ?? 0) === 0) continue;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  // bbox centre in px units, canvas centre = width / 2 (pixel x covers [x, x + 1])
  return { cx: (x0 + x1 + 1) / 2 - png.width / 2, cy: (y0 + y1 + 1) / 2 - png.height / 2, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

describe('HUD icon centring', () => {
  const names = [...new Set(Object.values(HUD_ICON))].filter((n) => fs.existsSync(path.join(DIR, `${n}.png`)));
  it('finds the HUD icon PNGs', () => expect(names.length).toBeGreaterThan(10));
  for (const n of names) {
    it(`${n}: visible box centre within ${MAX_OFF} px of the canvas centre`, () => {
      const b = bboxCentre(path.join(DIR, `${n}.png`));
      expect(Math.abs(b.cx), `${n} x off ${b.cx}`).toBeLessThanOrEqual(MAX_OFF);
      expect(Math.abs(b.cy), `${n} y off ${b.cy}`).toBeLessThanOrEqual(MAX_OFF);
    });
  }
});
