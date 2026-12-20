// THE GUIDE FROG'S FACE, the picture only (artist 18 Dec; pure, no DOM: tested in guideFace.test.ts): a 22 px wide pixel frog face
// as rows of palette letters per mood and hat style. Drawn by game/guideFace.ts. Endesga 32, 1 px dark warm outline, light top-left.
import type { PaletteName } from '@pixel-hotel/shared';
import { FROG_STYLE, type FrogStyle } from './frogModel3d.ts';

export type FaceMood = 'idle' | 'blink' | 'talk' | 'happy' | 'oops';

/** The left half of the head (11 px, outer edge first); the right half is its mirror. 16 rows. */
const HALF = [
  '...oooo....',
  '..oLULLo...',
  '.oLLLLLLo..',
  '.oLLLLLLooo',
  'oLLLLLLLLLL',
  'oLLLLLLLLLL',
  'oLLLLLLLLLL',
  'oLLLLLLLLLL',
  'oLLLLLLLLLL',
  'oLLLLLLLLLL',
  'oGLLLLLLLLL',
  '.oGLLLLLLLL',
  '.oGGBBBBBBB',
  '..oGGBBBBBB',
  '...ooGGGGGG',
  '.....oooooo',
];
/** Hats, 22 px wide; the last row sits on face row HAT_SEAT. */
const HATS: Record<FrogStyle, string[]> = {
  lamp: [
    '...........oo.........',
    '..........oNo.........',
    '.......oooooooo.......',
    '......oHHANANANo......',
    '......oHANANANNo......',
    '.......oNNNNNNo.......',
    '........oooooo........',
  ],
  wizard: [
    '..............oo......',
    '.............oPo......',
    '............oPPo......',
    '...........oQPPo......',
    '..........oQPPPo......',
    '.........oQPYPPo......',
    '........oQPYYYPo......',
    '........oQPPYPPPo.....',
    '.......oYYYYYYYYo.....',
    '......oPPPPPPPPPPo....',
    '.......oooooooooo.....',
  ],
  keeper: [
    '........oooooo........',
    '.......oEEEEEEo.......',
    '......oETEEEEEEo......',
    '......oCCCCCCCCooo....',
    '.......oooooooooCEo...',
    '................oo....',
  ],
};
const HAT_SEAT = 3;
export const TONE: Record<string, PaletteName> = {
  o: 'outline', L: 'lime', G: 'green', B: 'butter', U: 'butter', W: 'white', K: 'ink', R: 'rose', M: 'crimson',
  D: 'forest', H: 'clay', N: 'walnut', A: 'oak', P: 'plum', Q: 'orchid', Y: 'gold', E: 'red', T: 'rose', C: 'crimson', S: 'sky',
};

/** The portrait as rows of palette letters (pure; '.' = clear). `look` = -1, 0 or 1 (pupils glance). */
export function faceGrid(mood: FaceMood, look: -1 | 0 | 1 = 0, style: FrogStyle = FROG_STYLE): string[] {
  const hat = HATS[style];
  const top = Math.max(0, hat.length - 1 - HAT_SEAT);
  const W = 22;
  const g: string[][] = Array.from({ length: top + HALF.length }, () => Array<string>(W).fill('.'));
  HALF.forEach((h, y) => [...h + [...h].reverse().join('')].forEach((c, x) => (g[y + top]![x] = c)));
  // Light from the top-left (pixel critic 18 Dec): the right side a shade darker, its edge darker still, a shadow under the jaw.
  for (let y = 3; y < 12; y++) {
    for (const x of [18, 19]) if (g[y + top]![x] === 'L') g[y + top]![x] = 'G';
    if (y >= 5 && g[y + top]![20] === 'L') g[y + top]![20] = 'D';
  }
  for (let x = 4; x < 18; x++) if (g[11 + top]![x] === 'L') g[11 + top]![x] = 'G';
  const put = (x: number, y: number, c: string): void => {
    g[y + top]![x] = c;
  };
  // The eye domes sit in front of the brim, even when glancing towards the knot.
  hat.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '.') g[y]![x] = c;
  }));
  for (const ex of [3, 14]) {
    if (mood === 'blink') for (let x = ex; x < ex + 5; x++) put(x, 4, 'D');
    else if (mood === 'happy') for (let x = 0; x < 5; x++) put(ex + x, x === 0 || x === 4 ? 5 : 4, 'D');
    else {
      for (let y = 2; y <= 6; y++) for (let x = 0; x < 5; x++) if (!((x === 0 || x === 4) && (y === 2 || y === 6))) put(ex + x, y, 'W');
      if (mood === 'oops') {
        // Small startled pupils, looking at each other.
        const px = ex + (ex === 3 ? 3 : 1);
        put(px, 3, 'K');
        put(px, 4, 'K');
      } else {
        const px = ex + 1 + look;
        for (let y = 3; y <= 5; y++) for (let x = px; x < px + 3; x++) put(x, y, 'K');
        put(px, 3, 'W'); // the glint
      }
    }
  }
  for (const x of [3, 4, 17, 18]) put(x, 8, 'R');
  if (mood === 'idle' || mood === 'blink') {
    for (let x = 7; x < 15; x++) put(x, 10, 'o');
    put(6, 9, 'o');
    put(15, 9, 'o');
  } else if (mood === 'talk') {
    for (let x = 8; x < 14; x++) {
      put(x, 9, 'o');
      put(x, 12, 'o');
      put(x, 10, 'M');
      put(x, 11, 'M');
    }
    for (const y of [10, 11]) {
      put(7, y, 'o');
      put(14, y, 'o');
    }
    put(10, 11, 'R');
    put(11, 11, 'R');
  } else if (mood === 'happy') {
    for (let x = 6; x < 16; x++) put(x, 9, 'o');
    for (let x = 7; x < 15; x++) put(x, 10, 'M');
    for (let x = 8; x < 14; x++) {
      put(x, 11, 'M');
      put(x, 12, 'o');
    }
    put(10, 11, 'R');
    put(11, 11, 'R');
    put(6, 10, 'o');
    put(15, 10, 'o');
    put(7, 11, 'o');
    put(14, 11, 'o');
  } else {
    for (const [x, y, c] of [[10, 10, 'o'], [11, 10, 'o'], [9, 11, 'o'], [12, 11, 'o'], [10, 12, 'o'], [11, 12, 'o'], [10, 11, 'M'], [11, 11, 'M'], [19, 6, 'W'], [19, 7, 'S'], [20, 7, 'S'], [19, 8, 'S']] as const) put(x, y, c);
  }
  // The lamplighter's folded red scarf and brass clasp fit below the chin.
  if (style === 'lamp') {
    g[top + 13] = [...'..oGGBBBBBBBBBGYYEEo..'];
    g[top + 14] = [...'...oCEEEECCCCCCYYCEo..'];
    g[top + 15] = [...'....ooooooooooooooo...'];
  }
  return g.map((r) => r.join(''));
}

