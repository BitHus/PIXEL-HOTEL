// WG2 TREE ART (docs/PLAN-WORLD-GAMEPLAY.md WG2; look of 24 Dec: the owner's sheets plants-sheet and trees-bushes): the land's trees. 6 art kinds
// (oak, pine, birch, fruit, giant hollow landmark, willow) x stages (sapling, young, full) + a stump, built from the leaf kit
// nature/foliage.ts: crowns of big pointed leaves on real boughs, roots that flare into the ground, a sawn stump with rings. Every kind/stage
// is ONE BufferGeometry (vertex colours, a `sway` weight attribute), cached, so the realm view draws each kind/stage as one InstancedMesh with
// ONE shared material (treeMaterial): per-instance yaw / scale / tint come from treeVariation (seeded by the cell, no rng). y = 0 is the host
// block's top face, the trunk stands on (0, 0, 0), so a fall is a rotation of the instance about its foot. A picked fruit tree keeps its
// leaves and only loses its fruit. Colours: mixes of Endesga greens and grey-browns, no outline. Draws only.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { BARK, birchMarks, blade, bloom, dent, facet, fruit as fruitBall, LEAF, type BarkTone, leafDome, type LeafTone, mixTone, pebble, pineSkirt, type Soup, strand, stump as addStump, trunk } from '../nature/foliage.ts';

export type TreeArtKind = 'oak' | 'pine' | 'birch' | 'fruit' | 'giant' | 'willow';
export type TreeStage = 'sapling' | 'young' | 'full' | 'stump';
/** The fruit (or berry / blossom) a fruit-kind tree carries; 'none' = picked bare. */
export type TreeFruit = 'apple' | 'pear' | 'plum' | 'rowan' | 'blossom' | 'none';

export const TREE_ART_KINDS: readonly TreeArtKind[] = ['oak', 'pine', 'birch', 'fruit', 'giant', 'willow'];
export const TREE_STAGES: readonly TreeStage[] = ['sapling', 'young', 'full', 'stump'];
/** Triangle cap per geometry (one tree on screen many times: keep it cheap). */
export const TREE_TRI_BUDGET = 600;

/** A material ramp: underside, sides, top. */
interface Ramp { d: PaletteName; m: PaletteName; l: PaletteName }
const R = (d: PaletteName, m: PaletteName, l: PaletteName): Ramp => ({ d, m, l });

/** The leaf colours by name (bursts of leaves; the crowns themselves are nature/foliage.ts LEAF, mixes of these). */
const LEAF_NAMES: Record<TreeArtKind, Ramp> = {
  oak: R('forest', 'green', 'lime'),
  pine: R('pine', 'forest', 'green'),
  birch: R('green', 'lime', 'lime'),
  fruit: R('forest', 'green', 'lime'),
  giant: R('pine', 'forest', 'green'),
  willow: R('forest', 'green', 'lime'),
};
const FRUIT: Record<Exclude<TreeFruit, 'none'>, Ramp> = {
  apple: R('crimson', 'red', 'rose'),
  pear: R('lime', 'butter', 'cream'),
  plum: R('plum', 'magenta', 'orchid'),
  rowan: R('rust', 'orange', 'gold'),
  blossom: R('orchid', 'rose', 'skin'),
};
/** Map a tree kind id of shared/data/trees.json (WG1) to its art kind and fruit. Unknown ids read as oak. */
export function treeArtKind(id: string): { kind: TreeArtKind; fruit: TreeFruit } {
  switch (id) {
    case 'pine': return { kind: 'pine', fruit: 'none' };
    case 'birch': case 'silver_birch': return { kind: 'birch', fruit: 'none' };
    case 'apple': case 'pear': case 'plum': case 'rowan': return { kind: 'fruit', fruit: id };
    case 'giant': case 'old_oak': case 'hollow_oak': case 'bee_tree': return { kind: 'giant', fruit: 'none' };
    case 'willow': return { kind: 'willow', fruit: 'none' };
    default: return { kind: 'oak', fruit: 'none' }; // oak, hazel, red_maple ... until they get their own art
  }
}

