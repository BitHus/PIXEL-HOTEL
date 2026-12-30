// DOORS 30 DEC (owner: "the doors on the tavern's walls are not all equally beautiful yet"; sheets herberg-zaal and castledoors-06): one kit of parts
// for every door of the house, so they are one family and each keeps its own shape. The old doors were loose square blocks in a ring with gaps
// between them, planks that stopped where the arch began and square studs. Here a stone is a real wedge that touches the next one, a plank runs up
// under the curve, a strap tapers to a point and turns on a knuckle, a stud is round.
// Code, not Blender: flat boards, wedges and straps are a few numbers each and fold into the room's one batch (no draw call).
// Local frame of every part: x across the doorway, y up, +z into the room, the wall's face at z 0.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mat } from '../../kit.ts';
import { archTop } from './shellKit.ts';
import { GRAIN, IRON, IRON_LIT, tone } from './tones.ts';

type Colour = PaletteName | THREE.Material;
type Pt = readonly [x: number, y: number];

/** Door oak: three boards of one tree, browner than the wall's timber (candlelight adds the red). */
export const DOOR_OAK = [tone('#7f5c43', GRAIN), tone('#936d4e', GRAIN), tone('#6e4e39', GRAIN)] as const;
/** The home door's old blue-green paint: the window shutters' own, some steps lighter (at night the plain one read as a black hole). */
export const DOOR_PAINT = [tone('#5d878a', GRAIN), tone('#6a9696', GRAIN), tone('#52797e', GRAIN)] as const;
/** The frame's stones: three close greys (light and dark in turn read as a checkerboard). */
export const DOOR_STONE = [tone('#a3a2a0'), tone('#8f8f91'), tone('#99989a')] as const;
/** The cellar's red ring. */
export const DOOR_BRICK = [tone('#94503f'), tone('#a65f4a'), tone('#864636')] as const;

/** The curve over a doorway: a circle through both springing points. A half circle: r = half the width, cy = the springing height. */
export interface DoorArc {
  r: number;
  cy: number;
  /** Half the angle the curve spans from its crown (a half circle: PI / 2). */
  half: number;
}

/** Half width `a`, springing at `H`, rising `rise` above it (rise = a: a half circle). Pure. */
export function doorArc(a: number, H: number, rise = a): DoorArc {
  const r = (a * a + rise * rise) / (2 * rise);
  return { r, cy: H + rise - r, half: rise >= a ? Math.PI / 2 : Math.asin(a / r) };
}

/** The curve's height above x (x may reach a little past the springing: the edge's own height). Pure. */
export function arcTop(arc: DoorArc, x: number): number {
  return arc.cy + Math.sqrt(Math.max(0, arc.r * arc.r - x * x));
}

/** The outline `pts` (convex, counter-clockwise) with every edge moved `b` inward. Pure. */
export function inset(pts: readonly Pt[], b: number): Pt[] {
  const n = pts.length;
  return pts.map((p, i) => {
    const [a, c] = [pts[(i + n - 1) % n]!, pts[(i + 1) % n]!];
    const [l1, l2] = [Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(c[0] - p[0], c[1] - p[1])];
    const n1: Pt = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1];
    const n2: Pt = [-(c[1] - p[1]) / l2, (c[0] - p[0]) / l2];
    const k = b / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
  });
}

/** Only what stands out of the wall throws a shadow (jambs, ring): a strap's own is under a pixel and costs its triangles twice. */
const casts = (m: THREE.Mesh): void => void (m.castShadow = true);

