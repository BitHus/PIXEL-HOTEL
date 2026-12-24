import * as THREE from 'three';
import type { FurnitureItem } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { U } from '../kit.ts';
import { craftFinish, TONE, type Tone } from '../models/craft.ts';

type Piece = Pick<FurnitureItem, 'typeId' | 'uid' | 'facing' | 'rot' | 'x' | 'y'>;
const vertical = (p: Piece) => p.facing === 'left' || p.facing === 'right';
const along = (p: Piece) => vertical(p) ? p.y : p.x;
const across = (p: Piece) => vertical(p) ? p.x : p.y;

/** The longest straight run. Its place stays stable during a move or fade. */
function mainRun(items: readonly Piece[]): Piece[] {
  const bars = items.filter(p => p.typeId === 'bar' && !p.rot)
    .sort((a, b) => YAW[a.facing] - YAW[b.facing] || across(a) - across(b) || along(a) - along(b));
  let best: Piece[] = [];
  let run: Piece[] = [];
  for (const p of bars) {
    const prev = run.at(-1);
    if (!prev || prev.facing !== p.facing || across(p) !== across(prev) || along(p) - along(prev) !== U) run = [];
    run.push(p);
    if (run.length > best.length) best = run;
  }
  return best;
}

/** A flat painted plate, one shape per shade: it shares the bar's own vertex-colour materials (no extra draw call). */
const plates = new Map<Tone, THREE.BufferGeometry>();
function plate(tone: Tone): THREE.BufferGeometry {
  let g = plates.get(tone);
  if (!g) {
    g = new THREE.PlaneGeometry(1, 1);
    const c = new THREE.Color(TONE[tone]);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => [c.r, c.g, c.b]).flat(), 3));
    plates.set(tone, g);
  }
  return g;
}

/**
 * The end posts of one long bar: a wooden face with iron caps over the outer iron posts. Only the batch sees these faces.
 * (24 Dec: it was a gilt shield with a tankard; the owner wants no emblems on things.)
 */
export function barFront(items: readonly Piece[], hidden: ReadonlySet<number>, fading: ReadonlySet<number>): THREE.Mesh[] {
  const run = mainRun(items);
  if (run.length < 3 || run.some(p => hidden.has(p.uid) || fading.has(p.uid))) return [];
  const first = run[0]!;
  const last = run[run.length - 1]!;
  const frame = new THREE.Group();
  // One-cell bar anchors are at the bottom centre of the footprint.
  frame.position.set((first.x + last.x) / (2 * U), 0, (first.y + last.y) / (2 * U) - 0.5);
  frame.rotation.y = YAW[first.facing];
  const parts: THREE.Mesh[] = [];
  const panel = (tone: Tone, x: number, y: number, w: number, h: number, z: number) => {
    const part = new THREE.Mesh(plate(tone), craftFinish(tone));
    part.scale.set(w, h, 1);
    part.position.set(x, y, z);
    part.receiveShadow = true;
    frame.add(part);
    parts.push(part);
  };
  const width = run.length - 0.04;
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.05);
    panel('honey', x, 0.6, 0.1, 0.62, 0.453);
    panel('pale', x - s * 0.042, 0.6, 0.016, 0.62, 0.456);
    for (const y of [0.33, 0.8]) panel('petrol', x, y, 0.1, 0.075, 0.459);
    for (const y of [0.33, 0.8]) panel('brass', x, y, 0.036, 0.036, 0.463);
  }
  frame.updateMatrixWorld();
  return parts;
}
