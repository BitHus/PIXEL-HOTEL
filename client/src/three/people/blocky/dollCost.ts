// WHAT A DOLL REALLY COSTS (tests only: the budget gates of the tavern and the Grand Hotel): counted from the geometry the game draws.
import { guestLook, MAKER_LOOK } from '@pixel-hotel/shared';
import { guestLook3d } from '../guestDress3d.ts';
import { lookOf } from '../look3d.ts';
import type { Look } from '../look3d.ts';
import { OUTFITS } from '../rugged/wardrobe.ts';
import { dollShade } from './dollShadow.ts';
import { blockyFigureOf, DETAIL_MAX_TRIS } from './figure.ts';

export interface DollCost { body: number; shadow: number; calls: number }
export function dollCost(L: Look): DollCost {
  const { geo, mats } = blockyFigureOf(L);
  const shade = dollShade(geo, mats);
  return { body: geo.index!.count / 3, shadow: shade.geo.index!.count / 3, calls: mats.length + shade.mats.length };
}
export const startDoll = (): DollCost => dollCost(lookOf(MAKER_LOOK));
/** The most the player's own doll can be: the cap of a dressed doll and the heaviest shadow of the full outfits. */
export function fullestDoll(): DollCost {
  const all = Object.values(OUTFITS).map(dollCost);
  return { body: DETAIL_MAX_TRIS, shadow: Math.max(...all.map((d) => d.shadow)), calls: Math.max(...all.map((d) => d.calls)) };
}
/** The heaviest of many tavern guests. */
export function heaviestGuest(n = 200): DollCost {
  const all = Array.from({ length: n }, (_, i) => dollCost(guestLook3d(guestLook(i))));
  return all.reduce((a, b) => (b.body + b.shadow > a.body + a.shadow ? b : a));
}
/** What a held thing (tool, tray) adds: one draw and its shadow. */
export const HELD_CALLS = 2;
/** Behind the tavern's service partition the own doll is drawn once more, as one light shape (core/avatarXray3d.ts). */
export const PARTITION_DRAWS = 1;
/** Behind a cask rack, or outdoors, it is drawn twice more in its own colours: depth first. */
export const THROUGH_DRAWS = 2;
