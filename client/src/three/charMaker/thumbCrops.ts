// Thumbnail crops (owner bug 2 Dec: the player chip showed only the top half of the doll's face). The crops of the character maker
// pictures and the HUD portrait come from the chosen figure's own Proportions, so a doll (head about half the height, top near 1.2
// cells) and the old cosy body (1.4 cells) both get their head, body, legs or whole figure in the middle of the picture.
// Pure maths: no three.js.
import { BLOCKY, type Proportions } from '../people/blocky/proportions.ts';
import { chestAt, headMidAt, headTopAt } from '../people/blocky/heights.ts';

/** outfit (clothing r1) = feet to shoulders: long robes, dresses, cloaks and tabards that the body crop cut off at the hem. */
export type Crop = 'head' | 'body' | 'legs' | 'full' | 'outfit' | 'wide';

/** Room over the bare head for the tallest hats, as a share of the head height (heights.ts HAT_ROOM). */
const HAT_ROOM = 0.45;

/** Centre height and view height (world units, feet at 0) of a crop for the figure P. */
export function cropFor(crop: Crop, P: Proportions = BLOCKY): { y: number; h: number } {
  const hip = P.hipY;
  if (crop === 'head') return { y: headMidAt(P, hip) + P.headH * 0.08, h: Math.max(P.headW, P.headH) * 1.55 };
  if (crop === 'body') return { y: chestAt(P, hip) + 0.035, h: Math.max(P.torsoH * 2.2, (P.armX + P.armW) * 2.6) };
  if (crop === 'legs') return { y: hip * 0.64, h: Math.max(hip * 1.7, (P.legX + P.legW) * 2 * 1.45) };
  if (crop === 'outfit') {
    const shoulders = chestAt(P, hip) + P.torsoH * 0.5;
    return { y: shoulders * 0.5, h: Math.max(shoulders * 1.25, (P.armX + P.armW) * 2.9) };
  }
  const top = headTopAt(P, hip) + P.headH * HAT_ROOM;
  // WINGS 10 DEC: wide = the whole figure with room for a spread pair of wings (about 0.95 a side)
  if (crop === 'wide') return { y: top / 2 - 0.08, h: Math.max(top * 1.1, WING_VIEW) };
  return { y: top / 2, h: top * 1.1 };
}

// ---------- CLOTHING r1: the best picture of ONE piece (avatar panel tiles, later shop and bag cards) ----------
/** Which crop, and how far the figure turns (radians round y; thumbs3d.ts draws every tile at THUMB_YAW today). */
export interface PieceView {
  crop: Crop;
  yaw: number;
}
/** The turn thumbs3d.ts uses for every tile (the figure seen from the front-left). */
export const THUMB_YAW = -0.45;
/** Tops and outer pieces that hang below the hips (the body crop cut their hem off). */
const LONG = new Set(['tunic', 'smock', 'kirtle', 'wayfarer_cloak', 'ember_robe', 'monk_robe', 'tabard']);
/** Hair whose shape is at the back or the side (seen more from the side). */
const BACK_HAIR = new Set(['long', 'ponytail', 'top_knot', 'braids']);
/** Pieces that are worn on the back: seen from behind over the shoulder. */
const BACK_PIECES = new Set(['cloak']);
/** WINGS 10 DEC: back pieces far wider than the doll get the wide crop; WING_VIEW = its view size (world units). */
const WIDE_BACK = new Set(['moth_wings', 'greenleaf_wings', 'dusk_wings']);
const WING_VIEW = 2.15;

export function pieceView(slot: string, id: string): PieceView {
  if (slot === 'hat' || slot === 'body') return { crop: 'head', yaw: THUMB_YAW };
  if (slot === 'hair') return { crop: 'head', yaw: BACK_HAIR.has(id) ? -1.05 : THUMB_YAW };
  if (slot === 'bottoms' || slot === 'shoes') return { crop: 'legs', yaw: THUMB_YAW };
  // EI-R2: wings, capes and packs are seen from behind over the shoulder; a staff rises over the head; spectacles on the face.
  if (slot === 'back') return WIDE_BACK.has(id) ? { crop: 'wide', yaw: Math.PI } : { crop: 'full', yaw: Math.PI - 0.6 };
  if (slot === 'hand') return { crop: 'full', yaw: THUMB_YAW };
  if (slot === 'face') return { crop: 'head', yaw: THUMB_YAW };
  if (BACK_PIECES.has(id)) return { crop: 'outfit', yaw: Math.PI - 0.6 };
  return { crop: LONG.has(id) ? 'outfit' : 'body', yaw: THUMB_YAW };
}

/** The look a piece's tile is drawn on: nothing may cover the piece (CLOTHING r1). Hair tiles drop the hat; bottoms tiles
 *  swap a long top (tunic, robe, dress: its hem hid the legs) for a short shirt and drop the cloak; tops drop the outer piece. */
export function thumbLook<L extends { top: string; hat?: string; outer?: string }>(look: L, slot: string): L {
  if (slot === 'hair') return { ...look, hat: undefined };
  if (slot === 'bottoms') return { ...look, top: LONG.has(look.top) ? 't_shirt' : look.top, outer: undefined };
  if (slot === 'top') return { ...look, outer: undefined };
  return look;
}
