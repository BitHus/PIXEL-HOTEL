import { describe, expect, it } from 'vitest';
import { isPaletteName, STALLS, type PaletteName } from '@pixel-hotel/shared';
import { BADGE_H, BADGE_W, STALL_SIGNS, stallBadge } from './stallSigns.ts';

describe('stall signs and map pins', () => {
  it('every stall has one, and only stalls', () => {
    expect(Object.keys(STALL_SIGNS).sort()).toEqual(STALLS.map((s) => s.id).sort());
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

  }
});
