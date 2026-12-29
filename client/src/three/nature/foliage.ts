// THE LEAF KIT (24 Dec, model sheet v3-bomen): the shapes every tree, bush and stump of the game is made of, so the town, the woodland and
// your land grow the same plants. CROWNS are sculpted and painted in Blender (art-src/blender/build_trees.py): soft clumps with a light scalloped
// cap and dark gaps, painted into ONE atlas (assets/models/leaves.webp) as a map seen from the crown's middle, on smooth low meshes in four levels
// of detail (crownShapes.ts: about 300, 115, 50 and 25 triangles). A FIR is a stack of painted scalloped shelves, the BERRY BUSH a dome of painted
// pointed leaves, TRUNKS carry painted bark (grooves, the dashes of a birch; no knot). Everything goes into a plain triangle list (positions, normals,
// linear vertex colours, atlas uv) in ONE static mesh; callers instance or bake it. The atlas is a share of the vertex colour (1 = the sunlit
// leaf), so seasons only change vertex colours. WINTER (25 Dec, sheet winterbomen) is the lower half of the same atlas: every tile again with
// thick pillows of snow on the TOP of some clumps, at least 60% green, in its true colours (white vertex colours; same meshes, same shape). Builders take it with
// `snow`; materials that snow at run time (land, park, wood) lay it over the summer crown with LEAF_SNOW_GLSL. The atlas' corner texel is white: a mesh without uv looks as it always did. Every material that
// draws this kit needs `map: leafTexture()`. leafDome, the older cap of pointed leaves, stays for small crops and pots only.
// Colours are clean neutral greens and grey-browns, each kind its own; the light of the place adds the warmth. Looks only, no Math.random.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import leavesUrl from '../../assets/models/leaves.webp'; // the PNG of build_trees.py as webp quality 92 (art-src/blender/leaves-webp.mjs keeps the corner white)
import { CORE, type CrownShape, MESHES, type Tile, TILES } from './crownShapes.ts';

/** Non-indexed triangles: positions, normals, linear colours (the same shape as woodlandKit's TriMesh). */
export interface Soup {
  pos: number[];
  nrm: number[];
  col: number[];
  /** The place in the leaf atlas; corners past its end (or without it) are plain. */
  uv?: number[];
}

let atlas: THREE.Texture | null = null;
/** The painted crowns, shelves and bark (one atlas of 1024 x 1536, shared, never freed). White until the picture is in. */
export function leafTexture(): THREE.Texture {
  if (atlas) return atlas;
  const t = (atlas = new THREE.Texture());
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  if (typeof document === 'undefined') return t; // unit tests
  const dot = document.createElement('canvas');
  dot.width = dot.height = 1;
  const pen = dot.getContext('2d');
  if (pen) {
    pen.fillStyle = '#ffffff';
    pen.fillRect(0, 0, 1, 1);
  }
  t.image = dot;
  t.needsUpdate = true;
  const img = new Image();
  img.onload = () => {
    t.dispose(); // another size: a new upload
    t.image = img;
    t.needsUpdate = true;
  };
  img.src = leavesUrl;
  return t;
}
const GRID = 4;
/** Rows of the atlas: three of summer, three of winter. */
const ROWS = 6;
/** How much lower (in v) the same place lies under snow. */
export const WINTER_V = 0.5;
/** GLSL: leafSnow(map, uv) = the snow on this place of a crown (rgb) and whether it lies there (a: 0..1, bark never); a = -1 = no leaf picture here (plain colour). */
export const LEAF_SNOW_GLSL = `
vec4 leafSnow(sampler2D leaves, vec2 at) {
  vec3 w = texture2D(leaves, at + vec2(0.0, ${WINTER_V.toFixed(1)})).rgb;
  // Under the two bark tiles lie the town's painted doors and windows (square/townPictures3d.ts), not snow.
  bool bark = at.x > 0.5 && at.y > 0.33334 && at.y < 0.5;
  return vec4(w, at.x + at.y < 0.006 ? -1.0 : bark ? 0.0 : smoothstep(0.55, 0.85, w.b / max(w.g, 0.01)));
}`;
const MAP_R = 0.47;
/** A place inside a tile (0..1 both ways). */
function tileUv(tile: Tile, u: number, v: number): [number, number] {
  const i = TILES.indexOf(tile);
  return [((i % GRID) + u) / GRID, (Math.floor(i / GRID) + v) / ROWS];
}
/** Where a direction from the crown's middle lies on its painted map (the formula of build_trees.py tile_dirs). */
function crownUv(tile: Tile, x: number, y: number, z: number): [number, number] {
  const flat = Math.hypot(x, z);
  const th = Math.atan2(flat, y);
  const knee = (Math.PI * 2) / 3;
  const r = MAP_R * (th < knee ? (th / knee) * 0.85 : 0.85 + ((th - knee) / (Math.PI - knee)) * 0.15);
  return flat < 1e-6 ? tileUv(tile, 0.5, 0.5) : tileUv(tile, 0.5 + (x / flat) * r, 0.5 + (z / flat) * r);
}
/** The mesh draws the first `seen` corners of its geometry and throws its shadow with the `cast` corners behind them (a plain, lighter body). */
export function castWith(m: THREE.Mesh, seen: number, cast: number): void {
  const g = m.geometry;
  g.setDrawRange(0, seen);
  m.onBeforeShadow = () => g.setDrawRange(seen, cast);
  m.onAfterShadow = () => g.setDrawRange(0, seen);
}
/** Fills up what was pushed without a place in the atlas. */
export function padUv(s: Soup): number[] {
  const uv = (s.uv ??= []);
  while (uv.length < (s.pos.length / 3) * 2) uv.push(0);
  return uv;
}
/** The one way from a triangle list to a geometry. */
export function soupGeo(s: Soup): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3));
  if (s.uv?.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(padUv(s), 2));
  return g;
}
type V = readonly [number, number, number];
export type Tone = THREE.Color;
/** Dark underside and gaps, the leaf, the sunlit top. */
export interface LeafTone { lo: Tone; mid: Tone; hi: Tone }

const cache = new Map<string, Tone>();
/** A cached mix of two palette colours (never change the result). */
export function mixTone(a: PaletteName, b: PaletteName, t: number): Tone {
  const k = `${a}${b}${t}`;
  let c = cache.get(k);
  if (!c) cache.set(k, (c = new THREE.Color(hex(a)).lerp(new THREE.Color(hex(b)), t)));
  return c;
}
/** A leaf tone from palette names, for callers that swap leaves by season. */
export const leafTone = (lo: PaletteName, mid: PaletteName, hi: PaletteName): LeafTone => ({ lo: mixTone(lo, mid, 0.25), mid: mixTone(mid, lo, 0.15), hi: mixTone(mid, hi, 0.45) });

