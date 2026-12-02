// Thumbnail crops (owner bug 2 Dec: the player chip showed only the top half of the doll's face). The crops of the character maker
// pictures and the HUD portrait come from the chosen figure's own Proportions, so a doll (head about half the height, top near 1.2
// cells) and the old cosy body (1.4 cells) both get their head, body, legs or whole figure in the middle of the picture.
// Pure maths: no three.js.
import { BLOCKY, type Proportions } from '../people/blocky/proportions.ts';
import { chestAt, headMidAt, headTopAt } from '../people/blocky/heights.ts';

export type Crop = 'head' | 'body' | 'legs' | 'full';

/** Room over the bare head for the tallest hats, as a share of the head height (heights.ts HAT_ROOM). */
const HAT_ROOM = 0.45;

/** Centre height and view height (world units, feet at 0) of a crop for the figure P. */
export function cropFor(crop: Crop, P: Proportions = BLOCKY): { y: number; h: number } {
  const hip = P.hipY;
  if (crop === 'head') return { y: headMidAt(P, hip) + P.headH * 0.08, h: Math.max(P.headW, P.headH) * 1.55 };
  if (crop === 'body') return { y: chestAt(P, hip) + 0.035, h: Math.max(P.torsoH * 2.2, (P.armX + P.armW) * 2.6) };
  if (crop === 'legs') return { y: hip * 0.64, h: Math.max(hip * 1.7, (P.legX + P.legW) * 2 * 1.45) };
  const top = headTopAt(P, hip) + P.headH * HAT_ROOM;
  return { y: top / 2, h: top * 1.1 };
}
