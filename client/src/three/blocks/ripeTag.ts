// W-B8 RIPE TAG (3D): the small 'Turnip: 2 to 4' over the RIPE plant beside you (what a punch will drop, shared farmRipe.ts ripeCount / ripeCountText).
// Pure part: which plants get a tag and its text. Draw part: ONE depth-tested sprite material per distinct text (canvas texture cache).
// Spliced plants and plants whose item is unknown give no tag (their harvest is one new seed, nothing to promise). No rules here.
import * as THREE from 'three';
import { getMaterialType, ripeCount, ripeCountText, type Plant } from '@pixel-hotel/shared';
import { plantState } from './plantLooks.ts';

/** The tag text for a plant at `now`, or null: only ripe, unspliced plants of a known item show one. */
export function ripeTagText(plant: Plant, now: number): string | null {
  if (plant.with !== undefined || !plantState(plant, now).ripe) return null;
  const rc = ripeCount(plant);
  if (rc.item === null) return null;
  return `${getMaterialType(rc.item).name}: ${ripeCountText(rc)}`; // play test 28 Dec: '2 to 4' did not say of what
}

interface Tagged { tag: THREE.Object3D | null; root: THREE.Group }
/** One yield label at a time (play test 28 Dec: the labels of a row of crops lay over each other): the ripe plant you aim at (the yellow
 *  mark or the finger), else the closest ripe one in reach. */
export function focusRipe(views: Iterable<Tagged>, x: number, z: number, y?: number, aimed?: Tagged | null): THREE.Object3D | null {
  let best = 1.6 ** 2;
  let nearest: THREE.Object3D | null = null;
  for (const v of views) {
    if (!v.tag) continue;
    v.tag.visible = false;
    const p = v.root.position;
    if (y !== undefined && Math.abs(y - p.y) > .6) continue;
    const distance = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (distance < best) {
      best = distance;
      nearest = v.tag;
    }
  }
  const shown = aimed?.tag ?? nearest;
  if (shown) shown.visible = true;
  return shown;
}

/** The same, looked up again only when you move, aim at something else or the plants changed (28 Dec: hundreds of plants, every frame). */
export class RipeFocus {
  /** Set it when plants came, went or ripened. */
  stale = true;
  private shown: THREE.Object3D | null = null;
  private x = 0;
  private z = 0;
  private y: number | undefined;
  private aimed: Tagged | null | undefined;

  update(views: Iterable<Tagged>, x: number, z: number, y?: number, aimed?: Tagged | null): THREE.Object3D | null {
    if (!this.stale && x === this.x && z === this.z && y === this.y && aimed === this.aimed) return this.shown;
    this.stale = false;
    [this.x, this.z, this.y, this.aimed] = [x, z, y, aimed];
    return (this.shown = focusRipe(views, x, z, y, aimed));
  }
}

/** Where the tag floats above the plant's foot (world units). */
export const RIPE_TAG_Y = 1.15;
const TAG_H = 0.32; // 24 Dec: 0.2 was too small to read at 360 px
const PX = 32;

const mats = new Map<string, { mat: THREE.SpriteMaterial; aspect: number }>();

function tagMaterial(text: string): { mat: THREE.SpriteMaterial; aspect: number } {
  let m = mats.get(text);
  if (m) return m;
  const font = "24px 'Pixelify Sans', monospace";
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (g) g.font = font;
  const w = Math.max(PX * 2, Math.ceil(g?.measureText(text).width ?? 0) + 16); // the bar hugs its words
  canvas.width = w;
  canvas.height = PX;
  if (g) {
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(32,24,20,0.92)';
    g.fillRect(1, 1, w - 2, PX - 2);
    g.fillStyle = '#feae34';
    g.font = font; // a new canvas width clears it
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, PX / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  m = { mat: new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false, fog: false }), aspect: w / PX };
  mats.set(text, m);
  return m;
}

/** A tag sprite for this text (materials shared per text). */
export function ripeTagSprite(text: string): THREE.Sprite {
  const { mat, aspect } = tagMaterial(text);
  const s = new THREE.Sprite(mat);
  s.scale.set(TAG_H * aspect, TAG_H, 1);
  s.renderOrder = 15;
  return s;
}