/** A flat piece standing against the wall: the convex outline `pts` (counter-clockwise), its back at z, `d` thick, its front edge cut off by `b`. No back face. */
export function plate(p: THREE.Object3D, pts: readonly Pt[], d: number, c: Colour, z: number, b = 0.018): THREE.Mesh {
  const n = pts.length;
  const top = inset(pts, b);
  const v: number[] = [];
  const quad = (a: Pt, az: number, c1: Pt, cz: number, e: Pt, ez: number, f: Pt, fz: number): void =>
    void v.push(a[0], a[1], az, c1[0], c1[1], cz, e[0], e[1], ez, a[0], a[1], az, e[0], e[1], ez, f[0], f[1], fz);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    quad(pts[i]!, z, pts[j]!, z, pts[j]!, z + d - b, pts[i]!, z + d - b);
    quad(pts[i]!, z + d - b, pts[j]!, z + d - b, top[j]!, z + d, top[i]!, z + d);
    if (i > 0 && i < n - 1) v.push(top[0]![0], top[0]![1], z + d, top[i]![0], top[i]![1], z + d, top[j]![0], top[j]![1], z + d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, typeof c === 'string' ? mat(c) : c);
  m.receiveShadow = true;
  p.add(m);
  return m;
}

/** A plate with four straight sides: middle x, bottom y. */
export function board(p: THREE.Object3D, w: number, h: number, d: number, c: Colour, x: number, y: number, z: number, b = 0.018): THREE.Mesh {
  return plate(p, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], d, c, z, b);
}

/** Wedge stones along the curve, each touching the next; the keystone is taller and stands out. */
export function stoneRing(g: THREE.Group, arc: DoorArc, o: { n: number; t: number; d: number; z?: number; stones?: readonly Colour[] }): void {
  const stones = o.stones ?? DOOR_STONE;
  const step = (2 * arc.half) / o.n;
  const at = (a: number, r: number): Pt => [Math.sin(a) * r, arc.cy + Math.cos(a) * r];
  for (let i = 0; i < o.n; i++) {
    const [a0, a1] = [arc.half - step * i, arc.half - step * (i + 1)];
    const key = i === (o.n - 1) / 2;
    const out = arc.r + o.t * (key ? 1.22 : i % 2 ? 1 : 0.93);
    // A low curve's first and last stone stand level on the jambs, as broad as they are.
    const [H, foot] = [arc.cy + Math.cos(arc.half) * arc.r, Math.sin(arc.half) * arc.r + o.t];
    const low = arc.half < Math.PI / 2 - 0.01;
    const lo: Pt = low && i === 0 ? [foot, H] : at(a0, out);
    const hi: Pt = low && i === o.n - 1 ? [-foot, H] : at(a1, out);
    casts(plate(g, [at(a0, arc.r), lo, hi, at(a1, arc.r)], o.d * (key ? 1.14 : i % 2 ? 1 : 0.94), stones[(i * 2) % 3]!, o.z ?? -0.02, 0.026));
  }
}

/** The jambs under the ring: stones of two widths from the floor to H, a broad foot. */
export function stoneJambs(g: THREE.Group, a: number, H: number, o: { t: number; d: number; z?: number; foot?: number; stones?: readonly Colour[] }): void {
  const stones = o.stones ?? DOOR_STONE;
  const foot = o.foot ?? 0.05;
  const n = Math.max(3, Math.round(H / 0.33));
  const h = H / n;
  for (const s of [-1, 1])
    for (let k = 0; k < n; k++) {
      const w = o.t + (k === 0 ? foot : k % 2 ? -0.02 : 0.03);
      casts(board(g, w, h, o.d + (k === 0 ? 0.03 : k % 2 ? -0.012 : 0), stones[(k + (s > 0 ? 1 : 0)) % 3]!, s * (a + w / 2), k * h, o.z ?? -0.02, 0.026));
    }
}