/** The WG1 rule stage (shared/src/realm/trees.ts TreeStage) as an art stage. */
export function treeArtStage(stage: 'sprout' | 'young' | 'grown' | 'stump'): TreeStage {
  return stage === 'sprout' ? 'sapling' : stage === 'grown' ? 'full' : stage;
}

/**
 * Everything the realm view needs for one RealmTreeView: the cached geometry key parts. `giant` (G2-2, set by the realm view on the
 * island's old giant oak, the hollow oak landmark) draws the giant art whatever the rule kind says.
 */
export function treeLook(view: { kind: string; stage: 'sprout' | 'young' | 'grown' | 'stump'; giant?: boolean }): { kind: TreeArtKind; stage: TreeStage; fruit: TreeFruit } {
  const { kind, fruit } = view.giant ? { kind: 'giant' as const, fruit: 'none' as const } : treeArtKind(view.kind);
  return { kind, stage: treeArtStage(view.stage), fruit };
}

/** Leaf colours of a kind (for the leaf burst on a hit and the falling crown), dark to light. */
export function treeLeafColors(kind: TreeArtKind): readonly PaletteName[] {
  const r = LEAF_NAMES[kind];
  return [r.d, r.m, r.l];
}

// ---------- the kinds (shapes of nature/foliage.ts, the leaf kit of the whole game) ----------

interface Built {
  soup: Soup;
  swayFrom: number;
  /** A kind's own sway weight per vertex (0..1; the willow's strands); default = by height from swayFrom. */
  swayAt?: (x: number, y: number, z: number, top: number) => number;
}
const soup = (): Soup => ({ pos: [], nrm: [], col: [] });

/** One dome of a crown: place, half width, height of its top, leaves round it, rows of leaves, turn. */
type Dome = readonly [x: number, y: number, z: number, r: number, h: number, n: number, rows: 1 | 2, yaw: number];
function crown(out: Soup, list: readonly Dome[], s: number, tone: LeafTone, seed: number): void {
  list.forEach(([x, y, z, r, h, n, rows, yaw], i) => leafDome(out, x * s, y * s, z * s, { rx: r * s, ry: h * s, n, rows, yaw, seed: seed + i * 7 }, tone));
}
/** What grows at the foot of a big tree: a few blades and a pebble or two (it stands IN the ground, not on it). */
function footing(out: Soup, r: number, seed: number, pebbles = 2): void {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9 + seed;
    blade(out, Math.cos(a) * r, 0, Math.sin(a) * r, a, 0.2 + 0.08 * dent(i, seed), 0.08, 0.1, LEAF.bush.lo, LEAF.bush.hi);
  }
  for (let i = 0; i < pebbles; i++) pebble(out, Math.cos(i * 2.6 + seed + 1) * r, 0, Math.sin(i * 2.6 + seed + 1) * r, 0.1 - i * 0.025, seed + i);
}
const thick = (r: number, s: number): number => Math.max(0.07, r * s);

const OAK_CROWN: readonly Dome[] = [
  [0, 1.72, 0, 0.92, 0.72, 7, 2, 0.2],
  [-0.72, 1.45, 0.22, 0.52, 0.5, 6, 2, 0.6],
  [0.7, 1.52, -0.26, 0.54, 0.54, 6, 2, 0.1],
  [0.22, 1.42, 0.66, 0.5, 0.46, 6, 2, 1.0],
  [-0.12, 2.18, -0.06, 0.6, 0.52, 6, 1, 0.8],
];
function oak(s: number, full: boolean): Built {
  const out = soup();
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, thick(0.27, s)], [0.02 * s, 0.4 * s, 0, thick(0.2, s)], [-0.02 * s, 1.3 * s, 0, thick(0.17, s)]], n: full ? 8 : 6, roots: 0.75 }, BARK.oak);
  if (full) for (const [x, y, z, r] of [[-0.62, 1.42, 0.2, 0.09], [0.6, 1.5, -0.24, 0.09], [0.24, 1.36, 0.52, 0.08]] as const) trunk(out, 0, 0, 0, { line: [[0, 0.8, 0, 0.1], [x, y, z, r]], n: 4 }, BARK.oak);
  crown(out, full ? OAK_CROWN : [[0, 1.6, 0, 0.95, 0.85, 6, 2, 0.2], [-0.5, 1.35, 0.3, 0.55, 0.5, 5, 1, 0.6], [0.5, 1.45, -0.2, 0.55, 0.55, 5, 1, 0]], s, LEAF.oak, 3);
  if (full) footing(out, 0.42, 2);
  return { soup: out, swayFrom: 0.9 * s };
}

