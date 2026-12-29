// THE PICTURE OVER A SELLER (29 Dec, owner: the coin pouch over a seller is not nice). The near cue's bubble shows what this seller sells: the
// same pixel picture as in the bag and the shop, or one of the four in ui/pixel/sellers (from the sheets Bladen/winkel-iconen.png and winkel-iconen2.png) where that picture
// was hard to read this small. One clear picture per seller, no two alike.
import type { StallId } from '@pixel-hotel/shared';
import { itemPictureUrl } from '../../ui/itemIcon.ts';
import { tabPictureUrl } from '../../ui/tabIcons.ts';

const OWN = import.meta.glob('../../assets/ui/pixel/sellers/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export type SellerId = StallId | 'nella' | 'prizes' | 'fishmonger';

/** An item id, or `tab:<name>` for a picture of the shop's own tab row (hats are no single item),
 *  or `own:<name>` for a picture made for the bubble. */
export const SELLER_WARES: Readonly<Record<SellerId, string>> = {
  seed_barrow: 'own:seedling',
  plank_peg: 'chair',
  hoop_stave: 'brewing_barrel',
  chip_chisel: 'stone',
  loose_thread: 'tab:hat',
  square_anvil: 'own:anvil',
  odd_shelf: 'claw_cabinet',
  parcel_counter: 'own:parcel',
  hook_kettle: 'own:table',
  tinker_rack: 'brass_wall_lantern',
  bolt_bobbin: 'banner',
  nella: 'sea_shell',
  fishmonger: 'pebble_perch',
  prizes: 'claw_plush_dragon',
};

/** The `icon` of a seller's cue; empty when there is no picture (then the hanging shop sign shows: nearCue.ts CUE_ICON.shop). */
export function sellerIcon(id: SellerId): { icon?: string } {
  const ware = SELLER_WARES[id];
  const url = ware.startsWith('own:') ? OWN[`../../assets/ui/pixel/sellers/${ware.slice(4)}.png`] : ware.startsWith('tab:') ? tabPictureUrl(ware.slice(4)) : itemPictureUrl(ware);
  return url ? { icon: url } : {};
}
