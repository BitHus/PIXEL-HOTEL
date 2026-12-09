// Floor and wall styles (placeholder art, step 7) as PixiJS textures for the 2D room. The painting itself is stylePaint.ts (PixiJS-free,
// AD2); a sprite PNG (sprites/floors|walls/<id>.png) wins over the code art. The 'bare' styles stay plain and dull on purpose (bareStyles.ts).

import { Texture } from 'pixi.js';
import { floorCanvas, wallCanvas } from './stylePaint.ts';
import { spriteTexture } from './spriteStore.ts';

export { stylePreviewUrl } from './stylePaint.ts';

const floorCache = new Map<string, Texture>();
const wallCache = new Map<string, Texture>();

/** The seamless floor texture of a style (unknown styles look bare). */
export function floorTexture(id: string): Texture {
  const png = spriteTexture('floors', id); // sprites/floors/<id>.png (64x64, seamless) wins over the code texture
  if (png) return png;
  let t = floorCache.get(id);
  if (!t) {
    t = Texture.from(floorCanvas(id));
    floorCache.set(id, t);
  }
  return t;
}

/** A piece of the wall band of a style, repeating sideways, with the dark edge at the bottom. */
export function wallTexture(id: string): Texture {
  const png = spriteTexture('walls', id); // sprites/walls/<id>.png (64x64, repeats sideways, has its own foot outline)
  if (png) return png;
  let t = wallCache.get(id);
  if (!t) {
    t = Texture.from(wallCanvas(id));
    wallCache.set(id, t);
  }
  return t;
}
