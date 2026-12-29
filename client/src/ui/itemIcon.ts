// Small inventory icons (step 5, redone in step BG2): every item is a coloured square. An item's
// icon is data ({ shape, colors } in shared/data); render/drawIcon.ts draws it on a 32x32 canvas and
// caches it. These helpers give the data URL an <img> slot needs. Real pixel art replaces the drawing
// per item in phase 4.

import { getHandWeapon, COIN_ICON, GEM_ICON, type Icon, KEY_ICON, getClothing, getFurnitureType, getMaterialType, isMaterialId, getPiece, getGear, type GearId, type MaterialId, type Rank, type ShopGearId } from '@pixel-hotel/shared';
import { iconDataUrl } from '../render/iconCanvas.ts';
import { gemCrystalUrl } from './gemCrystal.ts';
// AD2: PixiJS-free lookups; the 2D sprite store registers itself there (the 3D page never loads it).
import { spriteImageOf, spriteUrlOf as spriteUrl } from '../render/spriteLookup.ts';
import { fitInSlot, trimBounds } from '../render/iconTrim.ts';

// docs/PLAN-ART-UPGRADE.md section 0: every function that knows the item's ID first asks the sprite store for assets/sprites/icons/<id>.png (a block
// also for assets/sprites/blocks/<id>.png, one picture for the tile and the icon) and only then draws the code icon. Functions that only receive an
// Icon (packIconUrl, gemPieceIconUrl) keep drawing it.
const family = new Map<string, string>();
/** The 3D page's explicit list of approved item PNGs (three/core/familyIcons.ts). It never loads the 2D sprite store, so only these show as pictures there. */
export function useFamilyIcons(urls: ReadonlyMap<string, string>): void {
  for (const [id, url] of urls) family.set(id, url);
}

function spriteIcon(id: string, ...kinds: ('icons' | 'blocks')[]): string | null {
  const own = kinds.includes('icons') ? family.get(id) : undefined;
  if (own) return own;
  for (const k of kinds) {
    const u = spriteUrl(k, id);
    if (u) return u;
  }
  return null;
}

/** An item's own pixel picture as the bag shows it, never a drawing or a model render; null when it has none. */
export const itemPictureUrl = (id: string): string | null => spriteIcon(id, 'icons', 'blocks');

const thumbs = new Map<string, string | null>();

/** The front (down) sprite of a furniture type, trimmed and fitted in a 32 px slot (nearest), as a data URL; null when it has no sprite or no canvas. */
function furnitureSpriteThumb(typeId: string): string | null {
  const tex = spriteImageOf('furniture', typeId, 'down');
  if (!tex) return null;
  const hit = thumbs.get(typeId);
  if (hit !== undefined) return hit;
  let url: string | null = null;
  try {
    const { src, x, y, width, height } = tex;
    const a = document.createElement('canvas');
    a.width = width;
    a.height = height;
    const actx = a.getContext('2d', { willReadFrequently: true })!;
    actx.imageSmoothingEnabled = false;
    actx.drawImage(src, x, y, width, height, 0, 0, width, height);
    const box = trimBounds(actx.getImageData(0, 0, width, height).data, width, height);
    if (box) {
      const to = fitInSlot(box.w, box.h, 32);
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(a, box.x, box.y, box.w, box.h, to.x, to.y, to.w, to.h);
      url = c.toDataURL();
    }
  } catch {
    url = null;
  }
  thumbs.set(typeId, url);
  return url;
}

/** THUMBS 3D (three/thumbs/installThumbs3d.ts, flag off by default): a source that renders the real 3D model, given the old picture as fallback. */
type FurnitureThumbSource = (typeId: string, fallback: () => string) => string;
let thumbSource: FurnitureThumbSource | null = null;
export function useFurnitureThumbs(src: FurnitureThumbSource | null): void {
  thumbSource = src;
}

function oldFurnitureIcon(typeId: string, rank?: Rank): string {
  return furnitureSpriteThumb(typeId) ?? spriteIcon(typeId, 'icons') ?? iconDataUrl(getFurnitureType(typeId).icon, rank);
}

