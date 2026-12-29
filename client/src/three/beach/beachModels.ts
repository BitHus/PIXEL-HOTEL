// SOUTH BEACH, everything made by hands or washed ashore that stands still: the gate and the town wall, harbour, pier, market, wreck, sea cave,
// keeper's hut and the lighthouse. Plain meshes in template groups that beachScene3d.ts bakes per part of the shore (squareBake.ts), so none of
// it costs a draw call of its own. World units = cells, y 0 = the walked sand. Sizes follow the design sheet (vault, Ontwerpblad Strand 1).
import * as THREE from 'three';
import { beachSandHeight, SOUTH_BEACH, SOUTH_BEACH_TOWER_H, TOWER, type BeachSolid, type PaletteName } from '@pixel-hotel/shared';
import { ball, box as roundBox, cyl, mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { shade } from '../nature/plants3d.ts';
import { shade as shade3 } from '../square/stallKit3d.ts';
import { poly } from '../square/townPieces3d.ts';
import { boathouse, keeperCottage, nellaStall, netRack, quayGoods, smokeHut } from './beachHouses3d.ts';
import {
  ballish, BARK, BLUE, boat, box3, cask, coil, DARK, DRIFT, DRIFT_D, DRIFT_L, flameDrop, HEMP, IRON, lampPost, logSeat, PALE, pole, RED, rnd, ROPE, SAIL, sailRoof, sheet, shingles, SNOW, snowPad, stone, stump, TIMBER, TIMBER_L, windings,
} from './beachKit3d.ts';

type P = THREE.Object3D;
type Tone = PaletteName | THREE.Material;
/** Square-edged by default: a plank is 12 triangles, not 300. */
export const slab = (p: P, w: number, h: number, d: number, c: Tone, x = 0, y = 0, z = 0): THREE.Mesh => roundBox(p, w, h, d, c, x, y, z, 0);
export const at = (p: P, x: number, y: number, z: number, yaw = 0): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  p.add(g);
  return g;
};
const tones = new Map<string, THREE.MeshStandardMaterial>();
export const tone = (a: PaletteName, b: PaletteName, t: number): THREE.MeshStandardMaterial => {
  const k = `${a}:${b}:${t}`;
  let m = tones.get(k);
  if (!m) tones.set(k, (m = new THREE.MeshStandardMaterial({ color: shade(a, b, t) })));
  return m;
};
const ROCK = (): THREE.Material => tone('slate', 'steel', 0.45);
const DARKROCK = (): THREE.Material => tone('slate', 'dusk', 0.35);
/** A rounded boulder. */
export function boulder(p: P, x: number, y: number, z: number, r: number, seed: number, c: Tone = ROCK(), tall = 0.8): THREE.Mesh {
  const b = painted(ball(p, r, c, x, y, z, 1), 'stone');
  b.scale.set(1 + rnd(seed) * 0.35, tall, 0.9 + rnd(seed + 5) * 0.3);
  b.rotation.y = rnd(seed + 9) * 6;
  return b;
}
/** The shore's barrel and crate (beachKit3d.ts). */
export const barrel = (p: P, x: number, y: number, z: number, s = 1, snow = false): void => cask(p, x, y, z, s, snow);
export const crate = box3;
/** Cloth flags on a real line that sags between two points. */
export function bunting(p: P, a: readonly [number, number, number], b: readonly [number, number, number], n = 8): void {
  const cols = [RED, SAIL, BLUE, shade3('#d9a548')];
  const g = at(p, a[0], 0, a[2], -Math.atan2(b[2] - a[2], b[0] - a[0]));
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const pt = (t: number): [number, number, number] => [len * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, 0];
  for (let i = 0; i < n; i++) {
    const [p0, p1] = [pt(i / n), pt((i + 1) / n)];
    const [q0, q1] = [pt((i + 0.16) / n), pt((i + 0.84) / n)];
    const tip: [number, number, number] = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2 - 0.36, 0];
    for (const s of [1, -1] as const) {
      const z = s * 0.006;
      poly(g, ROPE, [[p0[0], p0[1] + 0.018, z], [p1[0], p1[1] + 0.018, z], [p1[0], p1[1] - 0.018, z], [p0[0], p0[1] - 0.018, z]], [0, 0, s]);
      poly(g, cols[i % 4]!, [[q0[0], q0[1], z * 1.6], [q1[0], q1[1], z * 1.6], [tip[0], tip[1], z * 1.6]], [0, 0, s]);
    }
  }
}
/** A boat in the water: deep enough to lie in it at every tide (SEA_LOWEST to SEA_HIGH), its keel at -0.58. */
export const AFLOAT = { high: 0.78, floor: 0.5 } as const;
/** A rowing boat on the water (its keel at y). `over` = keel up, propped at one side: something could lie under it. */
export function rowboat(p: P, x: number, y: number, z: number, yaw: number, hull: Tone, over = false, snow = false): void {
  const g = at(p, x, y, z, yaw);
  const strake = hull === RED ? shade3('#a83440') : shade3('#4d82b5');
  if (!over) return boat(g, { hull, strake, snow, ...AFLOAT });
  const b = at(g, 0, 0.66, 0);
  b.rotation.set(Math.PI - 0.16, 0, 0.1);
  boat(b, { hull, strake, over: true, len: 2.2 });
  pole(g, [0.35, 0, 0.66], [0.35, 0.5, 0.6], 0.1, 0.09, BARK, PALE, 0, 1, 7);
  if (snow) snowPad(g, -0.05, 0.62, 0.0, 1.5, 0.5, 0.16, 4);
}

