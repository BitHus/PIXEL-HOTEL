// BLOCK FACES (24 Dec, owner: "blocks need much attention"): the painted, sculpted faces of every block, baked by art-src/blocks/bake.ts into ONE
// picture (assets/blocks/faces.webp) that IS the land's atlas (realmChunks.ts puts it on the graphics card as it is); rooms, the mine and the
// icon bake cut their faces out of it (blockTextures.ts lookFaces). No face is computed in the player's browser.
// A tile is FACE_TILE px: the face itself in the middle (INNER) with its own wrapped continuation round it, so mipmaps never bleed a
// neighbour in: no lines between blocks, near or far. Alpha 255 = plain; below that the point gives light (glowShare).
// The 32 px drawings (drawPattern) are the stand-in while the picture loads or when it cannot be loaded.
import { ATLAS_INSET, ATLAS_PAIRS, ATLAS_ROWS, PAINTED } from '../realm/realmMeshCore.ts';

export const FACE_TILE = 128;
export const FACE_PAD = FACE_TILE * ATLAS_INSET;
export const FACE_INNER = FACE_TILE - 2 * FACE_PAD;
export const SHEET_W = FACE_TILE * 2 * ATLAS_PAIRS;
export const SHEET_H = FACE_TILE * ATLAS_ROWS;

/** Blocks that only rooms draw from the sheet (glass is a plain tint on the land, the shaped ones use their material's row there): from the last place down. */
/** Their number is ROOM_FACE_COUNT (faceVariants.ts). */
export const ROOM_FACES: readonly string[] = ['glass', 'window_pane', 'red_glass', 'orange_glass', 'yellow_glass', 'green_glass', 'blue_glass', 'purple_glass', 'white_glass', 'black_glass', 'ice_crystal', 'plank_stairs', 'stone_slab'];

/** The logical place of a block's two tiles (0 = the land's own ground), or -1. */
export function faceSlot(id: string): number {
  const i = PAINTED.indexOf(id);
  if (i >= 0) return i + 1;
  const r = ROOM_FACES.indexOf(id);
  return r < 0 ? -1 : ATLAS_PAIRS * ATLAS_ROWS - 1 - r;
}
/** The top left corner (px, y down) of a tile. */
export function tileAt(slot: number, side: boolean): { x: number; y: number } {
  return { x: ((slot % ATLAS_PAIRS) * 2 + (side ? 1 : 0)) * FACE_TILE, y: (ATLAS_ROWS - 1 - Math.floor(slot / ATLAS_PAIRS)) * FACE_TILE };
}

/** Lamps shine a little softer on the land than their full colour (the sun is on them as well). */
export const LAMP_SHARE = 0.6;
/** The share of a precious block: brighter than a lamp, and seen by day. */
export const RANK_SHARE: Readonly<Record<string, number>> = { ultra_rare: 0.75, legendary: 1 };

let sheet: HTMLImageElement | null = null;
let failed = false;
const waiting: (() => void)[] = [];
const settle = (): void => { for (const f of waiting.splice(0)) f(); };

let asked = false;
/**
 * Fetches the picture, once. It is 1.7 MB, more than all code of the game, so it does not load with the code (27 Dec): the first block face
 * that is drawn asks for it (onFaceSheet), and otherwise createNextPlace() (game/lazyCode.ts) does, with the code of your land.
 */
export function loadFaceSheet(): void {
  if (asked || typeof Image === 'undefined' || typeof document === 'undefined') return;
  asked = true;
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => { sheet = img; settle(); };
  img.onerror = () => { failed = true; settle(); };
  img.src = new URL('../../assets/blocks/faces.webp', import.meta.url).href;
}

/** The picture, or null while it loads, when it failed, or when nobody asked for it yet: who gets null calls onFaceSheet(). */
export const faceSheet = (): HTMLImageElement | null => sheet;
export const faceSheetFailed = (): boolean => failed;
/** Calls back once the picture is there (or failed): at once when that is already so. */
export function onFaceSheet(f: () => void): void {
  if (sheet || failed) f();
  else {
    waiting.push(f);
    loadFaceSheet();
  }
}
