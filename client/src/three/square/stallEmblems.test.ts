import { describe, expect, it } from 'vitest';
import { isPaletteName, paletteColor, STALLS, type PaletteName } from '@pixel-hotel/shared';
import { BADGE_H, BADGE_W, emblemGrid, STALL_EMBLEMS, stallBadge } from './stallEmblems.ts';

const lum = (n: PaletteName): number => {
  const h = paletteColor(n);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

describe('stall signs and map pins', () => {
  it('every stall has one, and only stalls', () => {
    expect(Object.keys(STALL_EMBLEMS).sort()).toEqual(STALLS.map((s) => s.id).sort());
  });

  it('two stalls never hang the same board', () => {
    const boards = STALLS.map((s) => JSON.stringify(stallBadge(s.id, s.awning as PaletteName)));
    expect(new Set(boards).size).toBe(STALLS.length);
  });

  for (const s of STALLS) {
    it(`${s.id}: a plain painted board, nothing drawn on it (owner 24 Dec)`, () => {
      for (const closed of [false, true]) {
        const p = stallBadge(s.id, s.awning as PaletteName, closed);
        expect(p.length).toBe(BADGE_H);
        for (const row of p) {
          expect(row.length).toBe(BADGE_W);
          for (const c of row) if (c !== null) expect(isPaletteName(c)).toBe(true);
        }
        // Outline, the two wood tones of the rim, the paint and the rim's shadow: no colour left for a picture.
        expect(new Set(p.flat().filter((c) => c !== null)).size).toBeLessThanOrEqual(5);
        // And both halves are the same (the rim's light aside).
        const paintAt = (x: number, y: number): boolean => ['sand', 'oak', 'outline', null].includes(p[y]![x]!);
        for (let y = 0; y < BADGE_H; y++) for (let x = 0; x < BADGE_W / 2; x++) expect(paintAt(x, y)).toBe(paintAt(BADGE_W - 1 - x, y));
        const field = closed ? 'steel' : s.awning;
        expect(p.flat().filter((c) => c === field).length).toBeGreaterThan(BADGE_W * BADGE_H * 0.35);
      }
    });

    it(`${s.id}: its map pin's emblem reads in grayscale`, () => {
      const field = STALL_EMBLEMS[s.id].field;
      let ink = 0;
      let light = 0;
      for (const row of emblemGrid(s.id))
        for (const c of row) {
          if (c === null || c === 'outline') continue;
          ink++;
          if (lum(c) - lum(field) > 0.2) light++;
        }
      expect(ink).toBeGreaterThan(28 * 28 * 0.25);
      expect(light / ink).toBeGreaterThan(0.5);
    });
  }
});