/** The way back to town: the town's own wall with a gatehouse arch, and the road through it. */
export function gate(p: P, snow = false): void {
  const x0 = SOUTH_BEACH.exit.c + 1.5;
  const stone = painted(at(p, x0, 0, 0.2), 'stone');
  const wall = (x: number, w: number): void => {
    painted(slab(stone, w, 2.7, 0.9, 'silver', x, 0, -1), 'stone');
    painted(slab(stone, w, 0.4, 1.1, 'steel', x, 0, -1), 'stone');
    for (let i = 0; i < w / 0.9; i++) painted(slab(stone, 0.5, 0.42, 0.95, 'silver', x - w / 2 + 0.45 + i * 0.9, 2.7, -1), 'stone');
  };
  wall(-9.2, 13);
  wall(7.2, 9);
  for (const k of [-1, 1]) {
    painted(slab(stone, 1.3, 3.7, 1.7, 'silver', k * 2.25, 0, -1), 'stone');
    painted(slab(stone, 1.5, 0.3, 1.9, 'steel', k * 2.25, 3.7, -1), 'stone');
    // Four stepped courses of tiles with a hanging eave and a knob.
    for (let i = 0; i < 4; i++) {
      const [lo, hi] = [[1.36, 1.0], [1.06, 0.72], [0.78, 0.42], [0.48, 0.05]][i]!;
      const top = painted(cyl(stone, hi!, lo!, 0.3 + i * 0.07, snow && i > 1 ? SNOW : shade3(i % 2 ? '#b4494b' : '#a63c42'), k * 2.25, 3.96 + i * 0.27 + (i > 2 ? 0.06 : 0), -1, 4), snow && i > 1 ? 'none' : 'tiles');
      top.rotation.y = Math.PI / 4;
    }
    ballish(stone, k * 2.25, 5.36, -1, 0.11, TIMBER_L);
    // a plain cloth on its rod: a broad hem over a forked end (no emblem)
    slab(stone, 0.64, 0.08, 0.1, 'walnut', k * 2.25, 3.0, -0.09);
    slab(stone, 0.5, 0.85, 0.06, 'navy', k * 2.25, 2.15, -0.1);
    slab(stone, 0.52, 0.17, 0.07, 'sky', k * 2.25, 2.15, -0.1);
    for (const side of [-1, 1]) {
      const tail = cyl(stone, 0.176, 0.001, 0.34, 'navy', k * 2.25 + side * 0.125, 1.81, -0.1, 4);
      tail.rotation.y = Math.PI / 4;
      tail.scale.z = 0.18;
    }
  }
  painted(slab(stone, 3.4, 0.75, 1.2, 'silver', 0, 2.75, -1), 'stone');
  slab(stone, 3.2, 0.14, 1.25, 'walnut', 0, 2.66, -1);
  for (let i = 0; i < 6; i++) slab(stone, 3, 0.03, 0.36, i % 2 ? 'oak' : 'tan', 0, 0.01, -1.4 + i * 0.4);
  lampPost(p, x0 - 2.5, 0, 2.6, 2.1, -0.4, snow);
  lampPost(p, x0 + 2.5, 0, 2.6, 2.1, Math.PI + 0.4, snow);
}

export function harbour(p: P, snow = false): void {
  const q = SOUTH_BEACH.quay;
  // A paved quay with a stone lip on the water side.
  for (let i = 0; i < q.w; i++) for (let j = 0; j < q.h; j++) {
    painted(slab(p, 0.94, 0.05, 0.94, (i * 3 + j * 5) % 4 ? 'silver' : 'steel', q.c + i + 0.5, -0.02, q.r + j + 0.5), 'stone');
  }
  painted(slab(p, q.w, 2.3, 0.3, 'steel', q.c + q.w / 2, -2.25, q.r + q.h - 0.02), 'stone');
  for (const x of [4.5, 7.5, 14.5, 18.5]) {
    cyl(p, 0.15, 0.13, 0.42, IRON, x, 0, q.r + q.h - 0.45, 8);
    cyl(p, 0.2, 0.2, 0.09, IRON, x, 0.42, q.r + q.h - 0.45, 8);
  }
  boathouse(p, 5.5, 9, snow);
  quayGoods(p, snow);
  // The crane: a stout post in stones, an arm over the water with a brace, a net of goods on a rope.
  const c = at(p, 16.5, 0, 17.5, -0.5);
  for (let k = 0; k < 4; k++) stone(c, Math.cos(k * 1.571 + 0.8) * 0.24, 0, Math.sin(k * 1.571 + 0.8) * 0.24, 0.42, 0.28, 0.4, 70 + k, k, undefined, 0.85);
  pole(c, [0, 0.05, 0], [0, 3.1, 0], 0.19, 0.14, TIMBER, TIMBER_L, 0.02, 3, 8);
  pole(c, [-0.5, 2.78, 0], [2.4, 3.05, 0], 0.12, 0.09, TIMBER, TIMBER_L, 0, 1, 7);
  pole(c, [0.05, 1.7, 0], [1.05, 2.84, 0], 0.09, 0.08, TIMBER, TIMBER_L, 0, 1, 7);
  windings(c, 0, 2.58, 0, 0.165, 3);
  windings(c, 0, 0.5, 0, 0.18, 2);
  slab(c, 0.045, 1.45, 0.045, HEMP, 2.2, 1.55, 0);
  slab(c, 0.1, 0.16, 0.1, IRON, 2.2, 1.5, 0);
  ballish(c, 2.2, 1.18, 0, 0.36, DRIFT_L, 1, 0.95, 1);
  for (let k = 0; k < 3; k++) {
    const r = at(c, 2.2, 1.18, 0, (k * Math.PI) / 3);
    for (let i = 0; i < 6; i++) pole(r, [Math.sin((i / 6) * Math.PI) * 0.355, 0.36 - (1 - Math.cos((i / 6) * Math.PI)) * 0.35, 0], [Math.sin(((i + 1) / 6) * Math.PI) * 0.355, 0.36 - (1 - Math.cos(((i + 1) / 6) * Math.PI)) * 0.35, 0], 0.026, 0.026, ROPE, ROPE, 0, 1, 4);
  }
  // The tide post: a striped measure with a brass bell on top (tap = when low water comes).
  const t = at(p, 14.5, 0, 14.5);
  for (let i = 0; i < 6; i++) painted(cyl(t, 0.13, 0.13, 0.3, i % 2 ? 'white' : 'red', 0, i * 0.3, 0, 8), 'none');
  slab(t, 0.75, 0.55, 0.09, 'oak', 0, 1.85, 0);
  painted(slab(t, 0.5, 0.09, 0.11, 'sky', 0, 1.96, 0), 'none');
  painted(slab(t, 0.32, 0.09, 0.11, 'white', 0, 2.14, 0), 'none');
  // Nets hung to dry beside the boathouse, coils of rope.
  for (const [x, z] of [[8.3, 14.6], [17.6, 15.7]] as const) coil(p, x, 0, z, 0.24, 3, HEMP, 0.06);
}

