// drawIcon (step BG2): one place that turns an item's icon { shape, colors } into pixels on a
// canvas, a data URL (HTML slots) or a PixiJS texture (the room), cached per (shape, colors, rank,
// size). The drawing itself is iconPixels.ts (pure). Whole pixels, no smoothing.
//
// PLACEHOLDER ART: real pixel art replaces the drawing per item in phase 4 (docs/NOTES.md BG2).

import { Sprite, Texture } from 'pixi.js';
import { spriteTexture } from './spriteStore.ts';
import { getFurnitureType, getMaterialType, type Icon, type LootRef, type Rank } from '@pixel-hotel/shared';
import { ICON_SIZE } from './iconPixels.ts';
import { drawIcon, iconCacheKey, type IconTier } from './iconCanvas.ts';

// AD2: the canvas half lives in iconCanvas.ts (PixiJS-free); re-exported so the 2D imports stay as they were.
export { drawIcon, iconDataUrl, type IconTier } from './iconCanvas.ts';

const textures = new Map<string, Texture>();

/** The icon as a PixiJS texture (nearest scaling), for goods and drops in the room. */
export function iconTexture(icon: Icon, rank?: Rank, size = ICON_SIZE, tier?: IconTier): Texture {
  const key = iconCacheKey(icon, rank, size, tier);
  let tex = textures.get(key);
  if (!tex) {
    tex = Texture.from(drawIcon(icon.shape, icon.colors, rank, size, tier));
    tex.source.scaleMode = 'nearest';
    textures.set(key, tex);
  }
  return tex;
}

/**
 * A sprite showing an item's icon, `size` px square: its PNG (assets/sprites/icons/<id>.png, or blocks/<id>.png) when it has one, else the code icon.
 * The room-side twin of the id-aware functions in ui/itemIcon.ts (docs/PLAN-ART-UPGRADE.md section 0).
 */
export function iconSpriteFor(id: string, icon: Icon, rank?: Rank, size = ICON_SIZE): Sprite {
  const tex = spriteTexture('icons', id) ?? spriteTexture('blocks', id);
  if (!tex) return new Sprite(iconTexture(icon, rank, size));
  const s = new Sprite(tex);
  s.width = size;
  s.height = size;
  return s;
}

/** The icon of a shop good (a stackable material or a furniture item). */
export function lootIcon(loot: LootRef): Icon {
  return loot.kind === 'material' ? getMaterialType(loot.id).icon : getFurnitureType(loot.typeId).icon;
}
