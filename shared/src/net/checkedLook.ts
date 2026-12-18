// AD6 SERVER-CHECKED LOOK: the server shows a member only in pieces it can vouch for. Every worn ITEM piece (wardrobe.ts WORN_FIELDS:
// top, bottoms, hat, outer, back, hand, face, shoes) must have a copy in the account's stored cloud save wardrobe; a piece without one
// comes off (a top or bottoms becomes the plain free start piece CHECKED_TOP / CHECKED_BOTTOMS, an optional piece is left empty; the wire
// look and the player card reader parseLook refuse an empty top or bottoms, so the underclothes are not sent). Never stripped: the free start
// set (STARTER_WARDROBE, everyone holds it) and the underclothes. Hair and colours are look data and stay. `wardrobe` null = the server
// has no usable save (no cloud save yet, a save not created yet, unreadable, or a newcomer without an account): the safe fallback is
// the start set only. Pure: plain data in, a new look out.

import type { AvatarLook } from '../avatar.ts';
import { STARTER_WARDROBE, UNDERCLOTHES } from '../clothing.ts';
import { WORN_FIELDS } from '../wardrobe.ts';

/** What a top / bottoms without a copy becomes: the plain free start pieces (the same ones the client sends for its underclothes). */
export const CHECKED_TOP = 't_shirt';
export const CHECKED_BOTTOMS = 'trousers';

/** May this worn piece be shown, given the stored wardrobe (null = none known)? */
export function pieceVouched(id: string, wardrobe: Readonly<Record<string, number>> | null): boolean {
  if (id === UNDERCLOTHES || STARTER_WARDROBE.includes(id)) return true;
  return wardrobe !== null && (wardrobe[id] ?? 0) >= 1;
}

/** The look with every piece the wardrobe does not hold taken off. The same object back when nothing changed. */
export function checkedLook(look: AvatarLook, wardrobe: Readonly<Record<string, number>> | null): AvatarLook {
  let out: AvatarLook | null = null;
  for (const f of WORN_FIELDS) {
    const id = look[f];
    if (id === undefined || pieceVouched(id, wardrobe)) continue;
    out ??= { ...look };
    if (f === 'top') out.top = CHECKED_TOP;
    else if (f === 'bottoms') out.bottoms = CHECKED_BOTTOMS;
    else delete out[f];
  }
  return out ?? look;
}
