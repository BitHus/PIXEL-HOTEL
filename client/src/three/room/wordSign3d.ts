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

/** The right column of buttons on the screen (CSS px), looked up at most once a second. */
let column: { at: number; box: { left: number; top: number; bottom: number } | null } = { at: -Infinity, box: null };
function buttonColumn(): typeof column.box {
  const now = performance.now();
  if (now - column.at > 1000) {
    const r = document.querySelector('.hud3d-col:not(.run3d-corner)')?.getBoundingClientRect();
    column = { at: now, box: r && r.width > 0 && r.left > innerWidth / 2 ? { left: r.left, top: r.top, bottom: r.bottom } : null };
  }
  return column.box;
}

/** Pure (playtest 24 Dec: 'Your room' hung under the world button): how far a board (its middle and size, CSS px) moves left to stay clear of the
 *  button column, at most its own width. Past that its door is under the buttons itself. */
export function clearOfColumn(b: { x: number; y: number; w: number; h: number }, col: { left: number; top: number; bottom: number } | null): number {
  if (!col || b.y + b.h / 2 < col.top || b.y - b.h / 2 > col.bottom) return 0;
  return Math.min(b.w, Math.max(0, b.x + b.w / 2 + 6 - col.left));
}

const mid = new THREE.Vector3();

/** A board `width` units wide that turns to the camera, so its words read from every side (flat on a wall they were 30 px of slant on a
 * phone). Hang it clear of the wall (half its width). Never a tap target of its own. Null where nothing can be drawn. */
export function wordSign(words: string, width = 1.9): THREE.Sprite | null {
  const mat = material(words);
  if (!mat) return null;
  const s = new THREE.Sprite(mat);
  s.name = 'wordSign';
  s.scale.set(width, (width * H) / W, 1);
  s.raycast = () => {};
  s.onBeforeRender = (_r, _s, camera) => {
    mid.setFromMatrixPosition(s.matrixWorld).project(camera);
    const w = (s.scale.x * camera.projectionMatrix.elements[0]! * innerWidth) / 2;
    const box = { x: ((mid.x + 1) / 2) * innerWidth, y: ((1 - mid.y) / 2) * innerHeight, w, h: (w * H) / W };
    const off = clearOfColumn(box, buttonColumn()) / w;
    s.center.x = 0.5 + off;
    // Moved along the screen it would cut into the wall's timbers: pulled toward the camera by as much (depth units of a 24 bit buffer).
    const cam = camera as THREE.OrthographicCamera;
    mat.polygonOffset = off > 0;
    mat.polygonOffsetUnits = (-(off * s.scale.x + 0.3) / (cam.far - cam.near)) * 2 ** 24;
  };
  return s;
}
