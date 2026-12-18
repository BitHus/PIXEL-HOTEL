// D16 BLOCK SHAPES: the meshes of the fence, slab and window pane (stairs: stairGeo.ts). Each shape is a few boxes in a block-centred frame
// (y from -BLOCK_H / 2 to + BLOCK_H / 2, as the cube and the stairs), built for facing 0 (a fence or pane runs east-west, along x);
// blocks3d.ts turns each instance by stairYaw(facing) (facing 1 = a quarter turn = north-south). The boxes are merged into ONE geometry
// whose faces are grouped by material index (0..5 as in BoxGeometry: +x, -x, +y top, -y, +z, -z), so a shape costs the same draw calls
// as a cube (6 groups) and the block look's side / top materials (bevel, ramp shading, glass) apply unchanged.
import * as THREE from 'three';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';

export type ShapeKind = 'trellis' | 'fence' | 'slab' | 'pane' | 'post';

export interface ShapeBox {
  cx: number;
  cy: number;
  cz: number;
  sx: number;
  sy: number;
  sz: number;
}

/** Fence post width, rail height and rail depth (world units), and the pane's thickness. */
export const FENCE_POST = 0.16;
export const FENCE_RAIL_H = 0.12;
export const FENCE_RAIL_D = 0.08;
export const PANE_D = 0.12;
/** SPLICE TREE S4: the post's square side (a pillar in the middle of the cell, full height). */
export const POST_W = 0.44;

/** The boxes of a shape (pure numbers, tested). `grow` widens every box (the crack overlay and the ghost sit just outside). */
export function shapeBoxes(kind: ShapeKind, w = BLOCK_W, h = BLOCK_H): ShapeBox[] {
  if (kind === 'slab') return [{ cx: 0, cy: -h / 4, cz: 0, sx: w, sy: h / 2, sz: w }];
  if (kind === 'pane') return [{ cx: 0, cy: 0, cz: 0, sx: w, sy: h, sz: PANE_D }];
  if (kind === 'post') return [{ cx: 0, cy: 0, cz: 0, sx: POST_W, sy: h, sz: POST_W }];
  // fence: two posts near the ends and two rails across the whole cell (neighbour fences meet rail to rail)
  if (kind === 'trellis') {
    const posts = shapeBoxes('fence', w, h).slice(0, 2);
    return [...posts,
      { cx: 0, cy: h * 0.17, cz: 0, sx: w, sy: h * 0.62, sz: FENCE_POST + 0.04 },
      { cx: 0, cy: -h * 0.29, cz: 0, sx: w, sy: FENCE_RAIL_H, sz: FENCE_RAIL_D },
    ];
  }
  const px = w / 2 - FENCE_POST / 2 - 0.06;
  return [
    { cx: -px, cy: -0.04 * h, cz: 0, sx: FENCE_POST, sy: h * 0.92, sz: FENCE_POST },
    { cx: px, cy: -0.04 * h, cz: 0, sx: FENCE_POST, sy: h * 0.92, sz: FENCE_POST },
    { cx: 0, cy: h * 0.2, cz: 0, sx: w, sy: FENCE_RAIL_H, sz: FENCE_RAIL_D },
    { cx: 0, cy: -h * 0.18, cz: 0, sx: w, sy: FENCE_RAIL_H, sz: FENCE_RAIL_D },
  ];
}

/** Merges boxes into one indexed geometry with ONE group per material index (0..5), so it draws like a cube. */
export function mergeBoxes(boxes: readonly ShapeBox[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const byMat: number[][] = [[], [], [], [], [], []];
  for (const s of boxes) {
    const box = new THREE.BoxGeometry(s.sx, s.sy, s.sz).translate(s.cx, s.cy, s.cz);
    const base = pos.length / 3;
    pos.push(...(box.getAttribute('position').array as Float32Array));
    nor.push(...(box.getAttribute('normal').array as Float32Array));
    uv.push(...(box.getAttribute('uv').array as Float32Array));
    const idx = box.getIndex()!.array;
    for (const g of box.groups) for (let k = g.start; k < g.start + g.count; k++) byMat[g.materialIndex ?? 0]!.push(idx[k]! + base);
    box.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const index: number[] = [];
  byMat.forEach((list, mat) => {
    if (!list.length) return;
    geo.addGroup(index.length, list.length, mat);
    index.push(...list);
  });
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}

const cache = new Map<string, THREE.BufferGeometry>();

/** The shared geometry of a shape (cached per shape and grow). */
export function shapeGeometry(kind: ShapeKind, grow = 0): THREE.BufferGeometry {
  const key = `${kind}:${grow}`;
  let g = cache.get(key);
  if (!g) {
    g = mergeBoxes(shapeBoxes(kind, BLOCK_W + grow, BLOCK_H + grow).map((b) => ({ ...b, sx: b.sx + (b.sx < BLOCK_W ? grow : 0), sz: b.sz + (b.sz < BLOCK_W ? grow : 0) })));
    cache.set(key, g);
  }
  return g;
}