/** A mix with a touch of a third colour: how the kinds get their own green. */
const tint = (a: PaletteName, b: PaletteName, t: number, c: PaletteName, k: number): Tone => mixTone(a, b, t).clone().lerp(mixTone(c, c, 0), k);
export const LEAF: Readonly<Record<'oak' | 'elm' | 'pine' | 'birch' | 'apple' | 'pear' | 'plum' | 'rowan' | 'blossom' | 'willow' | 'bush' | 'fern', LeafTone>> = {
  oak: { lo: mixTone('pine', 'forest', 0.85), mid: mixTone('forest', 'green', 0.85), hi: tint('green', 'lime', 0.75, 'gold', 0.09) },
  elm: { lo: mixTone('pine', 'forest', 0.4), mid: tint('forest', 'green', 0.45, 'sky', 0.05), hi: tint('green', 'lime', 0.3, 'gold', 0.03) },
  pine: { lo: mixTone('pine', 'forest', 0.15), mid: tint('pine', 'forest', 0.7, 'sky', 0.03), hi: tint('forest', 'green', 0.95, 'sky', 0.05) },
  birch: { lo: mixTone('green', 'lime', 0.2), mid: tint('green', 'lime', 0.85, 'butter', 0.1), hi: tint('lime', 'lime', 0, 'gold', 0.2) },
  apple: { lo: mixTone('forest', 'green', 0.8), mid: mixTone('green', 'lime', 0.55), hi: tint('lime', 'lime', 0, 'gold', 0.12) },
  pear: { lo: mixTone('forest', 'green', 0.9), mid: tint('green', 'lime', 0.5, 'cream', 0.08), hi: tint('lime', 'lime', 0, 'butter', 0.35) },
  plum: { lo: mixTone('pine', 'plum', 0.55), mid: tint('forest', 'plum', 0.6, 'orchid', 0.14), hi: tint('plum', 'orchid', 0.55, 'sand', 0.22) },
  rowan: { lo: mixTone('pine', 'forest', 0.9), mid: tint('forest', 'green', 0.85, 'gold', 0.03), hi: tint('green', 'lime', 0.45, 'gold', 0.05) },
  blossom: { lo: mixTone('orchid', 'rose', 0.35), mid: tint('rose', 'white', 0.35, 'orchid', 0.12), hi: mixTone('rose', 'white', 0.78) },
  willow: { lo: tint('forest', 'green', 0.75, 'steel', 0.06), mid: tint('green', 'lime', 0.4, 'silver', 0.08), hi: tint('green', 'lime', 0.8, 'cream', 0.14) },
  bush: { lo: mixTone('pine', 'forest', 0.7), mid: mixTone('forest', 'green', 0.75), hi: tint('green', 'lime', 0.55, 'gold', 0.04) },
  fern: { lo: mixTone('pine', 'forest', 0.8), mid: mixTone('forest', 'green', 0.85), hi: mixTone('green', 'lime', 0.25) },
};
/** Browns with the red taken out: living bark is grey-brown. */
const barkTone = (a: PaletteName, b: PaletteName, t: number, grey: number): Tone => mixTone(a, b, t).clone().lerp(mixTone('slate', 'tan', 0.45), grey).lerp(mixTone('forest', 'oak', 0.45), 0.2);
/** Bark, dark (foot, gaps) to light. Greyer than the wood of furniture: a living tree is not a plank. */
export interface BarkTone {
  lo: Tone; hi: Tone; cut: Tone; ring: Tone;
  /** The painted bark that lies on it (none = plain tones). */
  tile?: Tile;
}
export const BARK: Readonly<Record<'oak' | 'pine' | 'birch' | 'fruit' | 'willow', BarkTone>> = {
  oak: { lo: barkTone('walnut', 'outline', 0.45, 0.25), hi: barkTone('oak', 'tan', 0.7, 0.12), cut: mixTone('tan', 'cream', 0.6), ring: mixTone('oak', 'tan', 0.6), tile: 'bark' },
  pine: { lo: barkTone('walnut', 'outline', 0.5, 0.15), hi: barkTone('oak', 'tan', 0.35, 0.1), cut: mixTone('tan', 'cream', 0.5), ring: mixTone('oak', 'tan', 0.5), tile: 'bark' },
  fruit: { lo: barkTone('walnut', 'outline', 0.3, 0.1), hi: barkTone('oak', 'tan', 0.55, 0.05), cut: mixTone('tan', 'cream', 0.6), ring: mixTone('oak', 'tan', 0.6), tile: 'bark' },
  willow: { lo: barkTone('walnut', 'outline', 0.4, 0.5), hi: barkTone('oak', 'tan', 0.5, 0.6), cut: mixTone('tan', 'cream', 0.6), ring: mixTone('oak', 'tan', 0.6), tile: 'bark' },
  birch: { lo: mixTone('steel', 'silver', 0.35), hi: mixTone('silver', 'white', 0.75), cut: mixTone('cream', 'white', 0.3), ring: mixTone('sand', 'cream', 0.4), tile: 'birchbark' },
};
export const PEBBLE: readonly [Tone, Tone] = [mixTone('slate', 'steel', 0.35), mixTone('steel', 'silver', 0.45)];

/** Which way a bunch's side faces there: a flower lies flat on it. */
export function bunchOut(b: Bunch, a: number, up: number): V {
  const k = Math.sqrt(1 - up * up) / b.r;
  return [Math.cos(a) * k, up / b.h, Math.sin(a) * k];
}

/** A stable 0..1 hash (the same dents every time). */
export function dent(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const ea = new THREE.Vector3();
const eb = new THREE.Vector3();
const fn = new THREE.Vector3();
const tn = new THREE.Vector3();

/** One triangle, wound so it looks away from `from`; its normals lean `soft` of the way from the flat face to round about `from`. */
export function facet(out: Soup, a: V, b: V, c: V, ca: Tone, cb: Tone, cc: Tone, from: V, soft = 0.55): void {
  ea.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  eb.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  fn.crossVectors(ea, eb);
  if (fn.lengthSq() < 1e-12) return;
  fn.normalize();
  const flip = fn.x * ((a[0] + b[0] + c[0]) / 3 - from[0]) + fn.y * ((a[1] + b[1] + c[1]) / 3 - from[1]) + fn.z * ((a[2] + b[2] + c[2]) / 3 - from[2]) < 0;
  if (flip) fn.negate();
  const put = (p: V, k: Tone): void => {
    tn.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]).normalize();
    // A corner whose round normal turns away from its own face stays flat (deep notches).
    if (tn.dot(fn) < 0.05) tn.copy(fn);
    tn.multiplyScalar(soft).addScaledVector(fn, 1 - soft).normalize();
    out.pos.push(p[0], p[1], p[2]);
    out.nrm.push(tn.x, tn.y, tn.z);
    out.col.push(k.r, k.g, k.b);
  };
  put(a, ca);
  if (flip) { put(c, cc); put(b, cb); } else { put(b, cb); put(c, cc); }
}

