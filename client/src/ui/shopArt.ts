// SHOP ART (artist, 2 Dec): the pack covers and hub tiles (24 Dec: pix_*.png, 32 px like every bag picture, art-src/ui-icons/pixel-24dec/shop.py) and the catalog tab banners (144 x 48), PixelLab + Endesga 32,
// sources in art-src/shop/raw. Rendering only: a missing picture returns null and the old icon stays (fallback).
const URLS = import.meta.glob('../assets/ui/shop/{pix,banner}_*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

function art(name: string): string | null {
  return URLS[`../assets/ui/shop/${name}.png`] ?? null;
}

/** The cover of a pack (shared/data/packs.json id), or null. */
export function packCoverUrl(packId: string): string | null {
  return art(`pix_pack_${packId}`);
}

/** F10: the baked cover of a catalog hub tile (shopHub.json tile id: furniture, styles, blocks, seeds, hats, first_buys), or null. */
export function hubCoverUrl(tileId: string): string | null {
  return art(`pix_hub_${tileId}`);
}

/** The banner over a catalog tab (CatalogTab id), or null. */
export function catalogBannerUrl(tab: string): string | null {
  return art(`banner_${tab}`);
}

/** What the banner of a tab says (a short line on the picture). */
export const BANNER_LINES: Readonly<Record<string, string>> = {
  home: 'Make your room a home',
  shop: 'Fit out your tavern',
  decor: 'Floors and walls, yours forever',
  blocks: 'Build anything, block by block',
  seeds: 'Sow it, grow it, punch it',
  clothes: 'Hats for every head',
  packs: 'Surprise bundles: odds on every card',
};