/** Skirts from the ground up: height of the rim, how wide, how tall, turn. */
const PINE_SKIRTS: readonly (readonly [number, number, number, number])[] = [[0.62, 0.92, 1.05, 0], [1.08, 0.76, 0.98, 0.42], [1.54, 0.58, 0.9, 0.1], [2.0, 0.42, 0.95, 0.5]];
function pine(s: number, full: boolean): Built {
  const out = soup();
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, thick(0.19, s)], [0, 0.3 * s, 0, thick(0.14, s)], [0, 1.1 * s, 0, thick(0.11, s)]], n: 6, roots: 0.7 }, BARK.pine);
  const list = full ? PINE_SKIRTS : PINE_SKIRTS.slice(1);
  const drop = full ? 0 : 0.42;
  list.forEach(([y, r, h, turn], i) => pineSkirt(out, 0, (y - drop) * s, 0, r * s, h * s, full ? 9 - (i > 1 ? 2 : 0) : 6, turn, LEAF.pine, 5 + i));
  if (full) footing(out, 0.36, 4);
  return { soup: out, swayFrom: 0.7 * s };
}

const BIRCH_CROWN: readonly Dome[] = [
  [0.1, 1.98, 0, 0.6, 0.54, 6, 2, 0.3],
  [-0.4, 1.72, 0.16, 0.42, 0.4, 6, 1, 0.9],
  [0.42, 1.58, -0.18, 0.38, 0.36, 6, 1, 0.1],
  [-0.06, 2.4, -0.02, 0.46, 0.46, 6, 1, 0.7],
];
function birch(s: number, full: boolean): Built {
  const out = soup();
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, thick(0.15, s)], [0.01, 0.24 * s, 0, thick(0.115, s)], [0.06 * s, 1.9 * s, 0, thick(0.085, s)]], n: 6, roots: 0.45 }, BARK.birch);
  if (full) for (const [y0, x, y, z] of [[0.95, -0.4, 1.7, 0.16], [0.85, 0.42, 1.56, -0.18]] as const) trunk(out, 0, 0, 0, { line: [[0.03, y0, 0, 0.06], [x, y, z, 0.04]], n: 4 }, BARK.birch);
  birchMarks(out, 0, 0.2 * s, 0, 1.5 * s, thick(0.118, s), thick(0.09, s), full ? 7 : 3, 1, 0.05 * s);
  crown(out, full ? BIRCH_CROWN : [[0.05, 1.9, 0, 0.66, 0.7, 6, 2, 0.3], [-0.3, 1.5, 0.1, 0.4, 0.4, 5, 1, 0.8]], s, LEAF.birch, 11);
  if (full) footing(out, 0.27, 1, 1);
  return { soup: out, swayFrom: 1.2 * s };
}

