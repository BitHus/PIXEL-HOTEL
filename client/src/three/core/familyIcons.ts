// 3D ITEM PICTURES (owner: one uniform look; docs/RESEARCH-ART-UNIFORM.md 4.6). The 3D page does NOT load the 2D sprite set: the old painterly item
// PNGs would bring the mixed style back. Only the PNGs listed here, drawn in the approved icon family, are used; every other item keeps its code shape.
// A later art batch adds its ids to BOTH lists below (the PNG is assets/sprites/icons/<id>.png). Nothing is loaded at boot: an <img> shows the URL.
import { useFamilyIcons } from '../../ui/itemIcon.ts';

/** Item ids whose icons/<id>.png is family art. Today: the gear of art-src/ui-icons/gear.mjs. */
export const FAMILY_ITEM_ICONS: readonly string[] = [
  'copper_sword', 'iron_sword', 'mithril_sword',
  'leather_armor', 'iron_armor', 'mithril_armor',
  'steel_pickaxe', 'steel_axe',
  'copper_reel_rod', 'mithril_rod',
  'potato', 'turnip', 'onion', 'cloth', 'turnip_seed', 'potato_seed', 'carrot_seed', 'pumpkin_seed', 'beet_seed', 'leek_seed', 'onion_seed', 'pepper_seed', 'berry_seed', 'brown_cap_seed', 'sunmelon_seed', 'honey_root_seed', 'glowcap_spore',
  'root_ale', 'roasted_turnip', 'potato_stew', 'carrot_soup',
];

// Vite needs a literal pattern here (the test fails when it and the list above differ).
const URLS = import.meta.glob(
  '../../assets/sprites/icons/{copper_sword,iron_sword,mithril_sword,leather_armor,iron_armor,mithril_armor,steel_pickaxe,steel_axe,copper_reel_rod,mithril_rod,potato,turnip,onion,cloth,turnip_seed,potato_seed,carrot_seed,pumpkin_seed,beet_seed,leek_seed,onion_seed,pepper_seed,berry_seed,brown_cap_seed,sunmelon_seed,honey_root_seed,glowcap_spore,root_ale,roasted_turnip,potato_stew,carrot_soup}.png',
  { eager: true, query: '?url', import: 'default' },
) as Record<string, string>;

/** id -> URL of every listed PNG that exists. */
export function familyIconUrls(): Map<string, string> {
  const out = new Map<string, string>();
  for (const [path, url] of Object.entries(URLS)) {
    const id = path.slice(path.lastIndexOf('/') + 1, -'.png'.length);
    if (FAMILY_ITEM_ICONS.includes(id)) out.set(id, url);
  }
  return out;
}

/** Called once by the 3D boot, before the first panel is built. */
export function installFamilyIcons(): void {
  useFamilyIcons(familyIconUrls());
}
