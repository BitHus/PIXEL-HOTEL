// AD2 SMALLER FIRST START (audit 9 Dec): the PixiJS-free door to the 2D sprite store (spriteStore.ts). HTML helpers (ui/itemIcon.ts,
// render/stylePaint.ts) ask here for a sprite's URL or picture; the 2D page's spriteStore.ts registers itself on import. The 3D page never
// loads the 2D sprite store, so there every answer is null (as before) and PixiJS stays out of its start bundle.

/** A part of a loaded sprite picture (an atlas frame or the whole file). */
export interface SpriteImage {
  src: CanvasImageSource;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpriteLookup {
  url(kind: string, id: string, variant?: string): string | null;
  image(kind: string, id: string, variant?: string): SpriteImage | null;
}

let lookup: SpriteLookup | null = null;

/** spriteStore.ts calls this once when it loads. */
export function setSpriteLookup(l: SpriteLookup): void {
  lookup = l;
}

/** The URL of a loaded sprite file for an <img>, or null (always null when no sprite store is loaded). */
export function spriteUrlOf(kind: string, id: string, variant = ''): string | null {
  return lookup?.url(kind, id, variant) ?? null;
}

/** The picture of a loaded sprite (for a canvas copy), or null. */
export function spriteImageOf(kind: string, id: string, variant = ''): SpriteImage | null {
  return lookup?.image(kind, id, variant) ?? null;
}
