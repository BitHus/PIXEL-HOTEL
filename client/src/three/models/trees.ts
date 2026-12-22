// WG2 TREE ART (artist 2 Dec, docs/PLAN-WORLD-GAMEPLAY.md WG2, docs/ART-FURNITURE-3D.md CH1-CH8): the realm trees as CHUNKY
// rounded-blob builders in the doll / furniture shape language. 6 art kinds (oak, pine, birch, fruit, giant landmark, G2-2 willow) x stages
// (sapling, young, full) + a stump. Every kind/stage is ONE BufferGeometry (vertex colours, smooth soft blobs, a `sway` weight
// attribute), cached, so the realm view draws each kind/stage as one InstancedMesh with ONE shared material (treeMaterial):
// per-instance yaw / scale / tint come from treeVariation (seeded by the cell, no rng). y = 0 is the host block's top face, the
// trunk stands on (0, 0, 0), so a fall is a rotation of the instance about its foot. Colours: Endesga names only, 3 tones per
// material (underside dark, sides mid, top light; light from the top-left does the rest), never outline / ink. Draws only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { pageSearch } from '../../api/pageQuery.ts';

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

const BARK: Record<TreeArtKind, Ramp> = {
  oak: R('walnut', 'oak', 'sand'),
  pine: R('walnut', 'oak', 'clay'),
  birch: R('sand', 'cream', 'white'),
  fruit: R('walnut', 'oak', 'tan'),
  giant: R('walnut', 'oak', 'sand'),
  willow: R('walnut', 'clay', 'tan'), // G2-2: a greyer, softer bark than the oak
};
const LEAF: Record<TreeArtKind, Ramp> = {
  oak: R('forest', 'green', 'lime'),
  pine: R('pine', 'forest', 'green'),
  birch: R('green', 'lime', 'butter'),
  fruit: R('forest', 'green', 'lime'),
  giant: R('pine', 'forest', 'green'), // L6 (3 Dec): deep green like the other crowns (was gold); the landmark reads by its size and a few warm leaves
  willow: R('forest', 'green', 'lime'),
};
/** G2-2 willow drapes: green sides, lime tops, BUTTER on the underside, so every hanging strand ends in a pale gold tip (0 extra tris). */
const DRAPE = R('butter', 'green', 'lime');
// DEV ONLY (R4 owner question, three-models.html?giantLeaf=green): the giant with the oak's green ramp, for a side-by-side. Never in the game.
if (typeof location !== 'undefined' && location.pathname.endsWith('three-models.html') && new URLSearchParams(pageSearch()).get('giantLeaf') === 'green') LEAF.giant = R('forest', 'green', 'lime');
const FRUIT: Record<Exclude<TreeFruit, 'none'>, Ramp> = {
  apple: R('crimson', 'red', 'rose'),
  pear: R('lime', 'butter', 'cream'),
  plum: R('plum', 'magenta', 'orchid'),
  rowan: R('rust', 'orange', 'gold'),
  blossom: R('orchid', 'rose', 'skin'),
};
const WARM_LEAF = R('rust', 'orange', 'butter');
const CUT = R('oak', 'sand', 'cream'); // the stump's cut face (rings)
const BIRCH_MARK = R('dusk', 'slate', 'steel');
const HOLLOW = R('walnut', 'walnut', 'walnut');
const CAP = R('crimson', 'red', 'rose'); // the giant's toadstools
const SOIL = R('walnut', 'walnut', 'oak'); // the sapling's mound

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
  const r = LEAF[kind];
  return [r.d, r.m, r.l];
}

// ---------- the blob: a rounded, tapered block (squircle rings, a soft dome top and bottom) ----------

interface BlobOpts {
  w: number; h: number; d: number;
  /** Top width / depth (a taper); default = bottom. */
  wt?: number; dt?: number;
  /** Edge rounding (top and bottom); 0 = a column with flat ends (n x 4 tris instead of n x 8). */
  r?: number;
  /** Points per ring (a multiple of 2): default 12 for a big round blob, else 8. Cheap parts: 6. */
  n?: number;
  x?: number; y?: number; z?: number;
  ry?: number; rz?: number; rx?: number;
}

/** n points around a rounded rectangle of half sizes a, b (a squircle: a block with soft corners). */
function ring(a: number, b: number, y: number, n: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const pw = 0.6; // 1 = an ellipse, lower = a squarer block
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    out.push(new THREE.Vector3(Math.max(0, a) * Math.sign(c) * Math.abs(c) ** pw, y, Math.max(0, b) * Math.sign(s) * Math.abs(s) ** pw));
  }
  return out;
}

