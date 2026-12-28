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

/** Only the closest ripe plant in reach shows its yield label (play test 28 Dec: the labels of a row of crops lay over each other). */
export function focusRipe(views: Iterable<{ tag: THREE.Object3D | null; root: THREE.Group }>, x: number, z: number, y?: number): void {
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
  if (nearest) nearest.visible = true;
}

/** Where the tag floats above the plant's foot (world units). */
export const RIPE_TAG_Y = 1.15;
const TAG_H = 0.32; // 24 Dec: 0.2 was too small to read at 360 px
const PX = 32;

const mats = new Map<string, { mat: THREE.SpriteMaterial; aspect: number }>();

function tagMaterial(text: string): { mat: THREE.SpriteMaterial; aspect: number } {
  let m = mats.get(text);
  if (m) return m;
  const w = Math.max(PX * 2, text.length * 15 + 12);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = PX;
  const g = canvas.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = false;
    g.fillStyle = 'rgba(32,24,20,0.92)';
    g.fillRect(1, 1, w - 2, PX - 2);
    g.fillStyle = '#feae34';
    g.font = "24px 'Pixelify Sans', monospace";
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
