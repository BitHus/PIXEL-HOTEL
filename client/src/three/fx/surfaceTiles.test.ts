import { describe, expect, it } from 'vitest';
import { cobbleField, coursesField, type Field, flagsField, GAP, grassField, herringboneField, panelsField, planksField, plasterField, sandField, tilesField, toneAt, trueHex, turned } from './surfaceTiles.ts';

const ALL: Record<string, Field> = {
  planks: planksField(256, 256, { board: 16, min: 46 }),
  boards: planksField(256, 256, { board: 16, min: 54, gap: 2, nails: true }),
  herringbone: herringboneField(256),
  flags: flagsField(256, 256, 21, 32),
  brick: coursesField(128, 128, 16, 8),
  cobble: cobbleField(128, 128, 8, 8),
  tiles: tilesField(256, 256, 32),
  plaster: plasterField(128, 128),
  panels: panelsField(128, 128, 16),
  grass: grassField(256, 256, 60),
  sand: sandField(256, 256, 3, 40),
};

describe('surface tiles', () => {
  it('repeat without a seam: the step over the edge is like the steps inside', () => {
    for (const [name, f] of Object.entries(ALL)) {
      const stepX = (x: number): number => {
        let d = 0;
        for (let y = 0; y < f.h; y++) d += Math.abs(f.v[y * f.w + x]! - f.v[y * f.w + ((x + 1) % f.w)]!);
        return d / f.h;
      };
      const stepY = (y: number): number => {
        let d = 0;
        for (let x = 0; x < f.w; x++) d += Math.abs(f.v[y * f.w + x]! - f.v[((y + 1) % f.h) * f.w + x]!);
        return d / f.w;
      };
      const most = (n: number, step: (i: number) => number): number => Math.max(...Array.from({ length: n - 1 }, (_, i) => step(i)));
      expect(stepX(f.w - 1), `${name} x`).toBeLessThanOrEqual(most(f.w, stepX) * 1.05);
      expect(stepY(f.h - 1), `${name} y`).toBeLessThanOrEqual(most(f.h, stepY) * 1.05);
    }
  });
  it('are calm: no lone speckles, and close to the plain colour on the whole', () => {
    for (const [name, f] of Object.entries(ALL)) {
      let lone = 0;
      let sum = 0;
      for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
        const at = (dx: number, dy: number): number => f.v[((y + dy + f.h) % f.h) * f.w + ((x + dx + f.w) % f.w)]!;
        const v = at(0, 0);
        sum += v;
        if ([at(1, 0), at(-1, 0), at(0, 1), at(0, -1)].every((n) => Math.abs(n - v) > 0.2)) lone++;
      }
      expect(lone / f.v.length, name).toBeLessThan(0.004);
      expect(sum / f.v.length, name).toBeGreaterThan(0.8);
      expect(sum / f.v.length, name).toBeLessThan(1.1);
    }
  });
  it('are the same every time, and a turned field keeps every pixel', () => {
    expect(flagsField(64, 64, 13, 21, 5).v).toEqual(flagsField(64, 64, 13, 21, 5).v);
    const f = planksField(64, 32, { board: 16 });
    const t = turned(f);
    expect([t.w, t.h]).toEqual([32, 64]);
    expect(t.v[5 * 32 + 7]).toBe(f.v[7 * 64 + 5]);
    expect(f.part).toContain(GAP);
  });
  it('shade leans to the shade colour, light to the light one, and grey takes the tint away', () => {
    expect(toneAt([100, 100, 100], 1, [0, 0, 0], [255, 255, 255], [])).toEqual([100, 100, 100]);
    expect(toneAt([100, 100, 100], 0.8, [0, 0, 0], [255, 255, 255], [])[0]).toBeLessThan(100);
    expect(trueHex('#c06040', 0)).toBe('#c06040');
    expect(new Set(trueHex('#c06040', 1).slice(1).match(/../g))).toHaveProperty('size', 1);
  });
});
