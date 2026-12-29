// STREET PIECES (24 Dec, owner sheet street-sheet): the shapes the town, the park and the woodland roads share, so a bench or a signpost looks the
// same wherever you walk: heavy brown timber with a cut top, grey fieldstone feet, dark iron bands. Cheap on purpose (they are baked and
// repeated): only faces somebody can see. Clean brown wood, stone grey and iron: the hour's light adds the warmth. Looks only.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { boxFaces, cone, plate, shell, tint, tube, type Tone } from './townPieces3d.ts';
import { tileTone } from './roofTone.ts';
import { gableSnow, pillow } from './snowCap3d.ts';

type P = THREE.Object3D;

/** A palette mix with part of its blue taken out: true stone grey and iron grey (`k` 1 = no colour at all). One material per tone. */
function grey(a: PaletteName, b: PaletteName, t: number, k: number): THREE.MeshStandardMaterial {
  const m = (tint(a, b, t) as THREE.MeshStandardMaterial).clone();
  const l = m.color.r * 0.3 + m.color.g * 0.59 + m.color.b * 0.11;
  m.color.lerp(new THREE.Color(l, l, l), k);
  return m;
}

export const WOOD = tint('walnut', 'gold', 0.24);
export const WOOD_DARK = tint('walnut', 'outline', 0.35);
export const WOOD_LIGHT = tint('oak', 'gold', 0.3);
export const STONE = grey('steel', 'slate', 0.3, 0.75);
export const STONE_LIGHT = grey('steel', 'silver', 0.5, 0.75);
export const IRON = grey('slate', 'night', 0.45, 0.9);

const plank = <T extends P>(o: T): T => painted(o, 'planks');
const rock = <T extends P>(o: T): T => painted(o, 'none');

/** A convex outline (x, y; counter-clockwise seen from +z) made `depth` thick round z = 0: 4 n - 4 triangles, closed. */
export function slab(p: P, pts: readonly (readonly [number, number])[], depth: number, tone: Tone, x: number, y: number, z: number): THREE.Mesh {
  const pos: number[] = [];
  const h = depth / 2;
  const n = pts.length;
  for (let i = 1; i + 1 < n; i++) {
    const [a, b, c] = [pts[0]!, pts[i]!, pts[i + 1]!];
    pos.push(a[0], a[1], h, b[0], b[1], h, c[0], c[1], h, a[0], a[1], -h, c[0], c[1], -h, b[0], b[1], -h);
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [pts[i]!, pts[(i + 1) % n]!];
    pos.push(a[0], a[1], h, a[0], a[1], -h, b[0], b[1], -h, a[0], a[1], h, b[0], b[1], -h, b[0], b[1], h);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, typeof tone === 'string' ? mat(tone) : tone);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  p.add(m);
  return plank(m);
}

/** A squared timber post on a fieldstone foot with a cut (pyramid) top; y 0 = the ground. 28 triangles. */
export function timberPost(p: P, x: number, z: number, h: number, w = 0.15, foot = 0.34): void {
  rock(shell(p, foot, 0.18, foot, STONE, x, 0, z)).rotation.y = 0.12;
  plank(boxFaces(p, w, h - 0.12, w, WOOD, x, 0.12, z, [0, 1, 4, 5]));
  // A pyramid whose four sides meet the post's four corners.
  plank(cone(p, w * 0.86, 0.12, WOOD_LIGHT, x, h, z, 4));
}

/** An arrow board: its tail at (x, y, z), pointing along local +x before `yaw`. 16 triangles. */
export function arrowBoard(p: P, len: number, h: number, x: number, y: number, z: number, yaw = 0, tone: Tone = WOOD_LIGHT): THREE.Mesh {
  const m = slab(p, [[-0.14, -h / 2], [len - h * 0.6, -h / 2], [len, 0], [len - h * 0.6, h / 2], [-0.14, h / 2]], 0.065, tone, x, y, z);
  m.rotation.y = yaw;
  return m;
}

/** A bench of thick planks: splayed feet, a seat whose top is at `seatY`, a back board with a bowed top between two posts. Its back is at -z. */
export function timberBench(p: P, len: number, seatY: number, snow = false): void {
  plank(boxFaces(p, len, 0.09, 0.44, WOOD_LIGHT, 0, seatY - 0.09, 0.03, [0, 1, 2, 4, 5]));
  if (snow) pillow(p, len - 0.1, 0.42, 0.13, 0, seatY, 0.05, 2);
  const e = len / 2 - 0.2;
  for (const s of [-1, 1]) {
    // The foot is wider on the ground than under the seat; the back post leans a little.
    plank(slab(p, [[-0.24, 0], [0.24, 0], [0.17, seatY - 0.08], [-0.17, seatY - 0.08]], 0.12, WOOD, s * e, 0, 0.02)).rotation.y = Math.PI / 2;
    const post = plank(shell(p, 0.11, 0.56, 0.08, WOOD, s * e, seatY - 0.06, -0.19));
    post.rotation.x = -0.1;
  }
  const w = len / 2 - 0.06;
  const back = slab(p, [[-w, 0], [w, 0], [w, 0.24], [w * 0.45, 0.34], [-w * 0.45, 0.34], [-w, 0.24]], 0.07, WOOD_LIGHT, 0, seatY + 0.12, -0.15);
  back.rotation.x = -0.1;
}

