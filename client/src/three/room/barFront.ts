import * as THREE from 'three';
import type { FurnitureItem, PaletteName } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { mat, U } from '../kit.ts';

type Piece = Pick<FurnitureItem, 'typeId' | 'uid' | 'facing' | 'rot' | 'x' | 'y'>;
const vertical = (p: Piece) => p.facing === 'left' || p.facing === 'right';
const along = (p: Piece) => vertical(p) ? p.y : p.x;
const across = (p: Piece) => vertical(p) ? p.x : p.y;

/** A single crest on the longest straight run. Keep its position stable during a move or fade. */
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

const face = new THREE.PlaneGeometry(1, 1);

/** Flat brass inlay between the chunky model's panels (z .45) and its foot rail. Only the batch sees these faces. */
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
  const panel = (color: PaletteName, x: number, y: number, w: number, h: number, z: number) => {
    const part = new THREE.Mesh(face, mat(color));
    part.scale.set(w, h, 1);
    part.position.set(x, y, z);
    part.receiveShadow = true;
    frame.add(part);
    parts.push(part);
  };

  const width = run.length - 0.06;
  panel('walnut', 0, 0.855, width, 0.12, 0.455);
  panel('gold', 0, 0.865, width, 0.05, 0.459);
  panel('gold', 0, 0.31, width, 0.045, 0.459);
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.09);
    panel('walnut', x, 0.6, 0.18, 0.64, 0.462);
    panel('gold', x, 0.6, 0.115, 0.62, 0.466);
    for (const y of [0.39, 0.8]) panel('butter', x, y, 0.07, 0.065, 0.47);
  }

  // Stepped shield, broad shoulders with two square studs, tapering to the foot rail.
  panel('gold', 0, 0.66, 1.44, 0.52, 0.466);
  panel('gold', 0, 0.36, 1.03, 0.08, 0.466);
  panel('gold', 0, 0.3, 0.52, 0.04, 0.466);
  panel('outline', 0, 0.66, 1.33, 0.42, 0.47);
  panel('outline', 0, 0.41, 0.92, 0.08, 0.47);
  panel('outline', 0, 0.35, 0.41, 0.04, 0.47);
  for (const x of [-0.52, 0.52]) {
    panel('gold', x, 0.66, 0.11, 0.11, 0.474);
    panel('butter', x, 0.68, 0.055, 0.05, 0.478);
  }

  // Tankard handle, amber body, stave highlight and a stepped head of foam.
  panel('gold', 0.2, 0.605, 0.23, 0.21, 0.474);
  panel('outline', 0.2, 0.605, 0.105, 0.095, 0.478);
  panel('gold', -0.07, 0.595, 0.39, 0.31, 0.482);
  panel('butter', -0.18, 0.595, 0.07, 0.26, 0.486);
  panel('butter', -0.07, 0.455, 0.43, 0.055, 0.49);
  panel('cream', -0.07, 0.745, 0.45, 0.09, 0.49);
  panel('white', -0.105, 0.81, 0.22, 0.045, 0.49);
  panel('cream', 0.02, 0.67, 0.075, 0.07, 0.49);
  frame.updateMatrixWorld();
  return parts;
}
