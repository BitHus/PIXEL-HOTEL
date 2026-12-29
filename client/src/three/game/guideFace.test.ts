import { describe, expect, it } from 'vitest';
import { PALETTE_NAMES } from '@pixel-hotel/shared';
import { EYES, faceGrid, TONE, type FaceMood } from './guideFaceArt.ts';

const MOODS: FaceMood[] = ['idle', 'blink', 'talk', 'happy', 'oops'];

describe('guide frog face (pixel portrait)', () => {
  it('every mood is the same 22 x 19 grid, in palette colours, and looks different', () => {
    for (const look of [-1, 0, 1] as const) {
      for (const mood of MOODS) {
        const g = faceGrid(mood, look);
        expect(g.length).toBe(19);
        for (const row of g) expect(row.length).toBe(22);
        for (const c of new Set(g.join('').replaceAll('.', ''))) expect(PALETTE_NAMES).toContain(TONE[c]);
      }
      expect(new Set(MOODS.map((m) => faceGrid(m, look).join(''))).size).toBe(MOODS.length);
    }
  });
  it('looks at you from under half-closed lids, shuts them for a blink, opens them wide for joy', () => {
    for (const look of [-1, 0, 1] as const) {
      expect(faceGrid('blink', look).join('')).not.toMatch(/[WK]/);
      for (const x of EYES) {
        for (const mood of ['idle', 'talk'] as const) {
          const face = faceGrid(mood, look);
          expect(face[5]!.slice(x, x + 5)).toBe('DDDDD');
          expect(face[6]!.slice(x + 1 + look, x + 4 + look)).toBe('WKK');
          expect(face[7]!.slice(x + 1 + look, x + 4 + look)).toBe('KKK');
        }
        expect(faceGrid('happy', look)[4]!.slice(x + 1, x + 4)).toBe('WWW');
      }
    }
  });
  it('keeps the brass clasp under the moving mouth', () => {
    for (const mood of MOODS) expect(faceGrid(mood).slice(15)).toEqual(faceGrid('idle').slice(15));
  });
});