const FRUIT_CROWN: readonly Dome[] = [
  [0, 1.28, 0, 0.86, 0.64, 7, 2, 0],
  [-0.46, 1.08, 0.32, 0.46, 0.42, 6, 1, 0.5],
  [0.5, 1.14, 0.2, 0.48, 0.42, 6, 1, 1.1],
  [0.04, 1.16, -0.56, 0.46, 0.4, 6, 1, 0.2],
  [-0.04, 1.62, 0.02, 0.6, 0.44, 6, 1, 0.8],
];
/** Fruit all round the crown (the camera turns): angle, height, how far out. */
const FRUIT_SPOTS: readonly (readonly [number, number, number])[] = [
  [1.5, 1.3, 0.93], [0.55, 1.12, 0.98], [2.5, 1.14, 0.95], [3.7, 1.32, 0.9], [4.75, 1.14, 0.98], [5.7, 1.34, 0.9], [1.0, 1.74, 0.6], [4.1, 1.76, 0.58],
];
/** A picked tree keeps every leaf: only the fruit is gone. */
function fruitTree(s: number, full: boolean, kind: TreeFruit): Built {
  const out = soup();
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, thick(0.22, s)], [0.03 * s, 0.32 * s, 0, thick(0.155, s)], [-0.03 * s, 1.0 * s, 0, thick(0.13, s)]], n: 6, roots: 0.7 }, BARK.oak);
  if (full) for (const [x, y, z] of [[-0.42, 1.05, 0.28], [0.46, 1.1, 0.18], [0.04, 1.12, -0.48]] as const) trunk(out, 0, 0, 0, { line: [[0, 0.6, 0, 0.08], [x, y, z, 0.06]], n: 4 }, BARK.oak);
  crown(out, full ? FRUIT_CROWN : [[0, 1.2, 0, 0.8, 0.75, 6, 2, 0], [0.3, 1.0, 0.3, 0.45, 0.4, 5, 1, 1]], s, LEAF.apple, 17);
  if (kind !== 'none') {
    const f = FRUIT[kind];
    const spots = full ? FRUIT_SPOTS : FRUIT_SPOTS.slice(0, 4);
    for (const [a, y, r] of spots) {
      const reach = r * (full ? 0.95 : 0.74) * s; // the young crown is slimmer
      const [x, z] = [Math.cos(a) * reach, Math.sin(a) * reach];
      if (kind === 'blossom') bloom(out, x * (y > 1.65 ? 0.8 : 0.92), (y - 0.02) * s, z * (y > 1.65 ? 0.8 : 0.92), full ? 0.2 : 0.14, [Math.cos(a), 0.7, Math.sin(a)], mixTone('rose', 'white', 0.45), mixTone('rose', 'orchid', 0.3), mixTone('gold', 'butter', 0.4));
      else if (kind === 'rowan') for (const [da, dy] of [[-0.09, 0], [0.09, 0.02], [0, -0.1]] as const) fruitBall(out, Math.cos(a + da) * r * s, y * s + dy, Math.sin(a + da) * r * s, 0.075, 3, mixTone(f.m, f.m, 0), mixTone(f.l, f.l, 0), mixTone(f.d, f.d, 0));
      else {
        const big = kind === 'plum' ? 0.105 : 0.125;
        fruitBall(out, x, y * s, z, big, 5, mixTone(f.m, f.m, 0), mixTone(f.m, f.l, 0.55), mixTone(f.d, f.d, 0));
        if (kind === 'pear') fruitBall(out, x, y * s + big * 0.95, z, big * 0.6, 4, mixTone(f.m, f.m, 0), mixTone(f.m, f.l, 0.55), mixTone(f.d, f.d, 0));
      }
    }
  }
  if (full && kind !== 'blossom') footing(out, 0.34, 6, 1);
  return { soup: out, swayFrom: 0.7 * s };
}