/** Furniture thumbnail: the 3D model picture when THUMBS 3D is on and the type has a model; else the sprite's front picture, its icons/ PNG, or the code icon. */
export function furnitureIconUrl(typeId: string, rank?: Rank): string {
  if (thumbSource) return thumbSource(typeId, () => oldFurnitureIcon(typeId, rank));
  return oldFurnitureIcon(typeId, rank);
}

export function materialIconUrl(id: MaterialId, rank?: Rank): string {
  return spriteIcon(id, 'icons', 'blocks') ?? iconDataUrl(getMaterialType(id).icon, rank);
}

/** The pieces that take the player's own cloth colour, in that colour (three/charMaker/clothingDye.ts). */
let dyed: ReadonlyMap<string, string> = new Map();
export function useClothingDye(urls: ReadonlyMap<string, string>): void {
  dyed = urls;
}

/** A clothing item's inventory icon (hair, top or bottoms); `plain` = as drawn, not in the player's colour. */
export function clothingIconUrl(id: string, plain = false): string {
  const own = plain ? undefined : dyed.get(id);
  if (own) return own;
  const c = getClothing(id);
  if (!c) throw new Error(`unknown clothing ${id}`);
  return spriteIcon(id, 'icons') ?? iconDataUrl(c.icon);
}

/** A forged piece (sword, armor, pickaxe, axe, rod). */
export function gearIconUrl(id: GearId): string {
  // A free first tier (basic_axe) has the starter picture of its bag row.
  return spriteIcon(id, 'icons') ?? spriteIcon(id.replace(/^basic_/, 'starter_'), 'icons') ?? iconDataUrl((getHandWeapon(id) ?? getPiece(id)).icon);
}

export function starterIconUrl(id: string, fallback: GearId): string {
  return spriteIcon(id, 'icons') ?? gearIconUrl(fallback);
}

/** R9: the forged bucket, empty or full of water (the realm's hotbar tool slot). */
export function bucketIconUrl(full: boolean): string {
  return spriteIcon(full ? 'bucket_full' : 'bucket', 'icons') ?? gearIconUrl('bucket');
}

/** A potion from the blacksmith. */
export function potionIconUrl(id: ShopGearId = 'health_potion'): string {
  return spriteIcon(id, 'icons') ?? iconDataUrl(getGear(id).icon);
}

/** The dungeon key. */
export function keyIconUrl(): string {
  return spriteIcon('key', 'icons') ?? iconDataUrl(KEY_ICON);
}

/** The gem (the second currency). */
export function gemIconUrl(): string {
  return gemCrystalUrl();
}

/** A gem piece of one tier (1 green, 5 blue, 10 red): the colours come from GEM_TIERS. */
export function gemPieceIconUrl(colors: readonly [string, string]): string {
  return iconDataUrl({ ...GEM_ICON, colors: [...colors] } as typeof GEM_ICON);
}

/** The picture of a gain: a gem for 'gems', else the item's own icon (material or furniture). */
export function gainIconUrl(itemId: string, rank?: Rank): string {
  if (itemId === 'gems') return gemIconUrl();
  if (itemId === 'gold') return spriteIcon('gold', 'icons') ?? iconDataUrl(COIN_ICON);
  // Clothing (a pack find, step BG8).
  if (getClothing(itemId)) return clothingIconUrl(itemId);
  return isMaterialId(itemId) ? materialIconUrl(itemId, rank) : furnitureIconUrl(itemId, rank);
}

/** A pack's picture (step BG8). */
export function packIconUrl(icon: Icon): string {
  return iconDataUrl(icon);
}

/** A plain drink's icon for its tier: the R7 tier PNG (`<drink>_<tier>.png`, the drink with a wax seal) when there is one, else the code icon with
 *  the ripening band (step K2b, the artist's `tier` option of iconDataUrl, A2). Fresh = the plain icon. */
export function caskIconUrl(drink: MaterialId, tier: 'fresh' | 'aged' | 'vintage' | 'reserve'): string {
  if (tier === 'fresh') return materialIconUrl(drink);
  const sealed = spriteIcon(`${drink}_${tier}`, 'icons');
  if (sealed) return sealed;
  const type = getMaterialType(drink);
  return iconDataUrl(type.icon, type.rank, tier);
}