const WHITE = new THREE.Color(1, 1, 1);

/** One rounded lump of a crown: its middle, half width and half height. */
export interface Bunch {
  x: number; y: number; z: number; r: number; h: number;
  /** Sides (default 6). */
  n?: number;
  /** 1 = a flat lump (22 triangles at 6 sides, open 16), 2 = a full one with a belly (34, open 28). */
  rows?: 1 | 2;
  /** Its own leaf colour (default: the crown's). */
  tone?: LeafTone;
}
/** One corner: place, normal, colour, atlas place. */
interface Corner { p: V; n: V; c: Tone; uv: readonly [number, number] }
/** One smooth triangle, wound so it looks the way its normals do; a normal that turns away from the face is pulled back. */
function smooth(out: Soup, a: Corner, b: Corner, c: Corner): void {
  ea.set(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]);
  eb.set(c.p[0] - a.p[0], c.p[1] - a.p[1], c.p[2] - a.p[2]);
  fn.crossVectors(ea, eb);
  if (fn.lengthSq() < 1e-13) return;
  fn.normalize();
  const flip = fn.x * (a.n[0] + b.n[0] + c.n[0]) + fn.y * (a.n[1] + b.n[1] + c.n[1]) + fn.z * (a.n[2] + b.n[2] + c.n[2]) < 0;
  if (flip) fn.negate();
  const uv = padUv(out);
  for (const k of flip ? [a, c, b] : [a, b, c]) {
    tn.set(k.n[0], k.n[1], k.n[2]).normalize();
    const d = tn.dot(fn);
    if (d < 0.05) tn.addScaledVector(fn, 0.06 - d).normalize();
    out.pos.push(k.p[0], k.p[1], k.p[2]);
    out.nrm.push(tn.x, tn.y, tn.z);
    out.col.push(k.c.r, k.c.g, k.c.b);
    uv.push(k.uv[0], k.uv[1]);
  }
}

interface Low { v: Float32Array; tri: Uint8Array }
const lows = new Map<string, Low>();
function lowMesh(shape: CrownShape, lod: Lod): Low {
  const key = shape + lod;
  let m = lows.get(key);
  if (!m) {
    const [a, b] = MESHES[key]!.map((t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)));
    const q = new Int16Array(a!.buffer);
    lows.set(key, (m = { v: Float32Array.from(q, (n, i) => n / (i % 6 < 3 ? 4000 : 32000)), tri: b! }));
  }
  return m;
}
/** 0 = close by (about 300 triangles), 1 = the hundreds (115), 2 = a wood (50), 3 = the horizon (25). */
export type Lod = 0 | 1 | 2 | 3;
export type { CrownShape } from './crownShapes.ts';
export interface CanopyOpts {
  /** Where the trunk's foot is. */
  x?: number; y?: number; z?: number;
  s?: number; yaw?: number;
  /** Pillows of snow on the tops: the winter picture, in its own colours. */
  snow?: boolean;
}
/** A whole painted crown over the foot of its trunk. */
export function canopy(out: Soup, shape: CrownShape, lod: Lod, tone: LeafTone, o: CanopyOpts = {}): void {
  put(out, shape, lod, tone.hi, o.x ?? 0, o.y ?? 0, o.z ?? 0, o.s ?? 1, o.s ?? 1, o.yaw ?? 0, o.snow ?? false);
}
/** The place of the same leaf under snow. */
const cold = (uv: readonly [number, number], snow: boolean): readonly [number, number] => (snow ? [uv[0], uv[1] + WINTER_V] : uv);
function put(out: Soup, shape: CrownShape, lod: Lod, tone: Tone, x: number, y: number, z: number, s: number, sy: number, yaw: number, snow: boolean, skip?: (p: V) => boolean): void {
  const { v, tri } = lowMesh(shape, lod);
  const core = CORE[shape];
  const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
  const c1 = snow ? WHITE : tone;
  const at: Corner[] = [];
  for (let i = 0; i < v.length; i += 6) {
    const [px, py, pz] = [v[i]!, v[i + 1]!, v[i + 2]!];
    const [nx, ny, nz] = [v[i + 3]! / s, v[i + 4]! / sy, v[i + 5]! / s];
    at.push({
      p: [x + (px * c + pz * n) * s, y + py * sy, z + (pz * c - px * n) * s], n: [nx * c + nz * n, ny, nz * c - nx * n],
      c: c1, uv: cold(crownUv(shape, px - core[0], py - core[1], pz - core[2]), snow),
    });
  }
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, d] = [at[tri[i]!]!, at[tri[i + 1]!]!, at[tri[i + 2]!]!];
    if (skip && skip(a.p) && skip(b.p) && skip(d.p)) continue;
    smooth(out, a, b, d);
  }
}

/** The point on a painted crown `a` round it and `up` (-1..1, the height of the direction from its middle), `out` 1 = on the leaves. Fruit
 *  and blooms sit there. In the crown's own space at s = 1, not turned. */
export function onCanopy(shape: CrownShape, lod: Lod, a: number, up: number, out = 1): V {
  const { v, tri } = lowMesh(shape, lod);
  const core = new THREE.Vector3(...CORE[shape]);
  const k = Math.sqrt(1 - up * up);
  const ray = new THREE.Ray(core, new THREE.Vector3(Math.cos(a) * k, up, Math.sin(a) * k));
  const p = [0, 1, 2].map(() => new THREE.Vector3());
  const hit = new THREE.Vector3();
  let far = 0;
  for (let i = 0; i < tri.length; i += 3) {
    p.forEach((q, j) => q.fromArray(v, tri[i + j]! * 6));
    if (ray.intersectTriangle(p[0]!, p[1]!, p[2]!, false, hit)) far = Math.max(far, hit.distanceTo(core));
  }
  const at = ray.at(far * out, hit);
  return [at.x, at.y, at.z];
}

export interface CrownOpts {
  seed?: number;
  /** Everything times this. */
  s?: number;
  /** Leave the undersides open (baked places whose camera never looks up). */
  open?: boolean;
  /** Pillows of snow on the tops. */
  snow?: boolean;
}
/** `count` bunches in a ring of radius R round (0, y, 0), each a little different: one tier of a crown. */
export function tier(count: number, R: number, y: number, r: number, h: number, turn = 0, rows: 1 | 2 = 2, n = 6): Bunch[] {
  return Array.from({ length: count }, (_v, i) => {
    const d = (k: number): number => dent(i, Math.round((R + y) * 50), k) - 0.5;
    const a = ((i + d(1) * 0.3) / count) * Math.PI * 2 + turn;
    const rr = R * (1 + d(2) * 0.24);
    const k = 1 + d(3) * 0.24;
    return { x: Math.cos(a) * rr, y: y + d(4) * h * 0.5, z: Math.sin(a) * rr, r: r * k, h: h * k, rows, n };
  });
}

