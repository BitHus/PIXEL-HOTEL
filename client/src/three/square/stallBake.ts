// THE STALL'S BAKE (24 Dec): one open stall as ONE vertex-coloured mesh, without the triangles no camera ever sees (the back of a post in a wall,
// the board under a crate). Which ones those are is measured once with the game's own camera tilt, all round, with the roof on and off
// (e2e/tools/stall-alone.mjs --hidden writes stallHidden.json); so a stall may be built from whole solid pieces and still be cheap on a phone.
// After a change to a stall's model: run that tool again (stallTris.test.ts says so). Out of date = nothing is dropped, never a hole.
import * as THREE from 'three';
import type { StallId } from '@pixel-hotel/shared';
import { bake, bakeHide, type Baked, freeTemplate, joinBaked } from './squareBake.ts';
import hidden from './stallHidden.json';
import { buildStallBody, buildStallTop, stallRoof } from './stallModels3d.ts';

interface Seen { n: number; sum: number; bits: string }
const SEEN = hidden as Readonly<Partial<Record<StallId, Seen>>>;

/** A number that changes when any corner of the mesh moves (whole hundredths, so no engine rounds it differently). */
export function shapeSum(g: THREE.BufferGeometry, tris: number): number {
  const p = g.getAttribute('position').array;
  let h = 0;
  for (let i = 0; i < tris * 9; i++) h = (Math.imul(h, 31) + Math.floor(p[i]! * 20 + 0.503)) | 0;
  return h;
}

/** `bits`: four triangles a hex digit, 1 = seen. */
export const isSeen = (bits: string, i: number): boolean => ((parseInt(bits[i >> 2] ?? 'f', 16) >> (i & 3)) & 1) === 1;

export interface BakedStall extends Baked {
  /** The solid triangles of everything under the roof (they come first). */
  bodyTris: number;
  /** The triangles of the whole stall before any was dropped (without snow). */
  allTris: number;
  /** The measured list fits this model. */
  fresh: boolean;
}

/** Bakes an open stall, with its rim of snow in Midwinter; `whole` keeps every triangle (the measuring tool). */
export function bakeStall(id: StallId, snow = false, whole = false): BakedStall {
  const body = new THREE.Group();
  buildStallBody(body, id);
  bakeHide(body, 'down'); // no underside of a stall is ever seen (bakedSolid casts its shadow from the tops)
  const b0 = bake(body);
  freeTemplate(body);
  const top = new THREE.Group();
  buildStallTop(top, id);
  const mark = new THREE.Group();
  if (snow) stallRoof(id, true).snow(mark);
  bakeHide(top, 'down');
  bakeHide(mark, 'down');
  const b1 = bake(top);
  const b2 = bake(mark);
  freeTemplate(top);
  freeTemplate(mark);
  const count = (g: THREE.BufferGeometry | null): number => (g ? g.getAttribute('position').count / 3 : 0);
  const bodyTris = count(b0.solid);
  const allTris = bodyTris + count(b1.solid);
  let solid = join([b0.solid, b1.solid, b2.solid]);
  const seen = SEEN[id];
  const fresh = !!solid && !!seen && seen.n === allTris && seen.sum === shapeSum(solid, allTris);
  if (solid && seen && fresh && !whole) solid = keep(solid, (i) => i >= allTris || isSeen(seen.bits, i));
  return { solid, glow: join([b0.glow, b1.glow, b2.glow]), bodyTris, allTris, fresh };
}

const join = (list: readonly (THREE.BufferGeometry | null)[]): THREE.BufferGeometry | null => joinBaked(list.filter((g): g is THREE.BufferGeometry => g !== null));

/** Only the triangles that pass. */
function keep(g: THREE.BufferGeometry, ok: (tri: number) => boolean): THREE.BufferGeometry {
  const n = g.getAttribute('position').count / 3;
  const list = Array.from({ length: n }, (_, i) => i).filter(ok);
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const k = a.itemSize * 3;
    const to = new Float32Array(list.length * k);
    list.forEach((t, j) => to.set((a.array as Float32Array).subarray(t * k, t * k + k), j * k));
    out.setAttribute(name, new THREE.BufferAttribute(to, a.itemSize));
  }
  g.dispose();
  return out;
}
