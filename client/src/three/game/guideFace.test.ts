import { describe, expect, it } from 'vitest';
import { PALETTE_NAMES } from '@pixel-hotel/shared';
import { faceGrid, TONE, type FaceMood } from './guideFaceArt.ts';
import { FROG_STYLES } from './frogModel3d.ts';

const MOODS: FaceMood[] = ['idle', 'blink', 'talk', 'happy', 'oops'];

describe('guide frog face (pixel portrait)', () => {
  it('every mood and style is a 22 px wide grid with the same height per style', () => {
    for (const style of FROG_STYLES) {
      const h = { lamp: 19, wizard: 23, keeper: 18 }[style];
      for (const mood of MOODS) for (const look of [-1, 0, 1] as const) {
        const g = faceGrid(mood, look, style);
        expect(g.length).toBe(h);
        for (const row of g) expect(row.length).toBe(22);
      }
    }
  });
  it('uses only letters that map to the palette', () => {
    const letters = new Set(MOODS.flatMap((m) => FROG_STYLES.flatMap((s) => faceGrid(m, 0, s).join('').split(''))));
    letters.delete('.');
    for (const c of letters) expect(PALETTE_NAMES).toContain(TONE[c]);
    expect(PALETTE_NAMES.length).toBe(32);
  });
  it.each(FROG_STYLES)('%s keeps both glints clear of the hat and blinks with dark green lids', style => {
    for (const look of [-1, 0, 1] as const) {
      const blink = faceGrid('blink', look, style).slice(-16);
      expect(blink.join('')).not.toMatch(/[WK]/);
      for (const x of [3, 14]) {
        expect(blink[4]!.slice(x, x + 5)).toBe('DDDDD');
        for (const mood of ['idle', 'talk'] as const) {
          const face = faceGrid(mood, look, style).slice(-16);
          const pupil = x + 1 + look;
          expect(face[3]!.slice(pupil, pupil + 3)).toBe('WKK');
          expect(face[4]!.slice(pupil, pupil + 3)).toBe('KKK');
        }
      }
      expect(new Set(MOODS.map(m => faceGrid(m, look, style).join(''))).size).toBe(MOODS.length);
    }
    expect(TONE.D).toBe('forest');
  });
  it('keeps the lamplighter scarf and clasp below the moving mouth', () => {
    for (const mood of MOODS) {
      const scarf = faceGrid(mood, 0, 'lamp').slice(-3);
      expect(scarf).toEqual(faceGrid('idle', 0, 'lamp').slice(-3));
      expect(scarf[1]).toMatch(/E+C+YY/);
    }
  });
});
