// RG2 REGULARS: a regular wears their OWN clothes (shared regularLook, data/regulars.json `look`), never the random guest dressing
// (people/guestDress3d.ts), so Hob Wicket always looks like Hob Wicket. Every other guest is dressed as before.
// D6: an odd guest with a `dress` (guestKinds.json) puts those pieces on over the dressed look; the helmed knight wears no hat (the
// helmet is carried, tavern/guests3d.ts).
import { oddKindOf, regularLook, regularOf, type Guest } from '@pixel-hotel/shared';
import { dressGuest, guestLook3d } from '../people/guestDress3d.ts';
import { lookOf, type Look } from '../people/look3d.ts';

/** The 3D look of a guest: a regular with their own clothes as they are, an odd guest in its own pieces, anyone else dressed by guestLook3d. */
export function guestLook3dOf(g: Pick<Guest, 'look' | 'regular'> & { odd?: string }, winter = false): Look {
  const r = regularOf(g.regular);
  if (r?.look) return lookOf(regularLook(r));
  const odd = oddKindOf(g.odd);
  if (!odd?.dress && !odd?.gag) return guestLook3d(g.look, winter);
  const out = dressGuest(g.look, winter);
  if (odd.gag === 'helmet') delete out.hat;
  if (odd.dress?.hat) out.hat = odd.dress.hat;
  if (odd.dress?.outer) out.outer = out.top === 'wayfarer_cloak' ? 'belt' : odd.dress.outer;
  return lookOf(out);
}