const GIANT_CROWN: readonly Dome[] = [
  [0, 2.65, 0, 1.35, 1.05, 8, 2, 0],
  [-1.15, 2.2, 0.4, 0.8, 0.72, 7, 2, 0.4],
  [1.12, 2.35, -0.42, 0.8, 0.74, 7, 2, 0.9],
  [0.7, 2.1, 0.98, 0.62, 0.55, 5, 1, 0.2],
  [-0.35, 2.15, -1.05, 0.66, 0.6, 5, 1, 0.7],
  [0.02, 3.35, -0.05, 0.82, 0.68, 7, 1, 0.5],
];
/** The old hollow tree: a wide trunk on long roots, a round-topped hole in its front, toadstools beside it. */
function giant(s: number, full: boolean): Built {
  const out = soup();
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, thick(0.6, s)], [0, 0.5 * s, 0, thick(0.47, s)], [0, 1.35 * s, 0, thick(0.4, s)], [0, 2.1 * s, 0, thick(0.42, s)]], n: full ? 10 : 6, roots: 0.6, seed: 0.3 }, BARK.oak);
  if (full) {
    for (const [x, y, z] of [[-1.05, 2.2, 0.36], [1.02, 2.3, -0.38], [0.62, 2.1, 0.88]] as const) trunk(out, 0, 0, 0, { line: [[0, 1.45, 0, 0.2], [x, y, z, 0.13]], n: 4 }, BARK.oak);
    hollow(out);
    for (const [x, z, r] of [[0.74, 0.66, 0.17], [-0.86, 0.56, 0.14]] as const) toadstool(out, x, z, r);
  }
  crown(out, full ? GIANT_CROWN : [[0, 2.5, 0, 1.4, 1.2, 7, 2, 0], [-0.9, 2.1, 0.5, 0.8, 0.7, 5, 1, 0.3], [0.9, 2.2, -0.3, 0.8, 0.7, 5, 1, 0]], s, LEAF.elm, 23);
  return { soup: out, swayFrom: 1.6 * s };
}
/** The hole of the old tree: a pointed arch of pale wood round a dark inside, lying on the front of the trunk. */
function hollow(out: Soup): void {
  const at = (x: number, y: number, up: number): readonly [number, number, number] => [x, y, 0.56 - (y - 0.2) * 0.13 - Math.abs(x) * 0.34 + up];
  const edge: readonly (readonly [number, number])[] = [[-0.23, 0.22], [-0.26, 0.6], [-0.15, 0.86], [0.02, 0.98], [0.17, 0.84], [0.25, 0.58], [0.21, 0.22]];
  const back = [0, 0.6, -2] as const;
  const [dark, deep, wood] = [mixTone('outline', 'walnut', 0.35), mixTone('outline', 'walnut', 0.1), mixTone('tan', 'sand', 0.35)];
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length]!;
    facet(out, at(0, 0.55, 0.0), at(p[0], p[1], 0.02), at(q[0], q[1], 0.02), deep, dark, dark, back, 0);
    const wide = ([x, y]: readonly [number, number]): readonly [number, number, number] => at(x * 1.35, 0.55 + (y - 0.55) * 1.22, -0.11);
    facet(out, at(p[0], p[1], 0.03), at(q[0], q[1], 0.03), wide(q), wood, wood, BARK.oak.hi, back, 0);
    facet(out, at(p[0], p[1], 0.03), wide(q), wide(p), wood, BARK.oak.hi, BARK.oak.hi, back, 0);
  });
}
function toadstool(out: Soup, x: number, z: number, r: number): void {
  trunk(out, x, 0, z, { line: [[0, 0, 0, r * 0.42], [0, r * 1.05, 0, r * 0.32]], n: 4 }, { lo: mixTone('sand', 'cream', 0.5), hi: mixTone('cream', 'white', 0.4), cut: mixTone('cream', 'white', 0.4), ring: mixTone('cream', 'white', 0.4) });
  leafDome(out, x, r * 1.0, z, { rx: r, ry: r * 0.8, n: 6, seed: 2, droop: 0, cut: 0.1 }, { lo: mixTone('sand', 'cream', 0.6), mid: mixTone('red', 'crimson', 0.25), hi: mixTone('red', 'rose', 0.35) });
}