export function pier(p: P, snow = false): void {
  const decks = [SOUTH_BEACH.pier, ...SOUTH_BEACH.decks];
  for (const d of decks) {
    for (let i = 0; i < d.h * 2; i++) painted(slab(p, d.w - 0.04 + (rnd(i + d.c) - 0.5) * 0.14, 0.1, 0.46, i % 3 ? 'oak' : tone('oak', 'tan', 0.4), d.c + d.w / 2, -0.09, d.r + i * 0.5 + 0.25), 'planks');
    for (let z = d.r + (d.r < 20 ? 3 : 0.3); z <= d.r + d.h; z += Math.min(3, d.h - 0.6)) for (const x of [d.c + 0.12, d.c + d.w - 0.12]) {
      cyl(p, 0.13, 0.15, 2.6, 'walnut', x, -2.3, z, 6);
      cyl(p, 0.15, 0.15, 0.08, 'sand', x, 0.18, z, 6);
    }
  }
  // Lanterns on the way out; on the head a bench under a small sailcloth.
  for (const [x, z, yaw] of [[10.15, 22.6, 0], [12.85, 26.6, Math.PI], [10.15, 34, 0], [7.3, 38.4, -0.6], [15.7, 38.4, Math.PI + 0.6]] as const) lampPost(p, x, 0, z, 1.9, yaw, snow, true);
  shelter(p, 8.2, 40.6, snow);
  barrel(p, 15.2, 0, 41.3, 0.9, snow);
  rowboat(p, 13.9, -0.58, 24.6, 1.45, BLUE, false, snow);
  rowboat(p, 9.1, -0.58, 33.8, 1.7, RED, false, snow);
}

/** What comes in with the fish stall's file (beachScene3d.ts): the stall's middle, and the hut whose rails hold fish. */
export const FISH_STALL = { x: 20.5, z: 7 } as const;
export const SMOKE_HUT = { x: 35.5, z: 7.5 } as const;

export function market(p: P, snow = false): void {
  nellaStall(p, 27, 7.5, snow);
  netRack(p, 31.5, 9.5, snow);
  smokeHut(p, SMOKE_HUT.x, SMOKE_HUT.z, snow);
  // Tables made of cask lids, sawn stumps round them, and flags from post to post.
  for (const [x, z] of [[23.4, 13.8], [30.3, 14.6]] as const) {
    pole(p, [x, 0, z], [x, 0.54, z], 0.24, 0.15, BARK, TIMBER, 0, 1, 8);
    cyl(p, 0.55, 0.55, 0.1, TIMBER_L, x, 0.52, z, 12);
    painted(cyl(p, 0.575, 0.575, 0.075, IRON, x, 0.53, z, 12), 'none');
    painted(cyl(p, 0.5, 0.5, 0.02, PALE, x, 0.615, z, 12), 'planks');
    cyl(p, 0.085, 0.08, 0.2, TIMBER, x + 0.12, 0.63, z - 0.05, 8);
    painted(cyl(p, 0.09, 0.09, 0.04, IRON, x + 0.12, 0.67, z - 0.05, 8), 'none');
    slab(p, 0.09, 0.03, 0.04, TIMBER, x + 0.23, 0.76, z - 0.05);
    slab(p, 0.09, 0.03, 0.04, TIMBER, x + 0.23, 0.67, z - 0.05);
    slab(p, 0.03, 0.12, 0.04, TIMBER, x + 0.27, 0.67, z - 0.05);
    if (snow) snowPad(p, x - 0.16, 0.62, z + 0.08, 0.62, 0.66, 0.11, x);
    for (const a of [0.4, 2.5, 4.6]) stump(p, x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95, 0.22, 0.36, x + a, snow);
  }
  for (const [x, z, yaw] of [[18.6, 9.2, -0.7], [24, 10.6, -0.8], [31.5, 11.6, -0.8], [38.4, 10.4, -2.2]] as const) lampPost(p, x, 0, z, 2.6, yaw, snow);
  bunting(p, [18.6, 2.5, 9.2], [24, 2.5, 10.6], 10);
  bunting(p, [24, 2.5, 10.6], [31.5, 2.5, 11.6], 13);
  bunting(p, [31.5, 2.5, 11.6], [38.4, 2.5, 10.4], 12);
}
/** The bench on the pier's head: four posts, a small red and cream cloth. */
function shelter(p: P, x: number, z: number, snow: boolean): void {
  const s = at(p, x, 0, z);
  for (const k of [-1, 1]) {
    for (const [d, h] of [[-1.05, 2.15], [-0.1, 1.85]] as const) {
      slab(s, 0.3, 0.12, 0.3, DRIFT_D, k, 0, d);
      pole(s, [k, 0.05, d], [k, h, d], 0.095, 0.085, DRIFT, DRIFT_L, 0.03, k + d, 7);
      windings(s, k, h - 0.28, d, 0.095, 2);
      if (snow) snowPad(s, k, h, d, 0.22, 0.22, 0.09, k + d);
    }
    slab(s, 0.14, 0.4, 0.4, DRIFT_D, k * 0.6, 0, -0.68);
  }
  pole(s, [-1.2, 2.02, -1.03], [1.2, 2.02, -1.03], 0.07, 0.07, DRIFT, DRIFT_L, 0.02, 3, 7);
  pole(s, [-1.12, 1.7, -0.1], [1.12, 1.7, -0.1], 0.06, 0.06, DRIFT, DRIFT_L, 0.02, 4, 7);
  sailRoof(s, 1.86, [0, 2.12, -1.05], [0, 1.88, 0.06], 6, RED, SAIL, snow, 3);
  for (const d of [-0.81, -0.56]) painted(slab(s, 1.7, 0.1, 0.23, TIMBER_L, 0, 0.4, d), 'planks');
  for (const h of [0.72, 0.98]) painted(slab(s, 1.9, 0.17, 0.07, TIMBER, 0, h, -1.0), 'planks');
}