/**
 * A crown out of loose painted clumps round (0, 0, 0): bushes, hedges, odd trees. Low ones are darker than high ones; a triangle inside another
 * clump is left out. A clump costs 16 (rows 1), 26 (full) or 44 triangles (n 8 and up).
 */
export function crown(out: Soup, list: readonly Bunch[], tone: LeafTone, o: CrownOpts = {}): void {
  const s = o.s ?? 1;
  const seed = o.seed ?? 1;
  const ys = list.map((b) => b.y);
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  list.forEach((b, i) => {
    const t = b.tone ?? tone;
    const level = y1 > y0 ? (b.y - y0) / (y1 - y0) : 1;
    const own = t.hi.clone().lerp(t.mid, Math.max(0, 0.42 * (1 - level) + (dent(i, seed, 4) - 0.5) * 0.3));
    const lod: Lod = (b.n ?? 6) >= 8 ? 1 : b.rows === 1 ? 3 : 2;
    put(out, 'clump', lod, own, b.x * s, b.y * s, b.z * s, b.r * s, b.h * s, dent(i, seed, 9) * 6.28, o.snow ?? false, (p) =>
      list.some((q) => q !== b && Math.hypot((p[0] / s - q.x) / q.r, (p[1] / s - q.y) / q.h, (p[2] / s - q.z) / q.r) < 0.82));
  });
}
/** A point on the outside of a bunch: `a` round it, `up` -1..1, `reach` 1 = its very corners. Fruit and blooms sit there. */
export function onBunch(b: Bunch, a: number, up: number, s = 1, reach = 0.93): V {
  const k = Math.sqrt(1 - up * up) * reach;
  return [(b.x + Math.cos(a) * k * b.r) * s, (b.y + up * reach * b.h) * s, (b.z + Math.sin(a) * k * b.r) * s];
}

export interface DomeOpts {
  /** Half width along x and z; height of the round top above (x, y, z). */
  rx: number; ry: number; rz?: number;
  /** Leaves round the rim. */
  n?: number;
  /** Rows of leaves: 1 (a cap) or 2 (a full crown). */
  rows?: 1 | 2;
  yaw?: number; seed?: number;
  /** Lean of the whole dome (radians) toward its yaw. */
  lean?: number;
  /** Leave the underside open (baked places whose camera never looks up). */
  open?: boolean;
  /** Snow on the top (0..1). */
  snow?: number;
  /** How far the leaf tips hang below the dome's middle (share of ry). */
  droop?: number;
  /** How deep the notches between the leaves cut in (0 = round, 1 = spiky; default 0.45). */
  cut?: number;
}

/**
 * A LEAF DOME round (x, y, z): a cap of n leaves, each pointing out and down, and with rows 2 a second row that shows under and between them.
 * Triangles: rows 1 = 6n (open 4n), rows 2 = 12n (open 10n).
 */
export function leafDome(out: Soup, x: number, y: number, z: number, o: DomeOpts, tone: LeafTone): void {
  const n = o.n ?? 6;
  const rows = o.rows ?? 1;
  const seed = o.seed ?? 1;
  const yaw = o.yaw ?? 0;
  const [rx, ry, rz] = [o.rx, o.ry, o.rz ?? o.rx];
  const droop = o.droop ?? 0.12;
  const cut = o.cut ?? 0.45;
  const [cl, sl] = [Math.cos(o.lean ?? 0), Math.sin(o.lean ?? 0)];
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const at = (a: number, r: number, h: number): V => {
    const [px, py, pz] = [Math.cos(a) * r * rx, h * ry, Math.sin(a) * r * rz];
    const [lx, ly] = [px * cl + py * sl, py * cl - px * sl]; // lean toward local +x
    return [x + lx * cy + pz * sy, y + ly, z + pz * cy - lx * sy];
  };
  const snow = o.snow ?? 0;
  const cold = (c: Tone, k: number): Tone => (snow > 0 ? c.clone().lerp(WHITE, snow * k) : c);
  const mid: V = [x, y, z];
  const step = (Math.PI * 2) / n;
  const top = at(0, 0, 1);
  const hi = cold(tone.hi, 1);
  const face = cold(tone.mid, 0.75);
  const gap = tone.mid.clone().lerp(tone.lo, 0.65);
  const tipC = cold(tone.mid.clone().lerp(tone.hi, 0.35), 0.35);
  const wob = (k: number, s: number): number => dent(((k % n) + n) % n, s, seed);
  const notchA = (k: number): number => (k - 0.5) * step;
  // The upper row.
  const shoulder = (k: number): V => at(notchA(k), 0.62 + 0.06 * wob(k, 1), 0.74);
  const notch = (k: number): V => at(notchA(k), 1 - 0.2 * cut, 0.1 + 0.3 * cut + 0.08 * wob(k, 2));
  const tip = (k: number): V => at(k * step, 1.02 + 0.1 * wob(k, 3), -droop - 0.12 * wob(k, 4));
  // The lower row stands half a leaf further.
  const waist = (k: number): V => at(k * step, 0.78, -0.08);
  const notch2 = (k: number): V => at(k * step, 0.86 - 0.2 * cut, -0.52 + 0.16 * cut);
  const tip2 = (k: number): V => at((k + 0.5) * step, 0.86 + 0.12 * wob(k, 5), -0.62 - 0.14 * wob(k, 6));
  const under: V = [mid[0], mid[1] + ry, mid[2]];
  for (let k = 0; k < n; k++) {
    // Each leaf its own shade, so the crown reads as leaves and not as one smooth ball.
    const v = wob(k, 7);
    const leaf = face.clone().lerp(v > 0.5 ? hi : gap, Math.abs(v - 0.5) * 0.7);
    const [s0, s1, n0, n1, t] = [shoulder(k), shoulder(k + 1), notch(k), notch(k + 1), tip(k)];
    facet(out, top, s0, s1, hi, hi, hi, mid);
    facet(out, s0, s1, t, hi, hi, tipC, mid, 0.35);
    facet(out, s0, n0, t, leaf, gap, leaf, mid, 0.35);
    facet(out, s1, t, n1, leaf, leaf, gap, mid, 0.35);
    if (rows === 2) {
      // Under the first row, back to the waist (dark), then the second row of leaves.
      const [w0, w1] = [waist(k), waist(k + 1)];
      facet(out, n0, t, w0, tone.lo, tone.lo, tone.lo, under, 0);
      facet(out, t, n1, w0, tone.lo, tone.lo, tone.lo, under, 0);
      facet(out, n1, w1, w0, tone.lo, tone.lo, tone.lo, under, 0);
      const low = tone.mid.clone().lerp(tone.lo, 0.3 + 0.3 * wob(k, 8));
      const [m0, m1, q] = [notch2(k), notch2(k + 1), tip2(k)];
      facet(out, w0, w1, q, low, low, low, mid, 0.35);
      facet(out, w0, m0, q, low, tone.lo, low, mid, 0.35);
      facet(out, w1, q, m1, low, low, tone.lo, mid, 0.35);
      if (!o.open) {
        const b = at(0, 0, -0.3);
        facet(out, b, m0, q, tone.lo, tone.lo, tone.lo, under, 0);
        facet(out, b, q, m1, tone.lo, tone.lo, tone.lo, under, 0);
      }
    } else if (!o.open) {
      const b = at(0, 0, 0.1);
      facet(out, b, n0, t, tone.lo, tone.lo, tone.lo, under, 0);
      facet(out, b, t, n1, tone.lo, tone.lo, tone.lo, under, 0);
    }
  }
}