/** The willow's domes, then its strands: two rings of long hanging leaves that nearly touch the ground, open where the trunk leans out. */
const WILLOW_CROWN: readonly Dome[] = [[0, 1.75, 0, 0.94, 0.62, 8, 1, 0], [-0.12, 2.02, 0.04, 0.6, 0.42, 6, 1, 0.5]];
const WILLOW_RIM = 1.62;
function willow(s: number, full: boolean): Built {
  const out = soup();
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, thick(0.25, s)], [0.1 * s, 0.4 * s, 0.02 * s, thick(0.18, s)], [-0.06 * s, 0.95 * s, 0, thick(0.15, s)], [0.02 * s, 2.0 * s, 0, thick(0.1, s)]], n: 6, roots: 0.8 }, BARK.oak);
  crown(out, full ? WILLOW_CROWN : [WILLOW_CROWN[0]!], s, LEAF.willow, 31);
  const [outer, inner] = full ? [13, 8] : [9, 0];
  for (let i = 0; i < outer; i++) {
    const a = (i / outer) * Math.PI * 2 + 0.1;
    strand(out, Math.cos(a) * 0.72 * s, (WILLOW_RIM + 0.2 + 0.08 * dent(i, 4)) * s, Math.sin(a) * 0.72 * s, a, (1.14 + 0.34 * dent(i, 5)) * s, 0.36 * s, 0.3 * s, LEAF.willow);
  }
  for (let i = 0; i < inner; i++) {
    const a = (i / inner) * Math.PI * 2 + 0.35;
    strand(out, Math.cos(a) * 0.42 * s, (WILLOW_RIM + 0.36) * s, Math.sin(a) * 0.42 * s, a, (1.12 + 0.25 * dent(i, 6)) * s, 0.34 * s, 0.24 * s, { ...LEAF.willow, hi: LEAF.willow.mid, mid: mixTone('forest', 'green', 0.75) });
  }
  // The strands hang from the rim: their sway grows toward the tip (a tip moves most), the dome sways by height as every crown does.
  const swayAt = (x: number, y: number, z: number, top: number): number => {
    if (Math.hypot(x, z) > 0.4 * s && y < WILLOW_RIM * s && y > 0.25 * s) return Math.min(1, 0.35 + ((WILLOW_RIM * s - y) / (WILLOW_RIM * s)) * 0.95);
    const from = 1.0 * s;
    return top > from ? Math.min(1, Math.max(0, (y - from) / (top - from))) : 0;
  };
  return { soup: out, swayFrom: 1.0 * s, swayAt };
}

const KIND_LEAF: Record<TreeArtKind, LeafTone> = { oak: LEAF.oak, pine: LEAF.pine, birch: LEAF.birch, fruit: LEAF.apple, giant: LEAF.elm, willow: LEAF.willow };
const KIND_BARK: Record<TreeArtKind, BarkTone> = { oak: BARK.oak, pine: BARK.pine, birch: BARK.birch, fruit: BARK.oak, giant: BARK.oak, willow: BARK.oak };

/** Every kind's sapling: a little heap of soil, a bent stem and a few big leaves (pine: two small skirts): something you look after. */
function sapling(kind: TreeArtKind): Built {
  const out = soup();
  const leaf = KIND_LEAF[kind];
  const soil = mixTone('walnut', 'outline', 0.15);
  trunk(out, 0, 0, 0, { line: [[0, 0, 0, 0.29], [0, 0.07, 0, 0.23], [0.01, 0.11, 0, 0.1]], n: 9, cap: true }, { lo: mixTone('walnut', 'outline', 0.55), hi: soil, cut: soil, ring: soil });
  trunk(out, 0, 0, 0, { line: [[0, 0.08, 0, 0.055], [0.03, 0.34, 0, 0.045], [0, 0.62, 0, 0.035]], n: 5 }, KIND_BARK[kind]);
  if (kind === 'pine') {
    pineSkirt(out, 0, 0.32, 0, 0.29, 0.36, 7, 0, leaf, 2);
    pineSkirt(out, 0, 0.53, 0, 0.2, 0.37, 6, 0.4, leaf, 3);
  } else {
    leafDome(out, 0.01, 0.62, 0, { rx: 0.27, ry: 0.24, n: 5, seed: 5, yaw: 0.3 }, leaf);
    leafDome(out, -0.15, 0.44, 0.08, { rx: 0.17, ry: 0.13, n: 5, seed: 6, yaw: 1 }, leaf);
    leafDome(out, 0.16, 0.5, -0.06, { rx: 0.16, ry: 0.12, n: 5, seed: 7 }, leaf);
    trunk(out, 0, 0, 0, { line: [[0.02, 0.3, 0, 0.03], [-0.15, 0.46, 0.08, 0.02]], n: 3 }, KIND_BARK[kind]);
    if (kind === 'fruit') bloom(out, 0.09, 0.8, 0.07, 0.085, [0.4, 1, 0.4], mixTone('rose', 'white', 0.45), mixTone('rose', 'orchid', 0.3), mixTone('gold', 'butter', 0.4));
  }
  return { soup: out, swayFrom: 0.2 };
}

