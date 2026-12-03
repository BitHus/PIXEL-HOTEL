// 3D ITEM PICTURES (owner: one uniform look; docs/RESEARCH-ART-UNIFORM.md 4.6). The 3D page does NOT load the 2D sprite set: the old painterly item
// PNGs would bring the mixed style back. Only the PNGs listed here, drawn in the approved icon family, are used; every other item keeps its code shape.
// A later art batch adds its ids to BOTH lists below (the PNG is assets/sprites/icons/<id>.png). Nothing is loaded at boot: an <img> shows the URL.
import { useFamilyIcons } from '../../ui/itemIcon.ts';

/** Item ids whose icons/<id>.png is family art. Today: the gear of art-src/ui-icons/gear.mjs. */
export const FAMILY_ITEM_ICONS: readonly string[] = [
  'copper_sword', 'iron_sword', 'mithril_sword',
  'leather_armor', 'iron_armor', 'mithril_armor',
  'copper_pickaxe', 'iron_pickaxe', 'steel_pickaxe', 'copper_axe', 'iron_axe', 'steel_axe', 'wide_hoe',
  'copper_reel_rod', 'mithril_rod',
  'potato', 'turnip', 'onion', 'cloth', 'turnip_seed', 'potato_seed', 'carrot_seed', 'pumpkin_seed', 'beet_seed', 'leek_seed', 'onion_seed', 'pepper_seed', 'berry_seed', 'brown_cap_seed', 'sunmelon_seed', 'honey_root_seed', 'glowcap_spore',
  'root_ale', 'roasted_turnip', 'potato_stew', 'carrot_soup',
  // R7b drinks + dishes (art-src/ui-icons/r7-drinks.mjs): the other 9 drinks, the 30 cask tiers (<drink>_aged|vintage|reserve, a wax seal), 15 dishes
  'briar_beer', 'pumpkin_stout', 'ember_stout', 'carrot_cider', 'frost_cider', 'sweetmead', 'nettle_wine', 'glowcap_tonic', 'moonmilk_porter',
  'root_ale_aged', 'root_ale_vintage', 'root_ale_reserve', 'briar_beer_aged', 'briar_beer_vintage', 'briar_beer_reserve', 'pumpkin_stout_aged', 'pumpkin_stout_vintage', 'pumpkin_stout_reserve', 'ember_stout_aged', 'ember_stout_vintage', 'ember_stout_reserve', 'carrot_cider_aged', 'carrot_cider_vintage', 'carrot_cider_reserve', 'frost_cider_aged', 'frost_cider_vintage', 'frost_cider_reserve', 'sweetmead_aged', 'sweetmead_vintage', 'sweetmead_reserve', 'nettle_wine_aged', 'nettle_wine_vintage', 'nettle_wine_reserve', 'glowcap_tonic_aged', 'glowcap_tonic_vintage', 'glowcap_tonic_reserve', 'moonmilk_porter_aged', 'moonmilk_porter_vintage', 'moonmilk_porter_reserve',
  'pumpkin_pie', 'glowcap_broth', 'grilled_perch', 'carp_stew', 'eel_pie', 'pickled_beets', 'beet_stew', 'leek_broth', 'onion_tart', 'pepper_roast', 'berry_pudding', 'cap_skewers', 'hearty_hotpot', 'sunmelon_tart', 'honeyed_roots',
  // R9 (art-src/ui-icons/r9-bucket.mjs): the forged bucket, empty + full of water (hotbar tool slot)
  'bucket', 'bucket_full',
  // MIDWINTER LIGHTS (art-src/ui-icons/midwinter.mjs)
  'midwinter_lantern_string', 'midwinter_stamp_2026', 'pine_bough', 'pinewarm_cider',
];

// Vite needs a literal pattern here (the test fails when it and the list above differ).
const URLS = import.meta.glob(
  '../../assets/sprites/icons/{copper_sword,iron_sword,mithril_sword,leather_armor,iron_armor,mithril_armor,copper_pickaxe,iron_pickaxe,steel_pickaxe,copper_axe,iron_axe,steel_axe,wide_hoe,copper_reel_rod,mithril_rod,potato,turnip,onion,cloth,turnip_seed,potato_seed,carrot_seed,pumpkin_seed,beet_seed,leek_seed,onion_seed,pepper_seed,berry_seed,brown_cap_seed,sunmelon_seed,honey_root_seed,glowcap_spore,root_ale,roasted_turnip,potato_stew,carrot_soup,briar_beer,pumpkin_stout,ember_stout,carrot_cider,frost_cider,sweetmead,nettle_wine,glowcap_tonic,moonmilk_porter,root_ale_aged,root_ale_vintage,root_ale_reserve,briar_beer_aged,briar_beer_vintage,briar_beer_reserve,pumpkin_stout_aged,pumpkin_stout_vintage,pumpkin_stout_reserve,ember_stout_aged,ember_stout_vintage,ember_stout_reserve,carrot_cider_aged,carrot_cider_vintage,carrot_cider_reserve,frost_cider_aged,frost_cider_vintage,frost_cider_reserve,sweetmead_aged,sweetmead_vintage,sweetmead_reserve,nettle_wine_aged,nettle_wine_vintage,nettle_wine_reserve,glowcap_tonic_aged,glowcap_tonic_vintage,glowcap_tonic_reserve,moonmilk_porter_aged,moonmilk_porter_vintage,moonmilk_porter_reserve,pumpkin_pie,glowcap_broth,grilled_perch,carp_stew,eel_pie,pickled_beets,beet_stew,leek_broth,onion_tart,pepper_roast,berry_pudding,cap_skewers,hearty_hotpot,sunmelon_tart,honeyed_roots,bucket,bucket_full,midwinter_lantern_string,midwinter_stamp_2026,pine_bough,pinewarm_cider}.png',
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