export interface TrunkOpts {
  /** Points of the middle line with their radius, from the foot up. */
  line: readonly (readonly [number, number, number, number])[];
  /** Sides (an even number when it has roots). */
  n?: number;
  /** How far every other corner of the foot runs out as a root (share of the foot's radius). */
  roots?: number;
  /** Closes the top flat (a sawn or broken end). */
  cap?: boolean;
  seed?: number;
  /** A bough. */
  arm?: boolean;
}
/** A trunk or thick bough along a bent line, smooth and round; its foot flares into roots. n x 2 triangles a piece (n for a closed top, or a
 *  tip of radius 0). Painted bark lies on it once, top to foot; `o.arm` = a bough: its lighter middle part. */
export function trunk(out: Soup, x: number, y: number, z: number, o: TrunkOpts, bark: BarkTone): void {
  const n = o.n ?? 6;
  const L = o.line;
  const far = [0];
  for (let i = 1; i < L.length; i++) far.push(far[i - 1]! + Math.hypot(L[i]![0] - L[i - 1]![0], L[i]![1] - L[i - 1]![1], L[i]![2] - L[i - 1]![2]));
  const long = far[far.length - 1]! || 1;
  const ring = (i: number): Corner[] => {
    const [px, py, pz, r] = L[i]!;
    const a = L[Math.max(0, i - 1)]!;
    const b = L[Math.min(L.length - 1, i + 1)]!;
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    // Rings lie across the line; a foot (and a mostly upright trunk) lies flat.
    const up = i === 0 && py <= 0.001 ? new THREE.Vector3(0, 1, 0) : d;
    const u = Math.abs(up.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(up.z, 0, -up.x).normalize();
    const w = u.clone().cross(up).normalize();
    const u2 = up.clone().cross(w).normalize();
    const k0 = far[i]! / long;
    const plain = bark.lo.clone().lerp(bark.hi, Math.min(1, 0.25 + k0));
    const tone = bark.tile ? (i === 0 ? bark.hi.clone().lerp(bark.lo, 0.2) : bark.hi) : plain;
    // A flaring foot looks a little upward.
    const flare = i === 0 && o.roots ? 0.55 : 0;
    return Array.from({ length: n + 1 }, (_v, k) => {
      const t = (k / n) * Math.PI * 2 + (o.seed ?? 0);
      const f = i === 0 && o.roots ? (k % 2 ? 0.92 : 1 + o.roots * 0.6) : 1;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      const nn: V = [u2.x * c + w.x * s, u2.y * c + w.y * s, u2.z * c + w.z * s];
      const v = o.arm ? 0.78 - 0.24 * k0 : 0.985 - 0.97 * k0;
      return { p: [x + px + nn[0] * r * f, y + py + nn[1] * r * f, z + pz + nn[2] * r * f], n: [nn[0], nn[1] + flare, nn[2]], c: tone, uv: bark.tile ? tileUv(bark.tile, 0.015 + (k / n) * 0.97, v) : [0, 0] };
    });
  };
  let lo = ring(0);
  for (let i = 0; i + 1 < L.length; i++) {
    const hi = ring(i + 1);
    for (let k = 0; k < n; k++) {
      if (L[i + 1]![3] <= 0.001) smooth(out, lo[k]!, lo[k + 1]!, hi[k]!);
      else {
        smooth(out, lo[k]!, lo[k + 1]!, hi[k + 1]!);
        smooth(out, lo[k]!, hi[k + 1]!, hi[k]!);
      }
    }
    lo = hi;
  }
  if (!o.cap) return;
  const e = L[L.length - 1]!;
  const c: V = [x + e[0], y + e[1], z + e[2]];
  for (let k = 0; k < n; k++) facet(out, c, lo[k]!.p, lo[k + 1]!.p, bark.ring, bark.cut, bark.cut, [c[0], c[1] - 1, c[2]], 0);
}

/** Boughs round one shelf of a fir (as painted). */
const BOUGHS = 7;
/** The place on the painted fir shelf: `a` round it, `rr` 0 = its middle .. 1 = the tips of the boughs. */
export const firUv = (a: number, rr: number): readonly [number, number] => tileUv('fir', 0.5 + Math.cos(a) * rr * MAP_R * 0.985, 0.5 + Math.sin(a) * rr * MAP_R * 0.985);
/**
 * One shelf of a fir, its rim at (x, y, z): 7 rounded boughs that swell and then hang, painted light on their backs, and a flat dark underside.
 * Under snow a thick quilt lies on it and the ends of the boughs stick out green.
 * Triangles: 35 (`coarse` 14, its topmost shelf 7), the closed underside 21 (14) more; `full` = close by: a rounder shoulder and a thick rim, 105 and 21.
 */
export function pineSkirt(out: Soup, x: number, y: number, z: number, r: number, h: number, turn: number, tone: LeafTone, o: { open?: boolean; snow?: boolean; full?: boolean; coarse?: boolean; /** The topmost shelf: no shade of another one above it. */ tip?: boolean } = {}): void {
  // Round a bough: the notch, then its broad end (one corner when coarse).
  const per = o.coarse ? 2 : 3;
  const n = BOUGHS * per;
  const snow = o.snow ?? false;
  const c = snow ? WHITE : tone.hi;
  const low = tone.lo;
  const from = o.tip ? 0.4 : snow && o.coarse ? 0.25 : 0; // a far fir has fewer, barer shelves: less snow each
  const on = (rr: number): number => from + (1 - from) * rr;
  // Nothing hangs over the top shelf: its painted shade is lifted.
  const lift = o.tip && !snow ? [tone.hi.clone().multiplyScalar(1.9), tone.hi.clone().multiplyScalar(1.35)] : [c, c];
  /** The corner `a` boughs round, `rr` out, `yy` up; its normal looks `up`. */
  const spot = (a: number, rr: number, yy: number, up: number): Corner => {
    const t = (a / BOUGHS) * Math.PI * 2;
    const [cx, sz] = [Math.cos(t + turn), Math.sin(t + turn)];
    return { p: [x + cx * rr * r, y + yy * h, z + sz * rr * r], n: [cx * (1 - up), up, sz * (1 - up)], c, uv: cold(firUv(t, on(rr)), snow) };
  };
  const tip = (k: number): boolean => k % per !== 0;
  const angle = (k: number): number => Math.floor(k / per) + (per === 2 ? (k % 2) / 2 : [0, 0.29, 0.71][k % 3]!);
  const rim = (k: number): Corner => (tip(k) ? spot(angle(k), 1, -0.05, 0.35) : spot(angle(k), 0.92, 0.05, 0.42));
  const lip = (k: number): Corner => {
    const e = tip(k) ? spot(angle(k), 0.92, -0.19, 0) : spot(angle(k), 0.8, -0.04, 0);
    return { ...e, n: [e.p[0] - x, -0.4 * r, e.p[2] - z], c: snow ? c : tone.mid, uv: cold(firUv((angle(k) / BOUGHS) * Math.PI * 2, 1), snow) };
  };
  const heart: Corner = { p: [x, y + h * 0.06, z], n: [0, -1, 0], c: low, uv: [0, 0] };
  const top = (a: number): Corner => ({ ...spot(a, 0, 1, 0.7), c: lift[0]!, n: spot(a, 0.1, 1, 0.55).n });
  const down = (e: Corner): Corner => ({ ...e, n: heart.n, c: low, uv: [0, 0] });
  if (o.coarse && o.tip) for (let b = 0; b < BOUGHS; b++) smooth(out, top(b + 1), spot(b + 0.5, 1, -0.05, 0.35), spot(b + 1.5, 1, -0.05, 0.35));
  else if (o.coarse) for (let k = 0; k < n; k++) smooth(out, top(angle(k)), rim(k), rim(k + 1));
  else if (o.full) {
    const bend = (k: number): Corner => (tip(k) ? spot(angle(k), 0.66, 0.5, 0.62) : spot(angle(k), 0.6, 0.46, 0.55));
    for (let k = 0; k < n; k++) {
      smooth(out, top(angle(k)), bend(k), bend(k + 1));
      smooth(out, bend(k), rim(k), rim(k + 1));
      smooth(out, bend(k), rim(k + 1), bend(k + 1));
      smooth(out, rim(k), lip(k), lip(k + 1));
      smooth(out, rim(k), lip(k + 1), rim(k + 1));
    }
  } else for (let b = 0; b < BOUGHS; b++) {
    // One shoulder on the middle of every bough: the shelf swells before it hangs (the top one is a blunt cap).
    const [sr, sy] = o.tip ? [0.64, 0.62] : [0.74, 0.48];
    const [s0, s1] = [0.5, 1.5].map((e) => ({ ...spot(b + e, sr, sy, 0.6), c: lift[1]! })) as [Corner, Corner];
    const [k0, k1, k2, k3] = [rim(b * 3), rim(b * 3 + 1), rim(b * 3 + 2), rim(b * 3 + 3)];
    smooth(out, top(b + 1), s0, s1);
    smooth(out, s0, k0, k1);
    smooth(out, s0, k1, k2);
    smooth(out, s0, k2, k3);
    smooth(out, s0, k3, s1);
  }
  if (!o.open) for (let k = 0; k < n; k++) smooth(out, heart, down(o.full ? lip(k) : rim(k)), down(o.full ? lip(k + 1) : rim(k + 1)));
}

/** The leafy dome of a berry bush: painted rows of pointed leaves on a round heap with a ragged rim. 50 triangles, `coarse` 24, coarse and `sunk` 18 (it stands in soil at y: no tips below it). Middle (x, y, z). */
export function leafyDome(out: Soup, x: number, y: number, z: number, r: number, h: number, yaw: number, tone: LeafTone, coarse = false, snow = false, sunk = false): void {
  const n = coarse ? 6 : 10;
  const c = snow ? WHITE : tone.hi;
  const at = (a: number, th: number, k: number): Corner => {
    const d: V = [Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a)];
    const [ca, sa] = [Math.cos(yaw), Math.sin(yaw)];
    return { p: [x + (d[0] * ca + d[2] * sa) * r * k, y + d[1] * h * k, z + (d[2] * ca - d[0] * sa) * r * k], n: [d[0] * ca + d[2] * sa, d[1] + 0.25, d[2] * ca - d[0] * sa], c, uv: cold(crownUv('leafy', ...d), snow) };
  };
  const step = (Math.PI * 2) / n;
  const top = at(0, 0.001, 1);
  for (let i = 0; i < n; i++) {
    const a = i * step;
    const [p, q] = [at(a, 0.72, 1.03), at(a + step, 0.72, 1.03)];
    // The leaf tips stand out over the row below.
    const [t0, m, t1] = [at(a, 1.55, 1.05), at(a + step / 2, 1.42, 1), at(a + step, 1.55, 1.05)];
    smooth(out, top, p, q);
    smooth(out, p, t0, coarse ? t1 : m);
    if (coarse) smooth(out, p, t1, q);
    else {
      smooth(out, p, m, q);
      smooth(out, m, t1, q);
      smooth(out, m, at(a + step / 2, 1.72, 0.98), i % 2 ? t0 : t1);
    }
    if (coarse && !sunk) smooth(out, t0, at(a + step / 2, 1.9, 0.95), t1);
  }
}