/** What a felled tree leaves: roots that still grip the ground and a pale cut with its rings, in the kind's own bark. */
function stump(kind: TreeArtKind): Built {
  const out = soup();
  const [r, h] = kind === 'giant' ? [0.5, 0.5] : kind === 'birch' ? [0.17, 0.3] : kind === 'pine' ? [0.19, 0.28] : [0.25, 0.32];
  addStump(out, 0, 0, 0, { r, h, n: 8, seed: 1, ...(kind === 'giant' ? { caps: true } : {}) }, KIND_BARK[kind]);
  if (kind === 'birch') birchMarks(out, 0, 0.1, 0, 0.16, 0.185, 0.175, 3, 1);
  footing(out, r * 1.9, 3, 1);
  return { soup: out, swayFrom: 99 };
}

function build(kind: TreeArtKind, stage: TreeStage, fruit: TreeFruit): Built {
  if (stage === 'sapling') return sapling(kind);
  if (stage === 'stump') return stump(kind);
  const full = stage === 'full';
  switch (kind) {
    case 'oak': return oak(full ? 1 : 0.56, full);
    case 'pine': return pine(full ? 1 : 0.6, full);
    case 'birch': return birch(full ? 1 : 0.58, full);
    case 'fruit': return fruitTree(full ? 1 : 0.6, full, full || fruit === 'none' ? fruit : 'blossom');
    case 'giant': return giant(full ? 1 : 0.5, full);
    case 'willow': return willow(full ? 1 : 0.6, full);
  }
}

// ---------- geometry cache ----------

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * The ONE geometry of a tree kind at a stage (cached; never dispose it). Attributes (indexed): position, normal (smooth per blob), color (linear,
 * Endesga), sway (0 = still, 1 = the crown top). userData: { height, radius, tris }. A fruit tree's fruit: default apple at
 * full, blossom when young; 'none' = picked bare.
 */
export function treeGeometry(kind: TreeArtKind, stage: TreeStage, fruit?: TreeFruit): THREE.BufferGeometry {
  const f: TreeFruit = kind === 'fruit' ? fruit ?? (stage === 'young' ? 'blossom' : 'apple') : 'none';
  const key = `${kind}:${stage}:${f}`;
  const had = cache.get(key);
  if (had) return had;
  const { soup: list, swayFrom, swayAt } = build(kind, stage, f);
  const flat = new THREE.BufferGeometry();
  for (const [name, a] of [['position', list.pos], ['normal', list.nrm], ['color', list.col]] as const) flat.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
  const g = mergeVertices(flat, 1e-4); // corners with the same place, normal and colour are drawn once
  flat.dispose();
  g.computeBoundingBox();
  if (g.boundingBox!.min.y < 0) { // a leaning trunk dips a corner: stand it flush on the host block
    g.translate(0, -g.boundingBox!.min.y, 0);
    g.computeBoundingBox();
  }
  g.computeBoundingSphere();
  const box = g.boundingBox!;
  const top = box.max.y;
  const pos = g.getAttribute('position');
  const sway = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (swayAt) {
      sway[i] = swayAt(pos.getX(i), y, pos.getZ(i), top);
      continue;
    }
    sway[i] = top > swayFrom ? Math.min(1, Math.max(0, (y - swayFrom) / (top - swayFrom))) : 0;
  }
  g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1));
  g.userData = {
    height: top,
    radius: Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z),
    tris: g.getIndex()!.count / 3,
  };
  g.name = `tree:${key}`;
  cache.set(key, g);
  return g;
}