export function cove(p: P, snow: boolean): void {
  // The fire: a ring of worn stones, charred logs that lean together, three flames; fat log seats round it, sun shades and mats.
  const f = at(p, 39.5, 0, 18.5);
  for (let i = 0; i < 9; i++) stone(f, Math.cos((i / 9) * 6.283) * 0.5, 0, Math.sin((i / 9) * 6.283) * 0.5, 0.36, 0.3 + rnd(i) * 0.06, 0.32, 80 + i, -(i / 9) * 6.283 + 1.57, undefined, 0.75);
  painted(cyl(f, 0.42, 0.42, 0.1, DARK, 0, 0.02, 0, 9), 'none');
  for (let i = 0; i < 4; i++) pole(f, [Math.cos(i * 1.571 + 0.5) * 0.3, 0.1, Math.sin(i * 1.571 + 0.5) * 0.3], [Math.cos(i * 1.571 + 0.7) * -0.04, 0.42, Math.sin(i * 1.571 + 0.7) * -0.04], 0.09, 0.075, DARK, shade3('#7a4a34'), 0, i, 6);
  for (const [x, z, r, h, c] of [[0, 0, 0.19, 0.72, '#ff7a2a'], [-0.17, 0.13, 0.12, 0.44, '#f2542b'], [0.18, 0.06, 0.12, 0.5, '#f2542b'], [0.02, 0.17, 0.1, 0.36, '#ffb347']] as const) flameDrop(f, x, 0.26, z, r, h, shade3(c, 1.2));
  for (const [a, d] of [[0.6, 1.7], [2.7, 1.8], [4.9, 1.7]] as const) logSeat(at(p, 39.5 + Math.cos(a) * d, 0, 18.5 + Math.sin(a) * d, -a + Math.PI / 2), 1.45, a, snow);
  // Shade (28 Dec: were holiday parasols; 29 Dec: striped): a deep red and cream cloth over a driftwood yard, a blanket on the sand with a second one rolled up in rope.
  if (!snow) for (const [x, z, c] of [[34.6, 20.4, '#8c4c44'], [44.2, 19.4, '#566f82'], [52.6, 18.2, '#a5874e']] as const) {
    stone(p, x, 0, z, 0.5, 0.17, 0.5, x, 0, undefined, 0.85);
    pole(p, [x, 0.05, z], [x + 0.05, 2.42, z], 0.075, 0.06, DRIFT, DRIFT_L, 0.03, 1, 7);
    sailShade(p, x, 2.2, z);
    painted(slab(p, 1.6, 0.05, 0.8, shade3('#8b7a66'), x + 1.0, 0.0, z + 0.65), 'none');
    for (const k of [-0.7, 0.7]) painted(slab(p, 0.08, 0.055, 0.8, shade3(c), x + 1.0 + k, 0.0, z + 0.65), 'none');
    pole(p, [x + 0.42, 0.14, z + 0.35], [x + 0.42, 0.14, z + 0.95], 0.12, 0.12, shade3(c), shade3('#8b7a66'), 0, 2, 8);
    for (const k of [0.5, 0.8]) pole(p, [x + 0.42, 0.14, z + k - 0.025], [x + 0.42, 0.14, z + k + 0.025], 0.132, 0.132, HEMP, HEMP, 0, 3, 8);
  }
  rowboat(p, 48, 0, 21, 0.35, RED, true, snow);
}
/** A striped cloth slung over a yard, deep red and cream by turns, the cream sun-worn here and there: it hangs down on both sides, its torn edge tied down with two ropes a side. */
function sailShade(p: P, x: number, y: number, z: number): void {
  const half = 1.05;
  pole(p, [x - half - 0.12, y, z], [x + half + 0.12, y + 0.05, z], 0.06, 0.05, DRIFT, DRIFT_L, 0.03, x, 7);
  windings(p, x, y - 0.09, z, 0.075, 2);
  const cols = 8;
  const at3 = (k: number, i: number, lift: number): [number, number, number] => {
    const u = (k / cols) * 2 - 1;
    const f = Math.abs(i) / 2;
    // Belly between the ropes, a torn lower edge.
    const y1 = y + 0.075 - f * 0.42 - f * f * 0.16 + (Math.abs(i) === 2 ? u * u * 0.05 - rnd(k * 3 + i + x) * 0.09 : 0);
    return [x + u * half * (1 + f * 0.06), y1 + lift, z + Math.sign(i) * f * 0.98];
  };
  const rows = (lift: number): [number, number, number][][] => [-2, -1, 0, 1, 2].map((i) => Array.from({ length: cols + 1 }, (_, k) => at3(k, i, lift)));
  const [red, redWorn, cream, creamWorn] = [shade3('#8f2430'), shade3('#9c3338'), shade3('#ead9b4'), shade3('#dbc79d')];
  sheet(p, rows(0), (r, k) => (k % 2 ? ((k + r) % 3 ? cream : creamWorn) : (k + r) % 3 ? red : redWorn), (m) => [0, 1, (m.z - z) * 0.5]);
  sheet(p, rows(-0.025), (_r, k) => (k % 2 ? shade3('#b8a582') : shade3('#6e1f29')), (m) => [0, -1, (z - m.z) * 0.3]);
  for (const s of [-1, 1]) for (const q of [-2, 2]) {
    const [a, b, d] = at3(s < 0 ? 0 : cols, q, 0);
    const foot = [a + s * 0.12, 0, d + Math.sign(q) * 0.55] as const;
    pole(p, [a, b, d], [...foot], 0.016, 0.016, HEMP, HEMP, 0, 1, 4);
    pole(p, [foot[0], 0, foot[2]], [foot[0] + s * 0.05, 0.2, foot[2] + Math.sign(q) * 0.06], 0.04, 0.035, DRIFT_D, DRIFT_D, 0, 2, 5);
  }
}

