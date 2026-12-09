// RG2 REGULARS: a regular wears their OWN clothes (shared regularLook, data/regulars.json `look`), never the random guest dressing
// (people/guestDress3d.ts), so Hob Wicket always looks like Hob Wicket. Every other guest is dressed as before.
import { regularLook, regularOf, type Guest } from '@pixel-hotel/shared';
import { guestLook3d } from '../people/guestDress3d.ts';
import { lookOf, type Look } from '../people/look3d.ts';

/** The 3D look of a guest: a regular with their own clothes as they are, anyone else dressed by guestLook3d. */
export function guestLook3dOf(g: Pick<Guest, 'look' | 'regular'>, winter = false): Look {
  const r = regularOf(g.regular);
  return r?.look ? lookOf(regularLook(r)) : guestLook3d(g.look, winter);
}