/** Where a street lantern's glass starts (the night pools and the rocking lantern know this height). */
export const LANTERN_Y = 2.1;
/** The iron lantern with its lit glass, hanging or standing with its glass at `y`. 34 triangles. */
export function lanternHead(p: P, x: number, y: number, z: number, glass: THREE.Material): void {
  painted(cone(p, 0.17, 0.06, IRON, x, y - 0.05, z, 4), 'none');
  tube(p, 0.13, 0.1, 0.26, glass, x, y, z, 4);
  painted(cone(p, 0.24, 0.18, IRON, x, y + 0.26, z, 4), 'none');
}

/** A street lantern: a timber post behind the middle of its cell, an arm with a brace, the lantern hanging in the middle. */
export function lanternPost(p: P, x: number, z: number, glass: THREE.Material): void {
  const back = z - 0.3;
  timberPost(p, x, back, 2.66, 0.14, 0.32);
  plank(boxFaces(p, 0.1, 0.1, 0.52, WOOD, x, 2.52, back + 0.24, [0, 1, 2, 3, 4]));
  const brace = plank(boxFaces(p, 0.06, 0.34, 0.06, WOOD, 0, 0, 0, [0, 1, 4, 5]));
  brace.position.set(x, 2.39, back + 0.15);
  brace.rotation.x = 0.75;
  painted(boxFaces(p, 0.035, 0.12, 0.035, IRON, x, LANTERN_Y + 0.38, z, [0, 1, 4, 5]), 'none');
  lanternHead(p, x, LANTERN_Y, z, glass);
}

/** A tiled gable roof along x: two red slabs and a ridge beam, on (x, y, z) = under the ridge. 36 triangles. */
export function tileRoof(p: P, len: number, half: number, pitch: number, x: number, y: number, z: number, snow = false): void {
  const run = half / Math.cos(pitch);
  for (const s of [-1, 1]) {
    const m = painted(boxFaces(p, len, 0.08, run, tileTone('brick'), 0, 0, 0, snow ? [0, 1, 2, s > 0 ? 4 : 5] : [0, 1, 2, 3, 4, 5]), 'tiles');
    m.position.set(x, y - (Math.sin(pitch) * run) / 2, z + (s * half) / 2);
    m.rotation.x = s * pitch;
  }
  if (snow) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    p.add(g);
    gableSnow(g, { len: len + 0.02, run: half, yAt: (u) => y + 0.05 - Math.tan(pitch) * u, seed: 7, small: true, thick: 0.15, lobe: 0.85, tip: 0.94, notch: 0.74 });
  } else plank(boxFaces(p, len + 0.1, 0.1, 0.14, WOOD, x, y - 0.02, z, [0, 1, 2, 3, 4, 5]));
}

/** A round-bellied barrel: staves, a lid, two iron hoops (72 triangles). */
export function bellyBarrel(p: P, x: number, z: number, s: number, tone: Tone): void {
  const r = 0.31; // from 0.3 the bake keeps all eight sides
  const k = (v: number): number => v * s;
  plank(tube(p, k(r), k(r * 0.8), k(0.32), tone, x, 0, z, 8));
  plank(tube(p, k(r * 0.8), k(r), k(0.32), tone, x, k(0.32), z, 8));
  const lid = new THREE.Mesh(new THREE.CircleGeometry(k(r * 0.8), 8, Math.PI / 8).rotateX(-Math.PI / 2), WOOD_LIGHT);
  lid.position.set(x, k(0.637), z);
  lid.receiveShadow = true;
  p.add(plank(lid));
  for (const y of [0.13, 0.45]) painted(tube(p, k(y > 0.3 ? 0.279 : 0.292), k(y > 0.3 ? 0.292 : 0.279), k(0.065), IRON, x, k(y), z, 8), 'none');
}

/** A crate: a dark box in a pale frame with a brace on its front and back. 30 triangles. `y` = its foot. */
export function framedCrate(p: P, x: number, y: number, z: number, w: number, h: number, d: number): void {
  plank(shell(p, w - 0.012, h, d - 0.012, WOOD, x, y, z));
  const t = 0.07;
  for (const [sx, sz, f] of [[-1, -1, [1, 5]], [1, -1, [0, 5]], [-1, 1, [1, 4]], [1, 1, [0, 4]]] as const)
    plank(boxFaces(p, t, h, t, WOOD_LIGHT, x + (sx * (w - t)) / 2, y, z + (sz * (d - t)) / 2, f));
  const turn = Math.atan2(h - 0.04, w - 0.1);
  for (const [dx, dz, yaw, len] of [[0, d / 2, 0, w], [0, -d / 2, Math.PI, w]] as const) {
    const m = plank(plate(p, len * 1.12, t * 0.9, WOOD_LIGHT, 0, 0, 0));
    m.position.set(x + dx * 0.985, y + h / 2, z + dz * 0.985);
    m.rotation.set(0, yaw, turn, 'YXZ');
  }
}