/** Slat fences that hold the dunes and driftwood the storms left: along the way up to the bell and above the pools. */
export function duneBits(p: P): void {
  const y = (x: number, z: number): number => beachSandHeight(x, z);
  for (const [x0, z0, x1, z1] of [[49, 13.6, 53.4, 15.4], [58.2, 13.6, 58, 9.6], [63.6, 13.4, 68.4, 14]] as const) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.24);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t + Math.sin(t * 5) * 0.25];
      if (rnd(i + x0) < 0.1) continue;
      const s = slab(p, 0.1, 0.62 + rnd(i) * 0.2, 0.05, i % 3 ? DRIFT_L : DRIFT, x, y(x, z) - 0.05, z);
      s.rotation.set((rnd(i + 4) - 0.5) * 0.2, -Math.atan2(z1 - z0, x1 - x0), (rnd(i + 7) - 0.5) * 0.24);
    }
  }
  for (const [x, z, len, a] of [[30.6, 20.6, 2.2, 0.3], [54.6, 18.8, 2.6, -0.4], [69.6, 23.4, 1.9, 0.7], [59.4, 6.2, 1.6, 1.1], [23.4, 17.6, 1.8, 0.2]] as const) {
    const g = at(p, x, y(x, z), z, a);
    const l = cyl(g, 0.14, 0.2, len, DRIFT_L, 0, 0, 0, 7);
    l.rotation.z = Math.PI / 2 - 0.05;
    l.position.set(0, 0.14, 0);
    const twig = cyl(g, 0.05, 0.09, 0.8, DRIFT_L, 0, 0, 0, 5);
    twig.rotation.set(0.5, 0, 0.7);
    twig.position.set(len * 0.2, 0.42, 0.12);
  }
}

/** The bell on the highest dune: a frame, and once mended a brass bell in it. */
export function bellFrame(p: P, y: number, snow = false): void {
  const g = at(p, SOUTH_BEACH.secrets.bell.x, y, SOUTH_BEACH.secrets.bell.y, 0.35);
  for (const k of [-0.55, 0.55]) {
    for (const s of [-1, 1]) stone(g, k, -0.06, s * 0.13, 0.36, 0.26, 0.28, 95 + k + s, s, undefined, 0.8);
    pole(g, [k * 1.1, 0, 0], [k, 1.9, 0], 0.115, 0.1, DRIFT, DRIFT_L, 0.03, k + 4, 7);
    windings(g, k, 1.5, 0, 0.105, 2);
  }
  pole(g, [-0.8, 1.72, 0], [0.8, 1.72, 0], 0.08, 0.08, TIMBER, TIMBER_L, 0, 1, 7);
  const tiles = [shade3('#486a92'), shade3('#53769f'), shade3('#405f86')] as const;
  shingles(g, { half: 0.72, splay: 0.08, run: 0.6, ridge: 2.36, eave: 1.84, bell: 0.1, tiles, under: shade3('#31415e'), courses: 2, seed: 5 }, snow);
}

/** One side of the broken hull from (x0, z0) to (x1, z1), bowed out by `bow`: long strakes bent over ribs, broken off at a ragged height. */
function hullSide(p: P, x0: number, z0: number, x1: number, z1: number, bow: number, h: number, seed: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(3, Math.ceil(len / 0.8));
  const [ux, uz] = [(x1 - x0) / len, (z1 - z0) / len];
  const o = Math.sign(bow || 1); // the side the hull bellies out to
  const [nx, nz] = [-uz * o, ux * o];
  const strakes = Math.round(h / 0.3) + 1;
  /** A point of the hull: t along it, k strakes up, `out` off its skin. */
  const pt = (t: number, k: number, out = 0): [number, number, number] => {
    const belly = Math.abs(Math.sin(t * Math.PI) * bow) + 0.2 * Math.sin(Math.min(1, k / strakes) * 2.2) + out;
    return [x0 + (x1 - x0) * t + nx * belly, k * 0.3 - 0.05, z0 + (z1 - z0) * t + nz * belly];
  };
  const tones = [TIMBER, shade3('#7f5640'), shade3('#8c6048')];
  for (let k = 0; k < strakes; k++) {
    // The higher the strake, the more of it broke away.
    const lost = Math.max(0, k - strakes + 3);
    const from = lost ? Math.floor(rnd(seed + k) * lost * 0.9) : 0;
    const to = n - (lost ? Math.floor(rnd(seed + k * 3) * lost * 1.1) : 0);
    const c = k === strakes - 3 ? shade3('#a5434a') : tones[k % 3]!;
    const cols = Array.from({ length: to - from + 1 }, (_, i) => (from + i + (i === to - from && to < n ? rnd(seed + k) * 0.5 - 0.6 : 0)) / n);
    const face = (out: number, up: number): [number, number, number][] => cols.map((t) => pt(t, k + up, out));
    sheet(p, [face(0.09, 0), face(0.03, 1.02)], c, () => [nx, 0, nz]);
    sheet(p, [face(-0.05, 0), face(-0.08, 1.02)], shade3(k % 2 ? '#6d4c3c' : '#77543f'), () => [-nx, 0, -nz]);
    sheet(p, [face(0.03, 1.02), face(-0.08, 1.02)], shade3('#a5805f'), () => [0, 1, 0]);
    sheet(p, [face(0.09, 0), face(-0.05, 0)], DARK, () => [0, -1, 0]);
    for (const [i, s] of [[0, -1], [cols.length - 1, 1]] as const) sheet(p, [[face(0.09, 0)[i]!, face(0.03, 1.02)[i]!], [face(-0.05, 0)[i]!, face(-0.08, 1.02)[i]!]], PALE, () => [ux * s, 0, uz * s]);
  }
  for (let i = 0; i <= n; i += 2) {
    const top = strakes + 0.4 + rnd(seed + i) * 1.6;
    const [a, b, c] = [pt(i / n, 0, -0.16), pt(i / n, strakes * 0.55, -0.16), pt(i / n, top, -0.1 - (top - strakes) * 0.12)];
    pole(p, a, b, 0.12, 0.115, DRIFT, DRIFT_L, 0, i, 6);
    pole(p, b, c, 0.115, 0.08, DRIFT, DRIFT_L, 0, i, 6);
  }
}
export function wreck(p: P): void {
  hullSide(p, 74, 20.7, 82, 20.9, -0.2, 1.9, 3);
  hullSide(p, 75, 25.3, 80, 25.4, 0.15, 0.9, 20);
  hullSide(p, 81.7, 21, 81.4, 23, -0.1, 1.9, 31);
  // The stem: a stout timber that rises and curls over, two iron bands round it.
  const bow = at(p, 82, 0, 21.1, 0.35);
  const stem = [[-0.1, 0], [0.2, 1.1], [0.62, 2.1], [1.12, 2.75], [1.6, 2.86], [1.82, 2.58], [1.62, 2.4]] as const;
  for (let i = 0; i + 1 < stem.length; i++) pole(bow, [stem[i]![0], stem[i]![1], 0], [stem[i + 1]![0], stem[i + 1]![1], 0], 0.2 - i * 0.018, 0.185 - i * 0.018, TIMBER, TIMBER_L, 0, 1, 7);
  windings(bow, 0.1, 0.72, 0, 0.21, 3);
  const m = at(p, 72, 0, 26.5, 0.12);
  const spar = cyl(m, 0.14, 0.2, 5.4, 'oak', 0, 0, 0, 7);
  spar.rotation.z = Math.PI / 2 - 0.16;
  spar.position.set(0.4, 0.42, 0);
  slab(m, 0.12, 0.12, 2.6, 'oak', -0.9, 0.35, 0);
  // The sail slid off it on the land side: a rumpled cloth with a torn edge.
  const cloth = Array.from({ length: 6 }, (_, i) => Array.from({ length: 8 }, (_, k): [number, number, number] => {
    const [u, v] = [k / 7, i / 5];
    const torn = i === 5 ? (rnd(k + 5) - 0.5) * 0.5 : 0;
    return [-1.3 + u * 2.1 + Math.sin(v * 4) * 0.08, (v < 0.05 ? 0.46 : 0.07 + 0.06 * Math.sin(u * 11 + v * 5) + 0.3 * Math.max(0, 0.3 - v)) + (i === 5 ? -0.04 : 0), -v * 1.55 + torn];
  }));
  sheet(m, cloth, (_r, k) => (k % 4 < 2 ? SAIL : shade3('#d9d2c5')), () => [0, 1, 0]);
  // Loose planks and a deck floor half under the sand.
  for (let i = 0; i < 9; i++) painted(slab(p, 1.4 + rnd(i) * 1.2, 0.05, 0.26, i % 2 ? 'walnut' : 'oak', 75.6 + rnd(i + 3) * 4.2, 0.005, 21.9 + i * 0.36), 'planks').rotation.y = (rnd(i + 8) - 0.5) * 0.35;
  barrel(p, 82.8, 0, 24.4, 0.9);
  crate(p, 73.2, 0, 21.4, 0.55, 0.7);
}

