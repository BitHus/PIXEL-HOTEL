// TOWN DRESS (owner 4 Dec: "many NPCs look bald"): 3D characters draw no hair (owner rule, 3 Dec), so on the square EVERY seller and
// townsperson wears a hat, cap, hood or headscarf (existing hat ids only). A seller's role keeps its own hat; the roles without one get
// a cap that fits the trade. Looks only: no rules here.
import type { AvatarLook } from '@pixel-hotel/shared';
import { guestLook3d } from '../people/guestDress3d.ts';
import type { Look } from '../people/look3d.ts';
import { roleLook } from '../people/roles3d.ts';

/** Caps for the seller roles that come bare-headed (people/roles3d.ts): a wool cap for the cooper, a leather skull cap at the forge,
 * a straw hat at the parcel counter. (The green coif hood reads as a green block from above: not used here.) */
export const SELLER_HATS: Readonly<Record<string, string>> = { cooper: 'wool_cap', smith: 'skull_cap', parcels: 'straw_hat', waiter: 'wool_cap', monk: 'skull_cap' };
/** What the townsfolk wear on their heads when their look has no hat (a flower crown leaves the scalp bare: it is swapped too). */
export const TOWN_HATS: readonly string[] = ['straw_hat', 'wool_cap', 'feather_cap', 'fisher_hat', 'wool_cap', 'tavern_keeper_hat', 'straw_hat', 'cook_cap', 'feather_cap', 'skull_cap'];
const BARE = new Set(['flower_crown', 'circlet', 'hood_coif']);

/** A seller's look: the role's own, never bare-headed. */
export function sellerLook(role: string): Look {
  const look = roleLook(role);
  return look.hat && !BARE.has(look.hat) ? look : { ...look, hat: SELLER_HATS[role] ?? 'wool_cap' };
}

/** A townsperson's look (a walker, a stander, the errand asker): the guest look, never bare-headed. `seed` picks the hat. */
export function townLook3d(look: AvatarLook, seed: number): Look {
  const out = guestLook3d(look);
  return out.hat && !BARE.has(out.hat) ? out : { ...out, hat: TOWN_HATS[Math.abs(Math.floor(seed)) % TOWN_HATS.length]! };
}
