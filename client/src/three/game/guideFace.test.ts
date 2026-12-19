import { describe, expect, it } from 'vitest';
import { PALETTE_NAMES } from '@pixel-hotel/shared';
import { faceGrid, type FaceMood } from './guideFaceArt.ts';
import { FROG_STYLES } from './frogModel3d.ts';

const MOODS: FaceMood[] = ['idle', 'blink', 'talk', 'happy', 'oops'];

describe('guide frog face (pixel portrait)', () => {
  it('every mood and style is a 22 px wide grid with the same height per style', () => {
    for (const style of FROG_STYLES) {
      const h = faceGrid('idle', 0, style).length;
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
    expect([...letters].every((c) => 'oLGDHBUWKRMNAPQYETCS'.includes(c))).toBe(true);
    expect(PALETTE_NAMES.length).toBe(32);
  });
  it('blinking closes the eyes (no white left) and the moods differ', () => {
    const blink = faceGrid('blink').join('');
    expect(blink.includes('W')).toBe(false);
    const all = new Set(MOODS.map((m) => faceGrid(m).join('')));
    expect(all.size).toBe(MOODS.length);
  });
});
