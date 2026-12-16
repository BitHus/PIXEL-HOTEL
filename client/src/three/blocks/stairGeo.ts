// STYLE slice 7: the STAIRS block mesh. Two steps in one cell: a full-width, full-depth lower step (half a block high) and a half-depth
// upper step on its north half, so it RISES toward -z (north, facing 0); blocks3d.ts turns each instance to its facing (stairYaw).
// Built from two boxes that keep their per-face groups, so the block look's side / top materials (bevel + ramp shading) apply as on a
// full block: groups +x, -x, +y (top), -y, +z, -z = material index 0..5.
import * as THREE from 'three';
import { BLOCK_H, BLOCK_W } from './blockLayout.ts';

/** Match the dock's weave density on the half-depth tread and half-height front faces. */
export function landingGeometry(): THREE.BufferGeometry {
  const geo = stairGeometry();
  const pos = geo.getAttribute('position');
  const normal = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    if (normal.getY(i) > 0) uv.setY(i, 0.5 - pos.getZ(i) / BLOCK_W);
    if (normal.getZ(i) > 0) uv.setY(i, 0.5 + pos.getY(i) / BLOCK_H);
  }
  return geo;
}

/** The two step boxes (centre and size, in a block-centred frame: y from -BLOCK_H / 2 to + BLOCK_H / 2). Pure numbers, tested. */
export function stairSteps(w = BLOCK_W, h = BLOCK_H): { cx: number; cy: number; cz: number; sx: number; sy: number; sz: number }[] {
  return [
    { cx: 0, cy: -h / 4, cz: 0, sx: w, sy: h / 2, sz: w },
    { cx: 0, cy: h / 4, cz: -w / 4, sx: w, sy: h / 2, sz: w / 2 },
  ];
}

/** One indexed geometry from the step boxes, with a group per box face (materialIndex 0..5 as in BoxGeometry). */
export function stairGeometry(grow = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const groups: { start: number; count: number; mat: number }[] = [];
  for (const s of stairSteps(BLOCK_W + grow, BLOCK_H + grow)) {
    const box = new THREE.BoxGeometry(s.sx, s.sy, s.sz).translate(s.cx, s.cy, s.cz);
    const base = pos.length / 3;
    pos.push(...(box.getAttribute('position').array as Float32Array));
    nor.push(...(box.getAttribute('normal').array as Float32Array));
    uv.push(...(box.getAttribute('uv').array as Float32Array));
    const idx = box.getIndex()!.array;
    for (const g of box.groups) {
      groups.push({ start: index.length, count: g.count, mat: g.materialIndex ?? 0 });
      for (let k = g.start; k < g.start + g.count; k++) index.push(idx[k]! + base);
    }
    box.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  for (const g of groups) geo.addGroup(g.start, g.count, g.mat);
  geo.computeBoundingSphere();
  return geo;
}
