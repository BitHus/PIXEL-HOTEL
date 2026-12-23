// WORD SIGNS (first hour 23 Dec): a small oak board with one or two words, for a door that is taken for another one. One draw call each; the textures are shared by every rebuild of a room.
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type PaletteName } from '@pixel-hotel/shared';

const W = 192;
const H = 56;
const pal = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;
const cache = new Map<string, THREE.SpriteMaterial>();

function paint(g: CanvasRenderingContext2D, words: string): void {
  g.fillStyle = pal('oak');
  g.fillRect(0, 0, W, H);
  g.fillStyle = pal('walnut');
  g.fillRect(5, 5, W - 10, H - 10);
  const font = getComputedStyle(document.body).getPropertyValue('--font').trim() || 'monospace';
  g.font = `bold 34px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = pal('ink');
  g.fillText(words, W / 2 + 2, H / 2 + 3, W - 24);
  g.fillStyle = pal('cream');
  g.fillText(words, W / 2, H / 2 + 1, W - 24);
}

function material(words: string): THREE.SpriteMaterial | null {
  const had = cache.get(words);
  if (had) return had;
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return null; // unit tests without a page
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return null;
  paint(g, words);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // The game's font may arrive after the first room: paint once more with it.
  void document.fonts?.ready.then(() => {
    paint(g, words);
    map.needsUpdate = true;
  });
  const m = new THREE.SpriteMaterial({ map });
  cache.set(words, m);
  return m;
}

/** A board `width` units wide that turns to the camera, so its words read from every side (flat on a wall they were 30 px of slant on a
 * phone). Hang it clear of the wall (half its width). Never a tap target of its own. Null where nothing can be drawn. */
export function wordSign(words: string, width = 1.9): THREE.Sprite | null {
  const mat = material(words);
  if (!mat) return null;
  const s = new THREE.Sprite(mat);
  s.scale.set(width, (width * H) / W, 1);
  s.raycast = () => {};
  return s;
}