export function tidePools(p: P): void {
  for (const s of SOUTH_BEACH.spots) if (s.kind === 'pool') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      boulder(p, s.x + Math.cos(a) * 0.82, 0.02, s.y + Math.sin(a) * 0.82, 0.24 + rnd(i + s.x) * 0.13, i + s.x, i % 3 ? ROCK() : DARKROCK());
    }
    const w = painted(cyl(p, 0.72, 0.72, 0.03, tone('cyan', 'sky', 0.5), s.x, 0.06, s.y, 14), 'none');
    w.castShadow = false;
    painted(cyl(p, 0.42, 0.42, 0.03, tone('sky', 'navy', 0.25), s.x + 0.08, 0.066, s.y, 12), 'none').castShadow = false;
    for (let k = 0; k < 5; k++) {
      const arm = painted(slab(p, 0.19, 0.05, 0.075, 'orange', 0, 0, 0), 'none');
      const a = (k / 5) * Math.PI * 2;
      arm.position.set(s.x - 0.3 + Math.cos(a) * 0.09, 0.12, s.y + 0.24 + Math.sin(a) * 0.09);
      arm.rotation.y = -a;
    }
    painted(slab(p, 0.05, 0.02, 0.4, 'green', s.x + 0.35, 0.1, s.y - 0.3), 'none').rotation.y = 0.6;
  }
}