/**
 * One blob as an indexed geometry with SMOOTH normals (a soft pillow; a column keeps flat ends), coloured per vertex from its
 * ramp by the slope: underside dark, sides mid, top light.
 */
function blob(o: BlobOpts, ramp: Ramp): THREE.BufferGeometry {
  const { w, h, d } = o;
  const wt = o.wt ?? w;
  const dt = o.dt ?? d;
  const r = Math.max(0, Math.min(o.r ?? 0, h / 2.1, Math.min(w, d, wt, dt) / 2.1));
  const n = o.n ?? (r > 0 && Math.min(w, d) >= 0.9 ? 12 : 8);
  const at = (y: number): [number, number] => [(w + (wt - w) * (y / h)) / 2, (d + (dt - d) * (y / h)) / 2];
  const rings: THREE.Vector3[][] = [];
  if (r > 0) {
    const [a0, b0] = at(0);
    const [a1, b1] = at(r);
    const [a2, b2] = at(h - r);
    const [a3, b3] = at(h);
    rings.push(ring(a0 - r * 0.9, b0 - r * 0.9, 0, n));
    rings.push(ring(a1, b1, r, n));
    rings.push(ring(a2, b2, h - r, n));
    rings.push(ring(a3 - r * 0.9, b3 - r * 0.9, h, n));
  } else {
    const [a0, b0] = at(0);
    const [a3, b3] = at(h);
    rings.push(ring(a0, b0, 0, n));
    rings.push(ring(a3, b3, h, n));
  }
  // Vertices: the rings, then the two cap centres; a column (r = 0) gets its own cap rings so its ends stay flat.
  const verts: THREE.Vector3[] = [];
  const idx: number[] = [];
  const ringAt: number[] = rings.map((rg) => { const at0 = verts.length; verts.push(...rg); return at0; });
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      const lo = ringAt[i]!;
      const hi = ringAt[i + 1]!;
      idx.push(lo + j, lo + k, hi + k, lo + j, hi + k, hi + j);
    }
  }
  const capRing = (i: number): number => {
    if (r > 0) return ringAt[i]!;
    const at0 = verts.length;
    verts.push(...rings[i]!.map((v) => v.clone()));
    return at0;
  };
  const bot = capRing(0);
  const top = capRing(rings.length - 1);
  const cb = verts.push(new THREE.Vector3(0, 0, 0)) - 1;
  const ct = verts.push(new THREE.Vector3(0, h, 0)) - 1;
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    idx.push(cb, bot + k, bot + j, ct, top + j, top + k);
  }
  // Placement, then every triangle wound outward (convex: away from the middle), degenerate slivers dropped.
  const mx = new THREE.Matrix4().compose(
    new THREE.Vector3(o.x ?? 0, o.y ?? 0, o.z ?? 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  for (const v of verts) v.applyMatrix4(mx);
  const centre = new THREE.Vector3(0, h / 2, 0).applyMatrix4(mx);
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const nv = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const tri: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const [ia, ib, ic] = [idx[t]!, idx[t + 1]!, idx[t + 2]!];
    const [va, vb, vc] = [verts[ia]!, verts[ib]!, verts[ic]!];
    nv.crossVectors(e1.subVectors(vb, va), e2.subVectors(vc, va));
    if (nv.lengthSq() < 1e-10) continue;
    mid.copy(va).add(vb).add(vc).multiplyScalar(1 / 3).sub(centre);
    if (nv.dot(mid) < 0) tri.push(ia, ic, ib);
    else tri.push(ia, ib, ic);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts.flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  const nor = g.getAttribute('normal');
  const cl = { d: new THREE.Color(hex(ramp.d)), m: new THREE.Color(hex(ramp.m)), l: new THREE.Color(hex(ramp.l)) };
  const col = new Float32Array(verts.length * 3);
  for (let i = 0; i < verts.length; i++) {
    const ny = nor.getY(i);
    const tone = ny > 0.62 ? cl.l : ny < -0.3 ? cl.d : cl.m;
    col.set([tone.r, tone.g, tone.b], i * 3);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

// ---------- the kinds ----------

type Parts = THREE.BufferGeometry[];
interface Built {
  parts: Parts;
  swayFrom: number;
  /** A kind's own sway weight per vertex (0..1; the willow's drape tips); default = by height from swayFrom. */
  swayAt?: (x: number, y: number, z: number, top: number) => number;
}

/** Scale a blob's sizes and place (a young tree is the full tree, smaller, with fewer blobs). */
function sc(o: BlobOpts, s: number): BlobOpts {
  const k = (v: number | undefined): number | undefined => (v === undefined ? undefined : v * s);
  return { ...o, w: o.w * s, h: o.h * s, d: o.d * s, wt: k(o.wt), dt: k(o.dt), r: k(o.r), x: k(o.x), y: k(o.y), z: k(o.z) };
}

/** Trunk thickness never drops under CH1 (0.12), also on a small tree. */
function trunk(o: BlobOpts, s: number): BlobOpts {
  const t = sc(o, s);
  const fat = (v: number | undefined): number | undefined => (v === undefined ? undefined : Math.max(0.14, v));
  return { ...t, w: fat(t.w)!, d: fat(t.d)!, wt: fat(t.wt), dt: fat(t.dt) };
}

const OAK_CANOPY: BlobOpts[] = [
  { w: 1.45, h: 1.1, d: 1.35, r: 0.4, y: 1.15 },
  { w: 1.0, h: 0.86, d: 0.95, r: 0.34, x: -0.7, y: 1.05, z: 0.2, ry: 0.3 },
  { w: 0.96, h: 0.82, d: 0.9, r: 0.32, x: 0.68, y: 1.25, z: -0.3, ry: -0.25 },
  { w: 1.0, h: 0.8, d: 0.95, r: 0.34, x: -0.1, y: 1.95, z: -0.05, ry: 0.4 },
  { w: 0.8, h: 0.68, d: 0.78, r: 0.28, x: 0.32, y: 1.1, z: 0.66, ry: 0.15 },
];

function oak(s: number, blobs: number, detail: boolean): Built {
  const parts: Parts = [];
  parts.push(blob(trunk({ w: 0.46, wt: 0.32, h: 1.35, d: 0.42, dt: 0.3 }, s), BARK.oak));
  if (detail) {
    parts.push(blob({ w: 0.46, wt: 0.2, h: 0.2, d: 0.2, x: 0.2, z: 0.12, ry: -0.5 }, BARK.oak)); // root
    parts.push(blob({ w: 0.42, wt: 0.18, h: 0.18, d: 0.2, x: -0.2, z: -0.14, ry: -0.6 }, BARK.oak)); // root
  }
  for (const b of OAK_CANOPY.slice(0, blobs)) parts.push(blob(sc(b, s), LEAF.oak));
  return { parts, swayFrom: 0.9 * s };
}

const PINE_TIERS: BlobOpts[] = [
  { w: 1.55, wt: 1.0, h: 0.62, d: 1.55, dt: 1.0, r: 0.16, y: 0.62 },
  { w: 1.2, wt: 0.72, h: 0.6, d: 1.2, dt: 0.72, r: 0.15, y: 1.16, ry: Math.PI / 4 },
  { w: 0.9, wt: 0.48, h: 0.56, d: 0.9, dt: 0.48, r: 0.13, y: 1.66 },
  { w: 0.56, wt: 0.2, h: 0.52, d: 0.56, dt: 0.2, r: 0.1, y: 2.12, ry: Math.PI / 4 },
];

function pine(s: number, tiers: number, detail: boolean): Built {
  const parts: Parts = [];
  parts.push(blob(trunk({ w: 0.32, wt: 0.24, h: 1.2, d: 0.32, dt: 0.24 }, s), BARK.pine));
  if (detail) parts.push(blob({ w: 0.42, wt: 0.2, h: 0.16, d: 0.18, x: 0.12, z: 0.1, ry: 0.7 }, BARK.pine));
  const list = tiers >= 4 ? PINE_TIERS : PINE_TIERS.slice(PINE_TIERS.length - tiers);
  const drop = tiers >= 4 ? 0 : PINE_TIERS[PINE_TIERS.length - tiers]!.y! - 0.42; // a young pine keeps its tiers low
  for (const t of list) parts.push(blob(sc({ ...t, y: t.y! - drop }, s * 1.15), LEAF.pine));
  return { parts, swayFrom: 0.7 * s };
}

const BIRCH_CANOPY: BlobOpts[] = [
  { w: 1.0, h: 0.82, d: 0.92, r: 0.26, x: 0.12, y: 1.5 },
  { w: 0.78, h: 0.7, d: 0.76, r: 0.22, x: -0.32, y: 2.02, z: 0.12, ry: 0.5 },
  { w: 0.64, h: 0.56, d: 0.62, r: 0.2, x: -0.46, y: 1.38, z: -0.22, ry: -0.3 },
  { w: 0.54, h: 0.48, d: 0.52, r: 0.18, x: 0.26, y: 2.42, z: -0.1, ry: 0.2 },
];

function birch(s: number, blobs: number, detail: boolean): Built {
  const parts: Parts = [];
  parts.push(blob(trunk({ w: 0.26, wt: 0.2, h: 1.95, d: 0.26, dt: 0.2 }, s), BARK.birch));
  // Dark bark marks: small plates proud of the trunk (front, side, back), the birch's tell even at phone size.
  const marks: [number, number, number, number][] = detail
    ? [[0.36, 0, 0.12, 0], [0.78, 0.11, 0, Math.PI / 2], [1.16, 0, 0.11, 0.2], [0.55, 0, -0.12, 0]]
    : [[0.5, 0, 0.1, 0]];
  for (const [y, x, z, ry] of marks) parts.push(blob({ w: 0.16, h: 0.06, d: 0.05, n: 6, x: x * s, y: y * s, z: z * s, ry }, BIRCH_MARK));
  for (const b of BIRCH_CANOPY.slice(0, blobs)) parts.push(blob(sc(b, s), LEAF.birch));
  return { parts, swayFrom: 1.2 * s };
}

const FRUIT_CANOPY: BlobOpts[] = [
  { w: 1.6, h: 0.82, d: 1.45, r: 0.3, y: 0.85 },
  { w: 1.05, h: 0.66, d: 1.0, r: 0.26, x: -0.22, y: 1.48, z: -0.08, ry: 0.35 },
  { w: 0.84, h: 0.58, d: 0.8, r: 0.22, x: 0.52, y: 1.36, z: 0.3, ry: -0.2 },
  { w: 0.72, h: 0.52, d: 0.7, r: 0.2, x: 0.18, y: 0.98, z: -0.7, ry: 0.1 },
];
/** Fruit spots on the canopy skin, most on the front half (the camera side). */
const FRUIT_SPOTS: [number, number, number][] = [
  [-0.48, 1.1, 0.74], [0.36, 1.0, 0.78], [0.04, 1.5, 0.66], [0.86, 1.22, 0.24], [0.66, 1.66, 0.72], [-0.84, 1.3, 0.0],
];

function fruitTree(s: number, blobs: number, fruit: TreeFruit, spots: number): Built {
  const parts: Parts = [];
  parts.push(blob(trunk({ w: 0.4, wt: 0.3, h: 1.0, d: 0.38, dt: 0.28, rz: 0.06 }, s), BARK.fruit));
  for (const b of FRUIT_CANOPY.slice(0, blobs)) parts.push(blob(sc(b, s), LEAF.fruit));
  if (fruit !== 'none') {
    const big = fruit === 'rowan' || fruit === 'blossom' ? 0.18 : 0.26;
    for (const [x, y, z] of FRUIT_SPOTS.slice(0, spots)) parts.push(blob({ w: big, h: big, d: big, r: big * 0.45, n: 6, x: x * s, y: y * s - big / 2, z: z * s, ry: x }, FRUIT[fruit]));
  }
  return { parts, swayFrom: 0.7 * s };
}

const GIANT_CANOPY: BlobOpts[] = [
  { w: 2.6, h: 1.35, d: 2.4, r: 0.42, y: 1.85 },
  { w: 1.6, h: 1.1, d: 1.55, r: 0.36, n: 8, x: -1.25, y: 1.7, z: 0.42, ry: 0.3 },
  { w: 1.5, h: 1.0, d: 1.45, r: 0.34, n: 8, x: 1.15, y: 2.0, z: -0.5, ry: -0.2 },
  { w: 1.75, h: 1.05, d: 1.6, r: 0.36, n: 8, x: 0.05, y: 2.95, z: -0.1, ry: 0.45 }, // n 8 (was 12): keeps the warm highlights inside TREE_TRI_BUDGET
  { w: 1.1, h: 0.82, d: 1.05, r: 0.28, n: 8, x: 0.85, y: 1.7, z: 0.95, ry: 0.1 },
];

function giant(s: number, blobs: number, detail: boolean): Built {
  const parts: Parts = [];
  parts.push(blob(trunk({ w: 0.95, wt: 0.66, h: 2.0, d: 0.9, dt: 0.62 }, s), BARK.giant));
  if (detail) {
    // Three big root flares, a hollow in the front, two toadstools on the roots: the landmark you recognise from far away.
    for (const [x, z, ry] of [[0.42, 0.3, -0.6], [-0.48, 0.2, 0.55], [0.1, -0.48, 1.5]] as const) {
      parts.push(blob({ w: 0.78, wt: 0.3, h: 0.36, d: 0.34, dt: 0.3, n: 6, x, z, ry }, BARK.giant));
    }
    parts.push(blob({ w: 0.3, wt: 0.22, h: 0.4, d: 0.12, x: -0.06, y: 0.46, z: 0.4 }, HOLLOW));
    parts.push(blob({ w: 0.34, wt: 0.2, h: 0.14, d: 0.34, dt: 0.2, n: 6, x: 0.72, y: 0.12, z: 0.62 }, CAP));
    parts.push(blob({ w: 0.26, wt: 0.14, h: 0.12, d: 0.26, dt: 0.14, n: 6, x: -0.82, y: 0.06, z: 0.5 }, CAP));
  }
  for (const b of GIANT_CANOPY.slice(0, blobs)) parts.push(blob(sc(b, s), LEAF.giant));
  if (detail) {
    // a few warm autumn leaves as highlights on the crown (small, so the crown stays green)
    for (const [x, y, z] of [[0.55, 2.55, 1.05], [-0.7, 3.2, 0.5], [1.25, 2.3, -0.2]] as const) parts.push(blob(sc({ w: 0.3, h: 0.18, d: 0.28, n: 5, x, y, z }, s), WARM_LEAF));
  }
  return { parts, swayFrom: 1.6 * s };
}

/** G2-2 WILLOW: the low dome (wide, flat; a smaller top blob) and its hanging drapes round the rim, by angle (rad, 0 = +x, PI/2 = the
 * camera side) and length. The front keeps a gap so the leaning trunk shows. */
const WILLOW_DOME: BlobOpts[] = [
  { w: 2.1, h: 0.86, d: 1.95, r: 0.36, y: 1.22 },
  { w: 1.3, h: 0.58, d: 1.2, r: 0.24, n: 8, x: -0.12, y: 1.86, z: 0.04, ry: 0.4 },
];
const WILLOW_DRAPES: readonly [number, number][] = [
  [0.2, 1.06], [1.05, 0.8], [2.1, 1.12], [2.85, 0.9], [3.85, 1.08], [5.15, 0.94],
];
/** Below this height a willow vertex out on the rim is a drape (its tip sways most). */
const WILLOW_DRAPE_TOP = 1.45;

function willow(s: number, domes: number, drapes: number): Built {
  const parts: Parts = [];
  parts.push(blob(trunk({ w: 0.44, wt: 0.3, h: 1.3, d: 0.42, dt: 0.3, rz: 0.14, x: -0.06 }, s), BARK.willow));
  if (s >= 1) parts.push(blob({ w: 0.44, wt: 0.2, h: 0.18, d: 0.2, n: 6, x: 0.18, z: 0.14, ry: -0.6 }, BARK.willow)); // root
  for (const b of WILLOW_DOME.slice(0, domes)) parts.push(blob(sc(b, s), LEAF.willow));
  for (const [a, len] of WILLOW_DRAPES.slice(0, drapes)) {
    const L = len * s;
    const top = (WILLOW_DRAPE_TOP + 0.12) * s;
    parts.push(
      blob(
        // A strand: thin at the tip, wider where it joins the dome, the tip flared a little outward (rx), so it reads as hanging leaves.
        { w: 0.2 * s, wt: 0.46 * s, h: L, d: 0.14 * s, dt: 0.3 * s, r: 0.06 * s, n: 6, x: Math.cos(a) * 1.0 * s, y: top - L, z: Math.sin(a) * 0.88 * s, ry: -(a + Math.PI / 2), rx: 0.14 },
        DRAPE,
      ),
    );
  }
  // The drapes hang from the rim: their sway grows toward the tip (a tip moves most), the dome sways by height as every crown does.
  const swayAt = (x: number, y: number, z: number, top: number): number => {
    const out = Math.hypot(x / 0.98, z / 0.86) > 0.62 * s;
    if (out && y < WILLOW_DRAPE_TOP * s) return Math.min(1, 0.45 + ((WILLOW_DRAPE_TOP * s - y) / (WILLOW_DRAPE_TOP * s)) * 0.9);
    const from = 1.0 * s;
    return top > from ? Math.min(1, Math.max(0, (y - from) / (top - from))) : 0;
  };
  return { parts, swayFrom: 1.0 * s, swayAt };
}

/** Every kind's sapling: a soil mound, a stem of the kind's bark and two small leaf blobs (pine: two tiny tiers). */
function sapling(kind: TreeArtKind): Built {
  const parts: Parts = [];
  const leaf = LEAF[kind];
  parts.push(blob({ w: 0.6, wt: 0.42, h: 0.1, d: 0.56, dt: 0.38, r: 0.04 }, SOIL));
  const S = 1.4; // big enough to read on a phone: a planted sapling is something you look after
  const put = (o: BlobOpts, rp: Ramp): void => { parts.push(blob(sc(o, S), rp)); };
  put({ w: 0.12, h: 0.42, d: 0.12, y: 0.04 }, BARK[kind]);
  if (kind === 'pine') {
    put({ w: 0.4, wt: 0.22, h: 0.22, d: 0.4, dt: 0.22, r: 0.06, y: 0.24 }, leaf);
    put({ w: 0.26, wt: 0.1, h: 0.22, d: 0.26, dt: 0.1, r: 0.05, y: 0.42, ry: Math.PI / 4 }, leaf);
  } else {
    put({ w: 0.36, h: 0.28, d: 0.32, r: 0.1, x: 0.04, y: 0.38, ry: 0.3 }, leaf);
    put({ w: 0.24, h: 0.2, d: 0.22, r: 0.08, x: -0.16, y: 0.28, z: 0.06, ry: -0.4 }, leaf);
    if (kind === 'fruit') put({ w: 0.12, h: 0.12, d: 0.12, r: 0.05, x: 0.12, y: 0.6, z: 0.08 }, FRUIT.blossom);
    if (kind === 'giant') put({ w: 0.14, h: 0.12, d: 0.12, r: 0.05, x: 0.06, y: 0.64, z: 0.02 }, R('orange', 'gold', 'butter')); // a gold leaf: the old tree's seedling
  }
  return { parts, swayFrom: 0.12 };
}

/** The stump after a fell: the kind's bark, a light cut face with a darker heart ring, one root. */
function stump(kind: TreeArtKind): Built {
  const big = kind === 'giant' ? 1.9 : kind === 'birch' ? 0.75 : kind === 'pine' ? 0.85 : 1;
  const parts: Parts = [];
  const w = 0.56 * big;
  const h = kind === 'giant' ? 0.55 : 0.32;
  parts.push(blob({ w: w * 1.08, wt: w * 0.94, h, d: w, dt: w * 0.9 }, BARK[kind]));
  parts.push(blob({ w: w * 0.8, h: 0.04, d: w * 0.74, y: h - 0.02 }, CUT));
  parts.push(blob({ w: w * 0.3, h: 0.05, d: w * 0.28, y: h - 0.02 }, R('oak', 'oak', 'tan')));
  parts.push(blob({ w: w * 1.0, wt: w * 0.4, h: h * 0.5, d: w * 0.42, dt: w * 0.36, x: w * 0.38, z: w * 0.22, ry: -0.6 }, BARK[kind]));
  return { parts, swayFrom: 99 };
}

function build(kind: TreeArtKind, stage: TreeStage, fruit: TreeFruit): Built {
  if (stage === 'sapling') return sapling(kind);
  if (stage === 'stump') return stump(kind);
  const full = stage === 'full';
  switch (kind) {
    case 'oak': return full ? oak(1, 5, true) : oak(0.56, 3, false);
    case 'pine': return full ? pine(1, 4, true) : pine(0.6, 3, false);
    case 'birch': return full ? birch(1, 4, true) : birch(0.58, 2, false);
    case 'fruit': return full ? fruitTree(1, 4, fruit, 5) : fruitTree(0.6, 2, fruit === 'none' ? 'none' : 'blossom', 3);
    case 'giant': return full ? giant(1, 5, true) : giant(0.5, 3, false);
    case 'willow': return full ? willow(1, 2, 6) : willow(0.6, 1, 4);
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
  const { parts, swayFrom, swayAt } = build(kind, stage, f);
  const g = mergeGeometries(parts, false)!; // indexed, smooth normals per blob (soft pillows), parts never share vertices
  for (const p of parts) p.dispose();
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
