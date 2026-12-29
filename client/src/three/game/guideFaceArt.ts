// THE GUIDE FROG'S FACE, the picture only (pure, no DOM: tested in guideFace.test.ts): a 22 px wide pixel portrait of the 3D frog
// (game/frogModel3d.ts) as rows of palette letters per mood: the deep green hood with its two bumps, half-closed knowing eyes, a pale muzzle
// with a sly smile, the brass clasp. Drawn by game/guideFace.ts. Endesga 32, 1 px dark warm outline, light top-left.
import type { PaletteName } from '@pixel-hotel/shared';

export type FaceMood = 'idle' | 'blink' | 'talk' | 'happy' | 'oops';

/** The left half (11 px, outer edge first); the right half is its mirror. */
const HALF = [
  '...oooo..oo',
  '..oTTTTooTT',
  '.oTTTTTTTTT',
  '.oTLLLLLTTT',
  'oTLLLLLLLTT',
  'oTLLLLLLLTT',
  'oTLLLLLLLTT',
  'oTLLLLLLLTL',
  'oTLLLLLLLLL',
  'oTTLLLLLLLL',
  'oTTLLLLLLLL',
  'oTTBBBBBBBB',
  'oTTBBBBBBBB',
  '.oTTBBBBBBB',
  '..oTTTBBBBB',
  '..oTTTTTTTT',
  '.oTTTTTTTTT',
  '.oTTTTTTTTT',
  '..ooooooooo',
];
export const TONE: Record<string, PaletteName> = {
  o: 'outline', T: 'forest', P: 'pine', H: 'green', L: 'lime', G: 'green', B: 'cream', S: 'sand', W: 'white', K: 'ink', D: 'pine', M: 'crimson', R: 'rose', Y: 'gold', A: 'oak', Q: 'sky',
};
/** Where the two eyes start (5 px wide each). */
export const EYES = [3, 14] as const;

/** The portrait as rows of palette letters (pure; '.' = clear). `look` = -1, 0 or 1 (pupils glance). */
export function faceGrid(mood: FaceMood, look: -1 | 0 | 1 = 0): string[] {
  const g = HALF.map((h) => [...h, ...[...h].reverse()]);
  const put = (x: number, y: number, c: string): void => { g[y]![x] = c; };
  const row = (x: number, y: number, s: string): void => [...s].forEach((c, i) => put(x + i, y, c));
  // Light from the top-left: a lit rim on the hood, its right side and the folds under the chin in the shade.
  for (const [x, y] of [[3, 1], [4, 1], [2, 2], [3, 2], [9, 1], [1, 4], [1, 5], [1, 6]] as const) put(x, y, 'H');
  for (let y = 2; y < 18; y++) for (const x of [19, 20]) if (g[y]![x] === 'T') put(x, y, 'P');
  for (let x = 4; x < 18; x++) if (g[15]![x] === 'T') put(x, 15, 'P');
  for (const x of [8, 13]) put(x, 17, 'P');
  for (let y = 8; y <= 10; y++) put(18, y, 'G');
  for (const [x, y] of [[18, 11], [18, 12], [17, 12], [17, 13], [16, 13], [15, 14], [14, 14]] as const) put(x, y, 'S');
  row(10, 15, 'YY');
  row(9, 16, 'oYAo');
  row(10, 17, 'oo');
  put(9, 9, 'G');
  put(12, 9, 'G');

  const wide = mood === 'happy' || mood === 'oops';
  for (const ex of EYES) {
    if (mood === 'blink') {
      row(ex, 7, 'DDDDD');
      continue;
    }
    // Half closed: the lid ends in a dark lash across the middle of the eye. Wide open for joy or a fright.
    const top = wide ? 4 : 6;
    if (!wide) row(ex - 1, 5, 'DDDDDDD');
    for (let y = top; y <= 8; y++) for (let x = 0; x < 5; x++) if (!((x === 0 || x === 4) && (y === 8 || (wide && y === top)))) put(ex + x, y, 'W');
    if (mood === 'oops') {
      // Small startled pupils, looking at each other.
      const px = ex + (ex === EYES[0] ? 3 : 1);
      put(px, 6, 'K');
      put(px, 7, 'K');
      continue;
    }
    const px = ex + 1 + look;
    for (let y = wide ? 5 : 6; y <= (wide ? 7 : 8); y++) for (let x = px; x < px + 3; x++) if (g[y]![x] === 'W') put(x, y, 'K');
    put(px, wide ? 5 : 6, 'W'); // the glint
  }

  if (mood === 'idle' || mood === 'blink') {
    // The sly smile: one corner goes up.
    row(9, 13, 'oooo');
    put(13, 12, 'o');
    put(14, 11, 'o');
  } else if (mood === 'talk') {
    row(9, 11, 'oooo');
    row(8, 12, 'oMMMMo');
    row(9, 13, 'oRRo');
  } else if (mood === 'happy') {
    row(7, 11, 'oooooooo');
    row(8, 12, 'oMMMMo');
    row(9, 13, 'oRRo');
    row(10, 14, 'oo');
  } else {
    row(10, 11, 'oo');
    row(9, 12, 'oMMo');
    row(10, 13, 'oo');
    put(20, 2, 'W');
    put(20, 3, 'Q');
    put(21, 3, 'Q');
    put(20, 4, 'Q');
  }
  return g.map((r) => r.join(''));
}