/** The leaf (or two): boards that run up under the curve, a dark back in the seams. `a` = half its width. */
export function plankLeaf(g: THREE.Group, arc: DoorArc, a: number, o: { n: number; wood?: readonly Colour[]; z?: number; two?: boolean; y0?: number }): void {
  const wood = o.wood ?? DOOR_OAK;
  const [z, y0] = [o.z ?? 0.03, o.y0 ?? 0.02];
  const H = arcTop(arc, a);
  const back = new THREE.Group();
  g.add(back);
  board(back, 2 * a, H, 0.02, 'outline', 0, 0, z - 0.005, 0.002);
  const crown = archTop(back, a, 0.02, 'outline', 0, H, z + 0.005, 14);
  crown.castShadow = false;
  crown.scale.z = (arc.cy + arc.r - H) / a;
  const pw = (2 * a) / o.n;
  for (let i = 0; i < o.n; i++) {
    const [x0, x1] = [-a + pw * i + 0.007, -a + pw * (i + 1) - 0.007 - (o.two && i === o.n / 2 - 1 ? 0.012 : 0)];
    const mid = (x0 + x1) / 2;
    plate(g, [[x0, y0], [x1, y0], [x1, arcTop(arc, x1) - 0.005], [mid, arcTop(arc, mid) - 0.005], [x0, arcTop(arc, x0) - 0.005]], 0.045 + (i % 3 === 1 ? 0.006 : 0), wood[[0, 1, 2, 0, 2, 1, 0][i % 7]!]!, z, 0.012);
  }
}

/** A round nail head (a flat cone: six triangles; there are dozens). */
export function stud(g: THREE.Object3D, x: number, y: number, z: number, c: Colour = IRON_LIT, r = 0.03, sides = 7): void {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, Math.min(0.026, r * 0.8), sides, 1, true), typeof c === 'string' ? mat(c) : c);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z + Math.min(0.026, r * 0.8) / 2);
  g.add(m);
}

/** A strap hinge: a knuckle at the jamb (x), an iron band of length `len` toward `dir`, tapering to a point, with round studs. */
export function strap(g: THREE.Object3D, x: number, y: number, dir: 1 | -1, len: number, o: { z?: number; h?: number; studs?: number } = {}): void {
  const [z, h] = [o.z ?? 0.08, (o.h ?? 0.11) / 2];
  const pts: Pt[] = [[0, -h], [len - 0.11, -h * 0.72], [len, 0], [len - 0.11, h * 0.72], [0, h]];
  plate(g, dir > 0 ? pts.map(([a, b]) => [x + a, y + b] as const) : pts.map(([a, b]) => [x - a, y + b] as const).reverse(), 0.026, IRON, z, 0.009);
  const n = o.studs ?? 3;
  for (let i = 0; i < n; i++) stud(g, x + dir * (0.13 + (i * (len - 0.3)) / Math.max(1, n - 1)), y, z + 0.026);
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, h * 2 + 0.06, 6), IRON);
  k.position.set(x + dir * 0.02, y, z + 0.025);
  g.add(k);
}

/** A ring pull on a round plate. */
export function ringPull(g: THREE.Object3D, x: number, y: number, z: number, c: Colour = IRON, r = 0.075): void {
  const m = typeof c === 'string' ? mat(c) : c;
  stud(g, x, y, z, m, 0.066, 8);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 4, 10), m);
  ring.position.set(x, y - r * 0.85, z + 0.036);
  ring.rotation.x = -0.12;
  g.add(ring);
}

/** A round hoop lying against the door. */
export function hoop(g: THREE.Object3D, r: number, t: number, c: Colour, x: number, y: number, z: number, sides = 18): void {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 3, sides, Math.PI * 2), typeof c === 'string' ? mat(c) : c);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  g.add(m);
}

/** A key on a nail (bow, shank, bit): someone lives or works behind this door. */
export function hungKey(g: THREE.Object3D, x: number, y: number, z: number): void {
  stud(g, x, y, z, IRON, 0.022);
  hoop(g, 0.045, 0.013, 'gold', x, y - 0.045, z + 0.018, 10);
  board(g, 0.026, 0.15, 0.022, 'gold', x, y - 0.235, z + 0.006, 0.005);
  board(g, 0.055, 0.032, 0.02, 'gold', x + 0.03, y - 0.235, z + 0.006, 0.005);
  board(g, 0.042, 0.026, 0.02, 'gold', x + 0.025, y - 0.185, z + 0.006, 0.005);
}