/** A hanging lock of a willow: a fat rounded band that comes over the shoulder at height y and falls `len`, blunt at the end. 28 triangles. */
export function strand(out: Soup, x: number, y: number, z: number, a: number, len: number, w: number, out0: number, tone: LeafTone): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (side: number, o: number, yy: number): V => [x + c * o - s * side, y + yy, z + s * o + c * side];
  // Rows from the shoulder to the blunt end: height, half width, how far out, thickness.
  const t = w * 0.42;
  const outs = [0, 0.75, 1, 0.96].map((k) => k * out0);
  const rows = ([[0.12, w * 0.3, 0, t * 0.7], [-0.16, w * 0.5, out0 * 0.75, t], [-0.86, w * 0.46, out0, t], [-1, w * 0.24, out0 * 0.96, t * 0.5]] as const).map(([h, hw, o, d]) =>
    [at(-hw, o - d * 0.5, h * len), at(-hw * 0.5, o + d * 0.5, h * len), at(hw * 0.5, o + d * 0.5, h * len), at(hw, o - d * 0.5, h * len)] as const);
  const col = [mixed(tone, 0.8), mixed(tone, 0.62), mixed(tone, 0.8), mixed(tone, 1)];
  const side = [0.62, 1, 0.8, 0.5];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [p, q] = [rows[i]!, rows[i + 1]!];
    const mid: V = at(0, (outs[i]! + outs[i + 1]!) / 2, ((rows[i]![0][1] + q[0][1]) / 2 - y));
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4;
      const [ca, cb] = k === 3 ? [tone.lo, tone.lo] : [col[i]!.clone().lerp(tone.lo, 0.45 * (1 - side[k]!)), col[i + 1]!.clone().lerp(tone.lo, 0.45 * (1 - side[k]!))];
      facet(out, p[k]!, p[m]!, q[m]!, ca, ca, cb, mid, 1);
      facet(out, p[k]!, q[m]!, q[k]!, ca, cb, cb, mid, 1);
    }
  }
  const [first, e] = [rows[0]!, rows[3]!];
  const below: V = [first[0][0], y - 1, first[0][2]];
  facet(out, first[0], first[1], first[2], tone.mid, tone.mid, tone.mid, below, 0);
  facet(out, first[0], first[2], first[3], tone.mid, tone.mid, tone.mid, below, 0);
  const above: V = [e[0][0], y + 1, e[0][2]];
  facet(out, e[0], e[1], e[2], tone.hi, tone.hi, tone.hi, above, 0);
  facet(out, e[0], e[2], e[3], tone.hi, tone.hi, tone.hi, above, 0);
}
/** A leaf tone from dark (0) to light (1). */
function mixed(t: LeafTone, k: number): Tone {
  return k > 0.5 ? t.mid.clone().lerp(t.hi, (k - 0.5) * 2) : t.lo.clone().lerp(t.mid, k * 2);
}

