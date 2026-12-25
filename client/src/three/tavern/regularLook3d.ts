// RG2 REGULARS: a regular wears their OWN clothes (shared regularLook, data/regulars.json `look`), never the random guest dressing
// (people/guestDress3d.ts), so Hob Wicket always looks like Hob Wicket. Every other guest is dressed as before.
// D6: an odd guest with a `dress` (guestKinds.json) puts those pieces on over the dressed look; the helmed knight wears no hat (the
// helmet is carried, tavern/guests3d.ts).
import { oddKindOf, regularLook, regularOf, type Guest } from '@pixel-hotel/shared';
import { dressGuest, dyed, guestLook3d } from '../people/guestDress3d.ts';
import { lookOf, type Look } from '../people/look3d.ts';

/** The 3D look of a guest: a regular with their own clothes as they are, an odd guest in its own pieces, anyone else dressed by guestLook3d. */
export function guestLook3dOf(g: Pick<Guest, 'look' | 'regular' | 'wishGroup'> & { odd?: string }, winter = false): Look {
  const r = regularOf(g.regular);
  if (r?.look) {
    const own = regularLook(r);
    // VISITORS 23 DEC: in the snow a regular without a cloak ties a scarf over their own clothes; hat and top stay theirs.
    if (!winter || (own.outer && own.outer !== 'belt')) return lookOf(own);
    const { hatDye: _hat, ...warm } = dyed({ ...own, outer: 'long_scarf' }, own);
    return warm;
  }
  if (g.wishGroup) return lookOf(g.look); // A GROUP WITH A WISH: their own clothes, as they are (wishGroups.json)
  const odd = oddKindOf(g.odd);
  if (!odd?.dress && !odd?.gag) return guestLook3d(g.look, winter);
  const out = dressGuest(g.look, winter);
  if (odd.gag === 'helmet') delete out.hat;
  if (odd.dress?.hat) out.hat = odd.dress.hat;
  if (odd.dress?.outer) out.outer = out.top === 'wayfarer_cloak' ? 'belt' : odd.dress.outer;
  return dyed(out, g.look);
}
