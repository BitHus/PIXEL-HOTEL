// TOWN DRESS (owner 4 Dec: "many NPCs look bald"): 3D characters draw no hair (owner rule, 3 Dec), so on the square EVERY seller and
// townsperson wears a hat, cap, hood or headscarf (existing hat ids only). A seller's role keeps its own hat; the roles without one get
// a cap that fits the trade. Looks only: no rules here.
import type { AvatarLook } from '@pixel-hotel/shared';
import { dressGuest, dyed } from '../people/guestDress3d.ts';
import type { Dye, Look } from '../people/look3d.ts';
import { roleLook } from '../people/roles3d.ts';

/** Caps for the seller roles that come bare-headed (people/roles3d.ts): a wool cap for the cooper, a leather skull cap at the forge,
 * a straw hat at the parcel counter. (The green coif hood reads as a green block from above: not used here.) */
export const SELLER_HATS: Readonly<Record<string, string>> = { cooper: 'wool_cap', smith: 'skull_cap', parcels: 'straw_hat', waiter: 'wool_cap', monk: 'skull_cap' };
/** VISITORS 23 DEC: those caps in the trade's own colours, so no two stalls next to each other show the same cap. */
export const SELLER_HAT_DYES: Readonly<Record<string, Dye>> = { cooper: ['navy', 'silver'], weaver: ['sky', 'white'], parcels: ['tan', 'sand', 'navy'], waiter: ['cream', 'oak'] };
/** What the townsfolk wear on their heads when their look has no hat (a flower crown leaves the scalp bare: it is swapped too). */
export const TOWN_HATS: readonly string[] = ['straw_hat', 'wool_cap', 'feather_cap', 'fisher_hat', 'peddler_hat', 'tavern_keeper_hat', 'plumed_beret', 'sailor_cap'];
/** The same while the snow lies (townsfolk are outside all day: warm caps, no straw). */
export const TOWN_WINTER_HATS: readonly string[] = ['wool_cap', 'woodsman_cap', 'feather_cap', 'wool_cap', 'peddler_hat', 'woodsman_cap', 'tavern_keeper_hat', 'plumed_beret'];
const BARE = new Set(['flower_crown', 'circlet', 'hood_coif']);

/** A seller's look: the role's own, never bare-headed, in the lighter town cut. */
export function sellerLook(role: string): Look {
  const look: Look = { ...roleLook(role), town: true };
  if (role === 'fisher') delete look.held; // Morwen sells tables: no fishing rod between them
  if (look.hat && !BARE.has(look.hat)) return look;
  const hatDye = SELLER_HAT_DYES[role];
  return { ...look, hat: SELLER_HATS[role] ?? 'wool_cap', ...(hatDye ? { hatDye } : {}) };
}

/** A townsperson's look (a walker, a stander, the errand asker): the guest look, never bare-headed. `seed` picks the hat.
 *  `winter` (snow on the ground) = all of them in warm clothes; `others`: see dyed(). */
export function townLook3d(look: AvatarLook, seed: number, winter = false, others: readonly Look[] = []): Look {
  const out = dressGuest(look, winter, 1);
  const hats = winter ? TOWN_WINTER_HATS : TOWN_HATS;
  if (!out.hat || BARE.has(out.hat)) out.hat = hats[Math.abs(Math.floor(seed)) % hats.length]!;
  return { ...dyed(out, look, others), town: true };
}