/** Lays triangles you see from both sides: the front, and the back a hair behind it (two skins in ONE plane would flicker in their own shadow). */
function twoSided(out: Soup, dir: V, nrm: V, one = false): (p: V, q: V, r: V, cp: Tone, cq: Tone, cr: Tone) => void {
  const skin = (list: readonly (readonly [V, Tone])[], off: number): void => {
    for (const [v, k] of list) {
      out.pos.push(v[0] - dir[0] * off, v[1] - dir[1] * off, v[2] - dir[2] * off);
      out.nrm.push(...nrm);
      out.col.push(k.r, k.g, k.b);
    }
  };
  return (p, q, r, cp, cq, cr) => {
    skin([[p, cp], [q, cq], [r, cr]], 0);
    if (!one) skin([[p, cp], [r, cr], [q, cq]], 0.002);
  };
}

/** A blade of grass or reed leaf: broad, bent outward, seen from both sides. 6 triangles (`one` side only: 3). */
export function blade(out: Soup, x: number, y: number, z: number, a: number, len: number, w: number, bend: number, lo: Tone, hi: Tone, one = false): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (side: number, o: number, yy: number): V => [x + c * o - s * side, y + yy, z + s * o + c * side];
  const [b0, b1] = [at(-w * 0.35, 0, 0), at(w * 0.35, 0, 0)];
  const [m0, m1] = [at(-w / 2, bend * 0.32, len * 0.58), at(w / 2, bend * 0.32, len * 0.58)];
  const tip = at(0, bend, len);
  const mid = lo.clone().lerp(hi, 0.6);
  // Lit from above on both faces: thin leaves let the light through (no black backs).
  const put = twoSided(out, [c, 0, s], [c * 0.3, 0.954, s * 0.3], one);
  put(b0, m1, b1, lo, mid, lo);
  put(b0, m0, m1, lo, mid, mid);
  put(m0, tip, m1, mid, hi, mid);
}

/** A fern frond: a feathered leaf that arches up, out and down, seen from both sides. 14 triangles. */
export function frond(out: Soup, x: number, y: number, z: number, a: number, len: number, w: number, rise: number, tone: LeafTone): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (side: number, o: number, yy: number): V => [x + c * o * len - s * side * w, y + yy * len, z + s * o * len + c * side * w];
  const spine: readonly (readonly [number, number])[] = [[0.04, 0], [0.32, rise * 0.8], [0.7, rise], [1.05, rise * 0.62]];
  const p = (i: number, side: number, lift = 0): V => at(side, spine[i]![0], spine[i]![1] + lift);
  const both = twoSided(out, [0, 1, 0], [c * 0.35, 0.93, s * 0.35]);
  for (const side of [-1, 1]) {
    const [k0, k1] = side < 0 ? [tone.mid, tone.lo] : [tone.hi, tone.mid];
    // Teeth that point forward: the leaf's outline steps, it is not a plain blade.
    both(p(0, 0), at(side * 0.8, 0.44, rise * 0.72), p(1, 0), tone.lo, k1, k0);
    both(p(1, 0), at(side * 0.95, 0.76, rise * 0.86), p(2, 0), k0, k1, k0);
    both(p(2, 0), at(side * 0.55, 1.0, rise * 0.62), p(3, 0), k0, k1, k0);
  }
  both(p(0, -0.12), p(0, 0.12), p(1, 0), tone.lo, tone.lo, tone.mid);
}

/** A round smooth fruit or berry with a lit top. `n` 3 = 12 triangles, 4 = 16, 5 = 26 with a dimple and a stalk. */
export function fruit(out: Soup, x: number, y: number, z: number, r: number, n: 3 | 4 | 5, skin: Tone, light: Tone, dark: Tone): void {
  const q = n === 5 ? 6 : n;
  const at = (k: number, rr: number, yy: number, c: Tone): Corner => {
    const a = (k / q) * Math.PI * 2;
    return { p: [x + Math.cos(a) * rr * r, y + yy * r, z + Math.sin(a) * rr * r], n: [Math.cos(a) * rr, yy, Math.sin(a) * rr], c, uv: [0, 0] };
  };
  for (let k = 0; k < q; k++) {
    if (n === 5) {
      const [a, b, c, d] = [at(k, 0.72, 0.72, light), at(k + 1, 0.72, 0.72, light), at(k, 0.98, -0.12, skin), at(k + 1, 0.98, -0.12, skin)];
      smooth(out, { ...at(0, 0, 0.66, dark), n: [0, 1, 0] }, a, b);
      smooth(out, a, c, d);
      smooth(out, a, d, b);
      smooth(out, at(0, 0, -0.95, dark), c, d);
    } else {
      const [a, b, c, d] = [at(k, 0.95, 0.42, light), at(k + 1, 0.95, 0.42, light), at(k + 0.5, 0.95, -0.42, skin), at(k + 1.5, 0.95, -0.42, skin)];
      smooth(out, at(0, 0, 1, light), a, b);
      smooth(out, a, c, b);
      smooth(out, b, c, d);
      smooth(out, at(0, 0, -1, dark), c, d);
    }
  }
  if (n === 5) facet(out, [x - 0.06 * r, y + 0.6 * r, z], [x + 0.14 * r, y + 0.6 * r, z], [x + 0.18 * r, y + 1.15 * r, z + 0.05 * r], dark, dark, dark, [x, y + 0.7 * r, z - r], 0);
  if (n === 5) facet(out, [x - 0.06 * r, y + 0.6 * r, z - 0.004], [x + 0.14 * r, y + 0.6 * r, z - 0.004], [x + 0.18 * r, y + 1.15 * r, z + 0.046 * r], dark, dark, dark, [x, y + 0.7 * r, z + r], 0);
}