/** The rocks of the sea cave: the walls stay, the roof is its own group (it goes while you are inside). */
export function cave(p: P, roofGroup: P): void {
  const { cave: c } = SOUTH_BEACH;
  const mouth = Math.PI; // the bar comes in from the west
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    if (Math.abs(((a - mouth + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.5) continue;
    for (const [k, r] of [[1.22, 1], [1.6, 1.1]] as const) {
      const out = 0.75 + rnd(i * 3 + k) * 0.4;
      boulder(p, c.x + Math.cos(a) * (c.rx * k + 0.2), k > 1.4 ? -0.35 : 0.35, c.y + Math.sin(a) * (c.ry * k + 0.35), r * out, i * 7 + k * 3, i % 3 ? ROCK() : DARKROCK(), k > 1.4 ? 0.9 : 1.7);
    }
  }
  for (const [x, z, r, h] of [[89, 29.2, 2.1, 2.2], [90.8, 30.4, 1.9, 2.05], [89.6, 31.2, 1.7, 1.9], [88.2, 30.6, 1.35, 2.2], [88, 28.8, 1.3, 2.15], [91.2, 28.8, 1.5, 1.9]] as const) boulder(roofGroup, x, h, z, r, x * 3 + z, x > 90 ? DARKROCK() : ROCK(), 0.62);
  boulder(roofGroup, 89.8, 3.4, 29.8, 1.2, 77, tone('steel', 'green', 0.35), 0.6);
  // Inside: glowing shells on the wall, a few posts of an old landing stage.
  for (const [x, z, col] of [[91.4, 28.6, 'cyan'], [91.7, 30.8, 'orchid'], [88.8, 32, 'cyan'], [89.2, 27.6, 'gold']] as const) {
    for (let k = 0; k < 3; k++) cyl(p, 0.01, 0.1, 0.34 + k * 0.1, mat(col, 1.3), x + k * 0.16 - 0.16, 0.05, z + (k % 2) * 0.14, 5);
  }
}

/** The keeper's cottage, his rain barrel and his bench. */
export function keeperHut(p: P, snow = false): void {
  keeperCottage(p, 77.5, 11.5, snow);
  barrel(p, 75.6, 0, 13.2, 0.95, snow);
  for (const d of [-0.13, 0.13]) painted(slab(p, 1.5, 0.1, 0.24, TIMBER_L, 78.85, 0.4, 13.4 + d), 'planks');
  for (const k of [-0.5, 0.5]) stone(p, 78.85 + k, 0, 13.4, 0.3, 0.42, 0.42, 90 + k, 0, undefined, 0.6);
  if (snow) snowPad(p, 78.75, 0.49, 13.4, 1.2, 0.42, 0.12, 5, 0, 0.6);
}

/** Things that wear their own snow: the general snowfall (beachScene3d.ts snowTops) leaves what stands within r of (x, z) alone. */
export const OWN_SNOW: readonly { x: number; z: number; r: number }[] = [
  [9.25, -0.8, 1.35], [13.75, -0.8, 1.35], [5.5, 9, 3.7], [20.5, 7, 2.2], [27, 7.5, 2.75], [31.5, 9.5, 1.8], [35.5, 7.5, 2.4], [77.5, 11.5, 2.6], [78.85, 13.4, 0.85], [75.6, 13.2, 0.4], [5.9, 16.9, 1.5], [8.2, 40, 1.5], [15.2, 41.3, 0.5], [39.5, 18.5, 2.6], [48, 21, 1.5], [62.5, 6.5, 1.2],
  [13.9, 24.6, 1.5], [9.1, 33.8, 1.5], [23.4, 13.8, 1.35], [30.3, 14.6, 1.35], [9, 2.6, 0.7], [14, 2.6, 0.7], [18.6, 9.2, 0.7], [24, 10.6, 0.7], [31.5, 11.6, 0.7], [38.4, 10.4, 0.7],
  [10.15, 22.6, 0.6], [12.85, 26.6, 0.6], [10.15, 34, 0.6], [7.3, 38.4, 0.6], [15.7, 38.4, 0.6],
].map(([x, z, r]) => ({ x: x!, z: z!, r: r! }));

const rad = (u: number): number => ((TOWER.footDeg - u) * Math.PI) / 180;
const STEPS = 30;
/** The stairs, landing, terrace and wall top of the lighthouse as one mesh: drawn, and tapped to walk on. */
export function towerWalk(): THREE.BufferGeometry {
  const { x, y: z } = SOUTH_BEACH.tower;
  const pos: number[] = [];
  const col: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], t: THREE.Color): void => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(v[0]!, v[1]!, v[2]!);
      col.push(t.r, t.g, t.b);
    }
  };
  const pt = (u: number, r: number, h: number): number[] => [x + Math.cos(rad(u)) * r, h, z + Math.sin(rad(u)) * r];
  const [top, dark, side, side2] = [shade('silver', 'white', 0.25), shade('silver', 'steel', 0.4), shade('steel', 'silver', 0.35), shade('steel', 'slate', 0.2)];
  const [r0, r1] = [TOWER.wall - 0.1, TOWER.stairs]; // the treads run a little into the drum: no slit along it
  const H = SOUTH_BEACH_TOWER_H;
  const span = (TOWER.climb1 - TOWER.climb0) / STEPS;
  for (let i = 0; i <= STEPS; i++) {
    const last = i === STEPS;
    const u0 = TOWER.climb0 + i * span;
    const u1 = last ? TOWER.land1 : u0 + span;
    const h = last ? H : (H * (i + 0.5)) / STEPS;
    const was = i === 0 ? 0 : (H * (i - 0.5)) / STEPS;
    for (let k = 0, n = last ? 4 : 1; k < n; k++) {
      const [a, b] = [u0 + ((u1 - u0) * k) / n, u0 + ((u1 - u0) * (k + 1)) / n];
      quad(pt(a, r0, h), pt(a, r1, h), pt(b, r1, h), pt(b, r0, h), i % 2 ? top : dark);
      quad(pt(a, r1, -0.4), pt(b, r1, -0.4), pt(b, r1, h), pt(a, r1, h), i % 2 ? side : side2);
      if (last && k === n - 1) quad(pt(b, r0, -0.4), pt(b, r0, h), pt(b, r1, h), pt(b, r1, -0.4), side);
    }
    quad(pt(u0, r0, was), pt(u0, r1, was), pt(u0, r1, h), pt(u0, r0, h), side);
  }
  // The terrace: flagstones in rings.
  for (let i = 0; i < 24; i++) for (const [a, b] of [[0, 1.3], [1.3, 2.5], [2.5, 3.5]] as const) {
    const [u0, u1] = [i * 15, (i + 1) * 15];
    quad(pt(u0, a, H), pt(u0, b, H), pt(u1, b, H), pt(u1, a, H), (i + Math.round(a)) % 2 ? shade('sand', 'cream', 0.4) : shade('sand', 'tan', 0.35));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** The low wall round the terrace (cells from the middle of the tower): its body, and the coping stones that lie over it. */
const PARAPET = { in: 2.86, out: TOWER.wall, mid: 3.18, top: 0.5, cap: 0.13, lip: 0.07 } as const;
/** The striped drum and the parapet on it as one closed shell: both turn on the same corners, so no block stands loose from its neighbour. */
export function towerWall(): THREE.BufferGeometry {
  const { x, y: z } = SOUTH_BEACH.tower;
  const H = SOUTH_BEACH_TOWER_H;
  const pos: number[] = [];
  const col: number[] = [];
  const [red, cream, stone] = [shade('red', 'red', 0), shade('cream', 'silver', 0.25), shade('silver', 'white', 0.2)];
  const pt = (u: number, r: number, h: number): THREE.Vector3 => new THREE.Vector3(x + Math.cos(rad(u)) * r, h, z + Math.sin(rad(u)) * r);
  /** One face, turned so that it looks toward `out`. */
  const face = (q: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], out: THREE.Vector3, c: THREE.Color): void => {
    const n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0]));
    const [a, b, d, e] = n.dot(out) >= 0 ? q : [q[3], q[2], q[1], q[0]];
    for (const v of [a, b, d, a, d, e]) {
      pos.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b);
    }
  };
  const up = new THREE.Vector3(0, 1, 0);
  // 24 blocks round the wall and 2 over the doorway, each of three flat sides; the drum below uses the very same corners.
  const from = TOWER.door1;
  const open = TOWER.door1 - TOWER.door0;
  const BLOCKS = 24;
  for (let i = 0; i < BLOCKS + 2; i++) {
    const door = i >= BLOCKS;
    const w = door ? open / 2 : (360 - open) / BLOCKS;
    const u0 = door ? from + 360 - open + (i - BLOCKS) * w : from + i * w;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [u0 + (w * k) / 3, u0 + (w * (k + 1)) / 3];
      const out = pt((a + b) / 2, 1, 0).sub(pt(0, 0, 0));
      const back = out.clone().negate();
      for (let s = 0; s < 4; s++) face([pt(a, TOWER.wall, (s * H) / 4 - (s ? 0 : 0.4)), pt(b, TOWER.wall, (s * H) / 4 - (s ? 0 : 0.4)), pt(b, TOWER.wall, ((s + 1) * H) / 4), pt(a, TOWER.wall, ((s + 1) * H) / 4)], out, s % 2 ? cream : red);
      if (door) continue;
      const { in: ri, out: ro, top, cap, lip } = PARAPET;
      const c = i % 2 ? cream : red;
      const [t0, t1] = [H + top, H + top + cap];
      face([pt(a, ro, H), pt(b, ro, H), pt(b, ro, t0), pt(a, ro, t0)], out, c);
      face([pt(a, ri, H - 0.02), pt(b, ri, H - 0.02), pt(b, ri, t0), pt(a, ri, t0)], back, c);
      face([pt(a, ro + lip, t0), pt(b, ro + lip, t0), pt(b, ro + lip, t1), pt(a, ro + lip, t1)], out, stone);
      face([pt(a, ri - lip, t0), pt(b, ri - lip, t0), pt(b, ri - lip, t1), pt(a, ri - lip, t1)], back, stone);
      face([pt(a, ro, t0), pt(b, ro, t0), pt(b, ro + lip, t0), pt(a, ro + lip, t0)], up.clone().negate(), stone);
      face([pt(a, ri - lip, t0), pt(b, ri - lip, t0), pt(b, ri, t0), pt(a, ri, t0)], up.clone().negate(), stone);
      face([pt(a, ri - lip, t1), pt(b, ri - lip, t1), pt(b, ro + lip, t1), pt(a, ro + lip, t1)], up, stone);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const white = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide });
