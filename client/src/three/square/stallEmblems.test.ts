import { describe, expect, it } from 'vitest';
import { isPaletteName, paletteColor, STALLS, type PaletteName } from '@pixel-hotel/shared';
import { PLAQUE, STALL_EMBLEMS, stallPlaque } from './stallEmblems.ts';

const lum = (n: PaletteName): number => {
  const h = paletteColor(n);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

describe('stall emblems (CS stall signs)', () => {
  it('every stall has an emblem, and only stalls', () => {
    expect(Object.keys(STALL_EMBLEMS).sort()).toEqual(STALLS.map((s) => s.id).sort());
  });

  for (const s of STALLS) {
    it(`${s.id}: a ${PLAQUE} px palette plaque whose emblem reads in grayscale`, () => {
      for (const closed of [false, true]) {
        const p = stallPlaque(s.id, s.awning as PaletteName, closed);
        expect(p.length).toBe(PLAQUE);
        for (const row of p) {
          expect(row.length).toBe(PLAQUE);
          for (const c of row) if (c !== null) expect(isPaletteName(c)).toBe(true);
        }
        // The corners are cut, the centre is filled.
        expect(p[0]![0]).toBeNull();
        expect(p[16]![16]).not.toBeNull();
      }
      // The emblem: a real share of the field, light on a dark field (the grayscale / far-camera test).
      const p = stallPlaque(s.id, s.awning as PaletteName);
      const field = STALL_EMBLEMS[s.id].field;
      let ink = 0;
      let light = 0;
      for (let y = 4; y < 28; y++) {
        for (let x = 4; x < 28; x++) {
          const c = p[y]![x]!;
          if (c === field || c === 'outline') continue;
          ink++;
          if (lum(c) - lum(field) > 0.25) light++;
        }
      }
      expect(ink).toBeGreaterThan(24 * 24 * 0.25);
      expect(light / ink).toBeGreaterThan(0.5);
    });
  }
});