// ---------- the shared material (vertex colours + crown sway) ----------

/** Feed these every frame: time in seconds, amp in blocks at the crown top (0 = still, e.g. reduced motion). */
export const TREE_SWAY = { time: { value: 0 }, amp: { value: 0.04 } };

/** R22-PLACE: Midwinter snow on the crowns: 0 = none (the plain look), 1 = full caps on every upward face. The land sets it (realm3d applySeason). */
export const TREE_SNOW = { amount: { value: 0 } };

let shared: THREE.MeshStandardMaterial | null = null;

/** The ONE material of every tree (white base, the vertex colours times the instance tint). The crown sways in the vertex shader. */
export function treeMaterial(): THREE.MeshStandardMaterial {
  if (shared) return shared;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTreeTime = TREE_SWAY.time;
    sh.uniforms.uTreeAmp = TREE_SWAY.amp;
    sh.uniforms.uTreeSnow = TREE_SNOW.amount;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float sway;\nuniform float uTreeTime;\nuniform float uTreeAmp;\nvarying float vTreeUp;')
      .replace(
        '#include <begin_vertex>',
        [
          '#include <begin_vertex>',
          'vTreeUp = normal.y;',
          'float treePh = 0.0;',
          '#ifdef USE_INSTANCING',
          'treePh = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 1.37;',
          '#endif',
          'transformed.x += sin(uTreeTime * 1.5 + treePh) * uTreeAmp * sway;',
          'transformed.z += cos(uTreeTime * 1.2 + treePh * 1.3) * uTreeAmp * 0.6 * sway;',
        ].join('\n'),
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTreeSnow;\nvarying float vTreeUp;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.85, 0.92), uTreeSnow * smoothstep(0.50, 0.68, vTreeUp));');
  };
  m.customProgramCacheKey = () => 'tree-sway-2';
  shared = m;
  return m;
}

/** A plain mesh of one tree (gallery, single landmarks). The realm uses InstancedMesh(treeGeometry(...), treeMaterial(), n). */
export function treeMesh(kind: TreeArtKind, stage: TreeStage, fruit?: TreeFruit): THREE.Mesh {
  const mesh = new THREE.Mesh(treeGeometry(kind, stage, fruit), treeMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- per-instance variation (seeded by the cell, no rng) ----------

export interface TreeVariation { yaw: number; scale: number; lean: number; leanDir: number; tint: THREE.Color }

function hash3(x: number, z: number, salt: number): number {
  let h = (x * 374761393 + z * 668265263 + salt * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Stable look variety for the tree on cell (x, z): yaw in 8 steps, scale 0.9..1.1, a tiny lean, a tint near white (x vertex colours). */
export function treeVariation(x: number, z: number, salt = 0): TreeVariation {
  const a = hash3(x, z, salt);
  const b = hash3(x, z, salt + 1);
  const c = hash3(x, z, salt + 2);
  const t = hash3(x, z, salt + 3);
  const tint = new THREE.Color(0.94 + 0.08 * t, 0.95 + 0.06 * c, 0.92 + 0.08 * (1 - t)); // warmer or cooler, never a new hue
  return { yaw: Math.floor(a * 8) * (Math.PI / 4) + (b - 0.5) * 0.3, scale: 0.9 + 0.2 * b, lean: c * 0.05, leanDir: a * Math.PI * 2, tint };
}

const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();

/** The instance matrix of a tree standing at (x, y, z) (y = the host block's top) with variation v; `fall` 0..1 tips it over. */
export function treeMatrix(x: number, y: number, z: number, v: TreeVariation, out = new THREE.Matrix4(), fall = 0): THREE.Matrix4 {
  const lean = v.lean + fall * (Math.PI / 2) * 0.96;
  tmpE.set(Math.cos(v.leanDir) * lean, v.yaw, Math.sin(v.leanDir) * lean, 'YXZ');
  tmpQ.setFromEuler(tmpE);
  return out.compose(tmpP.set(x, y, z), tmpQ, tmpS.setScalar(v.scale));
}