export function lighthouse(p: P): void {
  const { x, y: z } = SOUTH_BEACH.tower;
  const H = SOUTH_BEACH_TOWER_H;
  const walk = painted(new THREE.Mesh(towerWalk(), white), 'stone');
  walk.castShadow = walk.receiveShadow = true;
  p.add(walk);
  const g = at(p, x, 0, z);
  const wall = painted(new THREE.Mesh(towerWall(), white), 'plaster');
  wall.castShadow = wall.receiveShadow = true;
  p.add(wall);
  // A square post on each end of the parapet: the way through from the landing.
  for (const u of [TOWER.door0, TOWER.door1]) {
    const post = painted(slab(g, 0.86, 0.86, 0.42, 'silver', Math.cos(rad(u)) * PARAPET.mid, H - 0.02, Math.sin(rad(u)) * PARAPET.mid), 'stone');
    post.rotation.y = -rad(u);
  }
  // The rope rail: a post on every tread, on along the landing and in to the parapet, so the drop is closed all round.
  const stops: [number, number, number][] = [];
  const span = (TOWER.climb1 - TOWER.climb0) / STEPS;
  for (let i = 0; i < STEPS; i++) stops.push([TOWER.climb0 + (i + 0.5) * span, 5.34, (H * (i + 0.5)) / STEPS]);
  for (const u of [290, 299, 308, 316.5, TOWER.land1 - 1.6]) stops.push([u, 5.34, H]);
  for (const r of [4.45, TOWER.wall + 0.1]) stops.push([TOWER.land1 - 1.6 * (5.34 / r), r, H]);
  const at3 = ([u, r, h]: [number, number, number], up: number): THREE.Vector3 => new THREE.Vector3(Math.cos(rad(u)) * r, h + up, Math.sin(rad(u)) * r);
  stops.forEach((s, i) => {
    const foot = at3(s, 0);
    cyl(g, 0.05, 0.05, 0.74, 'walnut', foot.x, foot.y - 0.02, foot.z, 5);
    const next = stops[i + 1];
    if (!next) return;
    const [a, b] = [at3(s, 0.6), at3(next, 0.6)];
    const rope = slab(g, 0.05, 0.05, a.distanceTo(b) + 0.03, 'sand');
    rope.position.copy(a).lerp(b, 0.5);
    rope.lookAt(rope.parent!.localToWorld(b.clone()));
  });
  // The lamp house on the terrace: a stone ring, four posts, a red cap with a gold ball. The lamp itself is beachScene3d's (it lights up).
  painted(cyl(g, 0.72, 0.8, 0.62, 'silver', 0, H, 0, 12), 'stone');
  for (const a of [0.8, 2.37, 3.94, 5.51]) cyl(g, 0.06, 0.06, 1.5, 'dusk', Math.cos(a) * 0.68, H + 0.6, Math.sin(a) * 0.68, 5);
  painted(cyl(g, 0.95, 0.95, 0.14, 'crimson', 0, H + 2.05, 0, 12), 'none');
  painted(cyl(g, 0.08, 0.98, 0.95, 'red', 0, H + 2.19, 0, 12), 'none');
  painted(ball(g, 0.16, 'gold', 0, H + 3.2, 0, 1), 'none');
  // Rocks at its foot, open at the stairs.
  for (let i = 0; i < 34; i++) {
    const u = 17 + (i / 33) * 312;
    boulder(g, Math.cos(rad(u)) * (6 + rnd(i) * 0.4), 0.05, Math.sin(rad(u)) * (6 + rnd(i) * 0.4), 0.66 + rnd(i + 40) * 0.26, i + 60, i % 3 ? ROCK() : DARKROCK());
  }
  for (const u of [-13, 13]) lampPost(p, x + Math.cos(rad(u)) * 6.5, 0, z + Math.sin(rad(u)) * 6.5, 2.1, 1.2);
}
/** Every solid of the data has something standing on it: beachBudget.test.ts checks this list against it. */
export const BUILT: readonly BeachSolid['id'][] = ['boathouse', 'stall', 'fishstall', 'netrack', 'smokehut', 'quaycrates', 'crane', 'tidepost', 'fire', 'rowboat', 'bell', 'hullnorth', 'hullsouth', 'mast', 'bow', 'keeperhut'];