/** An open flower lying on a crown, facing (dx, dy, dz): five round petals and a gold heart. 13 triangles (`petals` 4: 8 + 3). */
export function bloom(out: Soup, x: number, y: number, z: number, r: number, dir: V, petal: Tone, edge: Tone, heart: Tone, petals = 5): void {
  const d = new THREE.Vector3(...dir).normalize();
  const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
  const w = d.clone().cross(u);
  const at = (a: number, rr: number, up: number): V => [
    x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * rr * r + d.x * up * r,
    y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * rr * r + d.y * up * r,
    z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * rr * r + d.z * up * r,
  ];
  const back: V = [x - d.x * 9, y - d.y * 9, z - d.z * 9];
  const c = at(0, 0, 0.02);
  const step = (Math.PI * 2) / petals;
  for (let k = 0; k < petals; k++) {
    const a = k * step;
    const [p, q, t] = [at(a - step * 0.44, 0.78, 0.2), at(a + step * 0.44, 0.78, 0.2), at(a, 1.12, 0.12)];
    facet(out, c, p, q, edge, petal, petal, back, 0);
    facet(out, p, t, q, petal, petal, petal, back, 0);
  }
  for (let k = 0; k < 3; k++) facet(out, at((k / 3) * 6.283, 0.3, 0.12), at(((k + 1) / 3) * 6.283, 0.3, 0.12), at(0, 0, 0.36), heart, heart, heart, back, 0);
}

/** A pebble half in the ground (n + n triangles). */
export function pebble(out: Soup, x: number, y: number, z: number, r: number, seed: number, n = 5): void {
  const ring = (k: number, rr: number, yy: number): V => {
    const a = ((k % n) / n) * Math.PI * 2 + seed;
    const q = rr * r * (0.85 + 0.3 * dent(k % n, seed * 7, 2));
    return [x + Math.cos(a) * q, y + yy * r, z + Math.sin(a) * q];
  };
  const mid: V = [x, y - r * 0.2, z];
  const top: V = [x, y + r * 0.72, z];
  for (let k = 0; k < n; k++) {
    facet(out, ring(k, 1, -0.05), ring(k + 1, 1, -0.05), ring(k + 1, 0.72, 0.5), PEBBLE[0], PEBBLE[0], PEBBLE[1], mid, 0.2);
    facet(out, ring(k, 1, -0.05), ring(k + 1, 0.72, 0.5), ring(k, 0.72, 0.5), PEBBLE[0], PEBBLE[1], PEBBLE[1], mid, 0.2);
    facet(out, ring(k, 0.72, 0.5), ring(k + 1, 0.72, 0.5), top, PEBBLE[1], PEBBLE[1], PEBBLE[1], mid, 0.2);
  }
}

export interface StumpOpts { r: number; h: number; n?: number; seed?: number; moss?: boolean; caps?: boolean; snow?: boolean }
/** A sawn stump: roots that grip the ground, a pale cut with rings, one torn edge; `moss` and shelf mushrooms (`caps`) on an old one. */
export function stump(out: Soup, x: number, y: number, z: number, o: StumpOpts, bark: BarkTone): void {
  const n = o.n ?? 8;
  const seed = o.seed ?? 1;
  const { r, h } = o;
  const at = (k: number, rr: number, yy: number): V => {
    const a = ((k % n) / n) * Math.PI * 2 + seed;
    return [x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr];
  };
  const mid: V = [x, y + h * 0.4, z];
  const foot = (k: number): V => at(k, r * (k % 2 ? 1.18 : 1.75 + 0.35 * dent(k % n, seed, 1)), 0);
  const knee = (k: number): V => at(k, r * (k % 2 ? 1.02 : 1.16), h * 0.42);
  const lip = (k: number): V => at(k, r, h * (0.94 + 0.12 * dent(k % n, seed, 2)));
  const rim = (k: number): V => at(k, r * 0.82, h * 0.93);
  const heart = (k: number): V => at(k, r * 0.4, h * 0.93);
  const cut = o.snow ? mixTone('silver', 'white', 0.8) : bark.cut;
  const ringC = o.snow ? cut : bark.ring;
  for (let k = 0; k < n; k++) {
    const dark = k % 2 ? bark.lo : bark.lo.clone().lerp(bark.hi, 0.4);
    const side = k % 2 ? bark.hi.clone().lerp(bark.lo, 0.35) : bark.hi;
    facet(out, foot(k), foot(k + 1), knee(k + 1), bark.lo, bark.lo, side, mid, 0.25);
    facet(out, foot(k), knee(k + 1), knee(k), bark.lo, side, side, mid, 0.25);
    facet(out, knee(k), knee(k + 1), lip(k + 1), dark, dark, side, mid, 0.25);
    facet(out, knee(k), lip(k + 1), lip(k), dark, side, side, mid, 0.25);
    const below: V = [x, y - 1, z];
    facet(out, lip(k), lip(k + 1), rim(k + 1), side, side, side, below, 0);
    facet(out, lip(k), rim(k + 1), rim(k), side, side, side, below, 0);
    facet(out, rim(k), rim(k + 1), heart(k + 1), cut, cut, ringC, below, 0);
    facet(out, rim(k), heart(k + 1), heart(k), cut, ringC, ringC, below, 0);
    facet(out, heart(k), heart(k + 1), [x, y + h * 0.93, z], cut, cut, ringC, below, 0);
  }
  if (o.moss && !o.snow) for (const [k, s] of [[1, 0.42], [4.4, 0.34]] as const) {
    const a = (k / n) * Math.PI * 2 + seed;
    crown(out, [{ x: x + Math.cos(a) * r * 1.2, y: y + r * 0.1, z: z + Math.sin(a) * r * 1.2, r: r * s, h: r * s * 0.7, n: 5, rows: 1 }], LEAF.bush, { seed, open: true });
  }
  if (o.caps) for (const [k, yy, s] of [[2.6, 0.62, 0.34], [3.1, 0.38, 0.27]] as const) {
    const a = (k / n) * Math.PI * 2 + seed;
    const c: V = [x + Math.cos(a) * r * 1.02, y + h * yy, z + Math.sin(a) * r * 1.02];
    const e = (i: number, rr: number, up: number): V => [c[0] + Math.cos((i / 6) * 6.283) * rr * r * s * 1.5, c[1] + up * r, c[2] + Math.sin((i / 6) * 6.283) * rr * r * s * 1.5];
    const [t, u] = [mixTone('tan', 'cream', 0.45), mixTone('cream', 'white', 0.3)];
    for (let i = 0; i < 6; i++) {
      facet(out, [c[0], c[1] + 0.14 * r, c[2]], e(i, 1, 0), e(i + 1, 1, 0), t, u, u, [c[0], c[1] - 1, c[2]], 0.2);
      facet(out, [c[0], c[1] - 0.1 * r, c[2]], e(i, 1, 0), e(i + 1, 1, 0), t, t, t, [c[0], c[1] + 1, c[2]], 0);
    }
  }
}

