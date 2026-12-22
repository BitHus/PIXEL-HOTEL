import { describe, expect, it } from 'vitest';
import { isPaletteName, paletteColor, STALLS, type PaletteName } from '@pixel-hotel/shared';
import { BADGE_H, BADGE_W, BOARD, emblemCream, emblemGrid, SIGN_H, SIGN_W, signBoardCentre, STALL_EMBLEMS, stallBadge, stallSign } from './stallEmblems.ts';

const lum = (n: PaletteName): number => {
  const h = paletteColor(n);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

describe('stall hanging signs (BIG-TOWN-0)', () => {
  it('every stall has an emblem, and only stalls', () => {
    expect(Object.keys(STALL_EMBLEMS).sort()).toEqual(STALLS.map((s) => s.id).sort());
  });

  it('posts stand on both sides, and every board lies inside its sign', () => {
    expect(new Set(STALLS.map((s) => STALL_EMBLEMS[s.id].post)).size).toBe(2);
    for (const s of STALLS) {
      const c = signBoardCentre(s.id);
      expect(c - BOARD / 2).toBeGreaterThanOrEqual(0);
      expect(c + BOARD / 2).toBeLessThanOrEqual(SIGN_W);
    }
  });

  for (const s of STALLS) {
    it(`${s.id}: a ${SIGN_W} x ${SIGN_H} palette sign that stands on its post, emblem readable in grayscale`, () => {
      for (const closed of [false, true]) {
        const p = stallSign(s.id, s.awning as PaletteName, closed);
        expect(p.length).toBe(SIGN_H);
        for (const row of p) {
          expect(row.length).toBe(SIGN_W);
          for (const c of row) if (c !== null) expect(isPaletteName(c)).toBe(true);
        }
        // Nothing floats: the bottom row holds only the post's foot (the board hangs clear of the awning).
        const bottom = p[SIGN_H - 1]!.filter((c) => c !== null).length;
        expect(bottom).toBeGreaterThan(0);
        expect(bottom).toBeLessThan(10);
      }
      // The emblem: a real share of its box, mostly light on the dark field (the far-camera test).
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

    it(`${s.id}: the small sign (MARKET M1) is a ${BADGE_W} x ${BADGE_H} shield, the emblem alone in cream on the stall's field, no post or chain`, () => {
      const field = STALL_EMBLEMS[s.id].field;
      for (const closed of [false, true]) {
        const p = stallBadge(s.id, s.awning as PaletteName, closed);
        expect(p.length).toBe(BADGE_H);
        for (const row of p) {
          expect(row.length).toBe(BADGE_W);
          for (const c of row) if (c !== null) expect(isPaletteName(c)).toBe(true);
        }
        // A shield: the top row is nearly full, the bottom row a point.
        expect(p[0]!.filter((c) => c !== null).length).toBeGreaterThan(BADGE_W - 8);
        expect(p[BADGE_H - 1]!.filter((c) => c !== null).length).toBeLessThan(BADGE_W / 2);
      }
      // One paint for all eleven: cream, sand and tan only, and it reads on the field.
      const tones = new Set(emblemCream(s.id).flat().filter((c) => c !== null && c !== 'outline'));
      for (const c of tones) expect(['cream', 'sand', 'tan']).toContain(c);
      const p = stallBadge(s.id, s.awning as PaletteName).flat();
      const cream = p.filter((c) => c === 'cream').length;
      expect(cream).toBeGreaterThan(BADGE_W * BADGE_H * 0.1);
      expect(lum('cream') - lum(field)).toBeGreaterThan(0.3);
    });
  }
});
