// NATURE + VILLAGE KIT 2: WHAT GROWS (owner 22 Dec: "town, forest, paths, style"). Round leafy trees (oak, birch, apple), pines, bushes, tall
// grass, flowers, ferns, rocks, stumps, fallen logs, mushrooms and a rail fence: low-poly. Trees, bushes and stumps are the leaf kit's shapes (foliage.ts, 24 Dec: crowns of
// round leaf bunches, roots, rings), the rest is painted by paint3d.ts. Every builder adds plain meshes to a TEMPLATE group that the caller bakes (square/squareBake.ts bakeParts), so a whole wood costs
// no draw call of its own. Sizes are world units (cells); y 0 = the ground. `look` picks the season: leaves by palette name, snow on what faces up.
// Shared kit: the castle town uses it; the woodland and the land may use the same builders. Pure looks, no rules, no Math.random (a seed picks).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { painted, type Pattern } from './paint3d.ts';
import { BARK, type BarkTone, canopy, type CrownShape, facet, fruit, LEAF, leafTexture, leafTone, type LeafTone, mixTone, onCanopy, padUv, pineSkirt, type Soup, soupGeo, stump as addStump, trunk as addTrunk } from './foliage.ts';

type P = THREE.Object3D;

export interface NatureLook {
  snow: boolean;
  /** A leaf colour in this season (default: as named). */
  leaf?: (name: PaletteName) => PaletteName;
  /** Bloom colours of the season. */
  blooms?: readonly PaletteName[];
}
const SUMMER: NatureLook = { snow: false };
const BLOOMS: readonly PaletteName[] = ['red', 'butter', 'white', 'orchid', 'rose', 'orange'];

/** Under snow the leaves keep their summer green (evergreen reads warmer than grey twigs). */
const leafOf = (look: NatureLook): ((n: PaletteName) => PaletteName) => (look.snow || !look.leaf ? (n) => n : look.leaf);
const col = (n: PaletteName): THREE.Color => new THREE.Color(hex(n));
/** In-between shade of two palette colours (3D materials may: owner 22 Dec). */
export const shade = (a: PaletteName, b: PaletteName, t: number): THREE.Color => col(a).lerp(col(b), t);
const WHITE = new THREE.Color(1, 1, 1);
const own = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, map: leafTexture(), roughness: 0.9 });

/** Triangles with their own vertex colours, ready to bake. */
class Mass {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  /** The leaf atlas (foliage.ts). */
  readonly uv: number[] = [];
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color): void {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.col.push(c.r, c.g, c.b);
  }
  // The leaf kit (foliage.ts) writes into the same lists.
  get nrm(): number[] {
    return this.nor;
  }
  mesh(p: P, pat: Pattern, x: number, y: number, z: number, yaw = 0): THREE.Mesh {
    const m = new THREE.Mesh(soupGeo(this), own);
    m.userData.leafUv = this.uv.length > 0;
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    m.castShadow = true;
    m.receiveShadow = true;
    p.add(painted(m, pat));
    return m;
  }
}

const spheres = new Map<number, Float32Array>();
const sphere = (detail: number): Float32Array => {
  let a = spheres.get(detail);
  if (!a) spheres.set(detail, (a = new THREE.IcosahedronGeometry(1, detail).getAttribute('position').array as Float32Array));
  return a;
};
const tmp = new THREE.Color();

/** One soft lump (leaves, a rock, a snow cap): an uneven ball, dark under, light on top; faces that look down are left out. */
function lump(m: Mass, detail: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, low: THREE.Color, high: THREE.Color, seed: number, rough: number, snow: number): void {
  const a = sphere(detail);
  for (let i = 0; i < a.length; i += 9) {
    if ((a[i + 1]! + a[i + 4]! + a[i + 7]!) / 3 < -0.62) continue;
    for (let k = 0; k < 9; k += 3) {
      const [x, y, z] = [a[i + k]!, a[i + k + 1]!, a[i + k + 2]!];
      const n = 1 + (hash2(Math.round((x + 2) * 40), Math.round((z + 2) * 40), seed + Math.round((y + 2) * 40)) - 0.5) * rough;
      const t = THREE.MathUtils.clamp((y + 0.75) / 1.6, 0, 1);
      tmp.copy(low).lerp(high, t * t * 0.7 + t * 0.3);
      // Snow lies as a cap: the sides and the foot stay leaf green, so a winter tree never reads as a boulder.
      if (snow > 0 && y > 0.42) tmp.lerp(WHITE, snow);
      m.v(cx + x * rx * n, cy + y * ry * n, cz + z * rz * n, x, y * 1.1 + 0.12, z, tmp);
    }
  }
}

/** An open tapering trunk or log from (x0, y0, z0) to (x1, y1, z1). */
function limb(m: Mass, a: readonly [number, number, number], b: readonly [number, number, number], ra: number, rb: number, n: number, low: THREE.Color, high: THREE.Color): void {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const u = new THREE.Vector3(Math.abs(d.x) > 0.9 ? 0 : 1, 0, Math.abs(d.x) > 0.9 ? 1 : 0).cross(d).normalize();
  const w = d.clone().cross(u);
  const at = (k: number, end: 0 | 1): [number, number, number, number, number, number] => {
    const t = (k / n) * Math.PI * 2;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const [nx, ny, nz] = [u.x * c + w.x * s, u.y * c + w.y * s, u.z * c + w.z * s];
    const r = end ? rb : ra;
    const o = end ? b : a;
    return [o[0] + nx * r, o[1] + ny * r, o[2] + nz * r, nx, ny, nz];
  };
  for (let k = 0; k < n; k++) {
    const [p0, p1, q0, q1] = [at(k, 0), at(k + 1, 0), at(k, 1), at(k + 1, 1)];
    for (const [q, c] of [[p0, low], [p1, low], [q1, high], [p0, low], [q1, high], [q0, high]] as const) m.v(...q, c);
  }
}

/** A dark blot on the ground under a tree or a bush, for ground that carries no painted shadow (6 triangles). */
export function footBlot(p: P, x: number, z: number, r: number, snow = false): void {
  const m = new Mass();
  const c = snow ? shade('silver', 'steel', 0.75) : shade('forest', 'pine', 0.75);
  // A flat hexagon in one tone: four triangles from one corner.
  const v = (k: number): void => m.v(Math.sin((k * Math.PI) / 3) * r, 0, Math.cos((k * Math.PI) / 3) * r, 0, 1, 0, c);
  for (let k = 1; k < 5; k++) [0, k, k + 1].forEach(v);
  m.mesh(p, 'none', x, 0.03, z).castShadow = false;
}

export type TreeKind = 'oak' | 'birch' | 'apple' | 'pine';
export const TREE_KINDS: readonly TreeKind[] = ['oak', 'birch', 'apple', 'pine'];
/** How far a tree's crown reaches from its trunk at size 1 (for keeping roofs and stalls clear). */
export const TREE_REACH: Readonly<Record<TreeKind, number>> = { oak: 1.15, birch: 0.85, apple: 0.95, pine: 0.95 };

/** A tree standing at (x, z), `s` = its size (1 = a crown about 2 wide, 2.9 high: a good two dolls). Under 160 triangles; `far` (a wood seen
 * from a distance) = the same painted crown on a coarser mesh: about 60. */
export function tree(p: P, kind: TreeKind, x: number, z: number, s = 1, seed = 1, look: NatureLook = SUMMER, far = false): void {
  const yaw = hash2(seed, 3, 7) * Math.PI * 2;
  const { snow } = look;
  const m = new Mass();
  if (kind === 'pine') {
    addTrunk(m, 0, 0, 0, { line: [[0, 0, 0, 0.23 * s], [0, 0.75 * s, 0, 0.17 * s]], n: far ? 3 : 6, roots: far ? 0 : 0.8, arm: true }, BARK.pine);
    for (const [i, [at, r, h]] of (far ? FAR_SHELVES : SHELVES).entries()) pineSkirt(m, 0, at * s, 0, r * s, h * s, i * 0.45, LEAF.pine, { open: true, snow, coarse: far, tip: i === (far ? FAR_SHELVES : SHELVES).length - 1 });
    m.mesh(p, 'none', x, 0, z, yaw);
    return;
  }
  const t = TREES[kind];
  const at = (l: readonly [number, number, number, number]): [number, number, number, number] => [l[0] * s, l[1] * s, l[2] * s, l[3] * s];
  addTrunk(m, 0, 0, 0, { line: (far ? [t.line[0]!, t.line[t.line.length - 1]!] : t.line).map(at), n: far ? 3 : 6, roots: far ? 0 : 0.8 }, t.bark);
  if (!far) for (const [a, b] of t.arms) addTrunk(m, 0, 0, 0, { line: [at(a), at(b)], n: 3, arm: true }, t.bark);
  const elm = kind === 'oak' && seed % 3 === 0;
  canopy(m, elm ? 'elm' : t.shape, far ? 2 : 1, treeTone(kind, seed, leafOf(look)), { s: s * (elm ? 0.76 : t.s), snow });
  if (kind === 'apple' && !look.snow && !far)
    for (const [a, up] of [[0.3, 0], [1.9, 0.35], [3.3, 0.05], [4.9, 0.3]] as const)
      fruit(m, ...(onCanopy(t.shape, 1, a, up).map((n) => n * t.s * s) as [number, number, number]), 0.11 * s, 3, mixTone('red', 'crimson', 0.3), mixTone('red', 'rose', 0.4), col('crimson'));
  m.mesh(p, 'none', x, 0, z, yaw);
}
/** A tree far off in the land (24 to 36 triangles), in the colour the caller gives (season and haze): the same painted crowns and shelves. `snow` = the winter picture. */
export function farTree(p: P, kind: 'round' | 'birch' | 'pine', x: number, z: number, s: number, leaf: THREE.Color, bark: THREE.Color, seed: number, snow = false): void {
  const m = new Mass();
  // The picture darkens the leaves about a third: lifted here, so the haze keeps its place.
  const hi = leaf.clone().multiplyScalar(1.3);
  const tone: LeafTone = { lo: leaf.clone().multiplyScalar(0.5), mid: leaf, hi };
  const wood: BarkTone = { ...(kind === 'birch' ? BARK.birch : BARK.oak), lo: bark, hi: bark };
  addTrunk(m, 0, 0, 0, { line: [[0, 0, 0, (kind === 'birch' ? 0.11 : 0.19) * s], [0, 1.2 * s, 0, 0.1 * s]], n: 3 }, wood);
  if (kind === 'pine') for (const [i, [at, r, h]] of FAR_SHELVES.entries()) pineSkirt(m, 0, at * s, 0, r * 0.85 * s, h * s, i * 0.45 + seed, tone, { open: true, coarse: true, tip: i === FAR_SHELVES.length - 1, snow });
  else canopy(m, kind === 'birch' ? 'birch' : seed % 3 ? 'oak' : 'elm', 3, tone, { s: s * 0.76, snow });
  m.mesh(p, 'none', x, 0, z, seed * 1.7);
}
/** The fir's shelves: height of the rim, how wide, how tall. */
const SHELVES = [[0.52, 1.06, 0.72], [1.02, 0.86, 0.68], [1.5, 0.65, 0.64], [1.95, 0.44, 0.58]] as const;
const FAR_SHELVES = [[0.5, 0.98, 0.9], [1.05, 0.8, 0.8], [1.62, 0.56, 0.68]] as const;
type LeafKind = Exclude<TreeKind, 'pine'>;
type Limb = readonly [number, number, number, number];
/** The town's trees: painted crown, its size, bark, the trunk's line and its forks. */
const TREES: Record<LeafKind, { shape: CrownShape; s: number; bark: BarkTone; line: readonly Limb[]; arms: readonly (readonly [Limb, Limb])[] }> = {
  oak: { shape: 'oak', s: 0.8, bark: BARK.oak, line: [[0, 0, 0, 0.35], [0.02, 0.26, 0, 0.25], [0, 1.25, 0, 0.2]], arms: [[[0, 0.62, 0, 0.13], [0.62, 1.26, 0.12, 0.1]], [[0, 0.66, 0, 0.13], [-0.6, 1.28, 0.22, 0.1]]] },
  birch: { shape: 'birch', s: 0.82, bark: BARK.birch, line: [[0, 0, 0, 0.21], [0.03, 0.2, 0, 0.16], [-0.24, 1.36, 0.02, 0.1]], arms: [[[0, 0.55, 0, 0.12], [0.36, 1.32, -0.04, 0.09]]] },
  apple: { shape: 'apple', s: 0.74, bark: BARK.fruit, line: [[0, 0, 0, 0.23], [0.1, 0.3, 0, 0.155], [0.02, 1.1, 0, 0.11]], arms: [[[0.05, 0.62, 0, 0.075], [0.5, 1.04, 0.2, 0.06]]] },
};
/** Leaves in the colours of the season; in summer every kind has its own green, and one oak in three is an elm's cooler one. */
function treeTone(kind: LeafKind, seed: number, leaf: (n: PaletteName) => PaletteName): LeafTone {
  if ((['forest', 'green', 'lime'] as const).every((n) => leaf(n) === n)) return kind === 'oak' ? (seed % 3 ? LEAF.oak : LEAF.elm) : LEAF[kind];
  return kind === 'birch' ? leafTone(leaf('green'), leaf('lime'), leaf('lime')) : leafTone(leaf('forest'), leaf('green'), leaf(kind === 'apple' || seed % 3 === 0 ? 'lime' : 'green'));
}

/** A round bush (r about 0.5); `flowers` puts blooms on it. About 45 triangles, 75 with flowers. */
export function bush(p: P, x: number, z: number, s = 1, seed = 1, look: NatureLook = SUMMER, flowers = false, y = 0): void {
  const leaf = leafOf(look);
  const m = new Mass();
  const tone = leafTone(leaf('forest'), leaf('green'), leaf(hash2(seed, 1, 2) > 0.4 ? 'lime' : 'green'));
  canopy(m, 'bush', 2, tone, { s, snow: look.snow });
  const yaw = hash2(seed, 5, 1) * 6;
  m.mesh(p, 'none', x, y, z, yaw);
  if (!flowers) return;
  const B = look.snow ? (['red', 'crimson'] as const) : (look.blooms ?? BLOOMS);
  const f = new Mass();
  const c = col(B[seed % B.length]!);
  for (const [a, up] of [[3.9, 0.5], [5.4, 0.6], [1.6, 0.8], [0.4, 0.4], [2.6, 0.45]] as const) {
    const at = onCanopy('bush', 2, a, up);
    fiveStar(f, at[0] * s, at[1] * s, at[2] * s, 0.12 * s, c, a);
  }
  f.mesh(p, 'none', x, y, z, yaw);
}

/** Adds a leaf kit triangle list to a template as one plain mesh (no painted pattern). */
export function addSoup(p: P, s: Soup): void {
  const m = new Mass();
  for (const [to, from] of [[m.pos, s.pos], [m.nor, s.nrm], [m.col, s.col], [m.uv, padUv(s)]] as const) for (const v of from) to.push(v);
  m.mesh(p, 'none', 0, 0, 0);
}
/** `n` open flowers on a leaf dome of radius r standing at (x, y, z), each its own colour. */
export function bloomsOn(p: P, x: number, y: number, z: number, r: number, seed: number, colours: readonly PaletteName[], n: number): void {
  const f = new Mass();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed;
    fiveStar(f, x + Math.cos(a) * r * 0.5, y + r * 0.66, z + Math.sin(a) * r * 0.5, Math.min(0.12, r * 0.36), col(colours[(seed + i) % colours.length]!), a);
  }
  f.mesh(p, 'none', 0, 0, 0);
}

export interface Flower { x: number; y: number; z: number; r: number; colour: PaletteName; /** The way it leans (radians round the y axis). */ away: number }
/** Open flowers, each where the caller wants it, as one mesh (6 triangles a flower). */
export function openFlowers(p: P, list: readonly Flower[]): void {
  const m = new Mass();
  for (const f of list) fiveStar(m, f.x, f.y, f.z, f.r, col(f.colour), f.away, 0.04);
  m.mesh(p, 'none', 0, 0, 0);
}

/** An open flower tilted outward: a five-pointed cup and a gold heart (6 triangles). */
function fiveStar(m: Mass, x: number, y: number, z: number, r: number, c: THREE.Color, a: number, pale = 0.25): void {
  const [ca, sa] = [Math.cos(a), Math.sin(a)];
  // Its own plane leans half outward, half up.
  const at = (k: number, rr: number, up: number): [number, number, number] => {
    const t = (k / 5) * Math.PI * 2;
    const [u, w] = [Math.cos(t) * rr * r, Math.sin(t) * rr * r];
    return [x + ca * (up * r - u * 0.6) - sa * w, y + u * 0.8 + up * r * 0.8, z + sa * (up * r - u * 0.6) + ca * w];
  };
  const back = [x - ca, y - 1, z - sa] as const;
  const edge = c.clone().lerp(WHITE, pale);
  for (let k = 0; k < 5; k++) facet(m, at(k, 0, 0.02), at(k - 0.42, 1, 0.22), at(k + 0.42, 1, 0.22), c, edge, edge, back, 0);
  facet(m, at(0, 0.34, 0.3), at(1.67, 0.34, 0.3), at(3.33, 0.34, 0.3), col('gold'), col('gold'), col('butter'), back, 0);
}

/** A small four-cornered bloom tilted to the sky (2 triangles). */
function petal(m: Mass, x: number, y: number, z: number, r: number, c: THREE.Color, a: number): void {
  const q = (k: number): [number, number, number] => [x + Math.cos(a + (k * Math.PI) / 2) * r, y + (k % 2) * r * 0.5, z + Math.sin(a + (k * Math.PI) / 2) * r];
  for (const k of [0, 2, 1, 0, 3, 2]) m.v(...q(k), 0, 1, 0, c);
}

/** Tall grass: a fan of `n` bent blades (1 triangle each, seen from both sides by turning every other one). */
export function grass(p: P, x: number, z: number, s = 1, seed = 1, look: NatureLook = SUMMER, n = 7): void {
  const leaf = look.leaf ?? ((k: PaletteName) => k);
  const m = new Mass();
  const low = shade('forest', leaf('green'), 0.5);
  const high = look.snow ? shade('green', 'white', 0.55) : shade(leaf('lime'), leaf('green'), hash2(seed, 2, 2) * 0.6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + hash2(i, seed, 3);
    const r = 0.08 + hash2(seed, i, 4) * 0.16;
    const h = (0.24 + hash2(i, seed, 5) * 0.26) * s;
    const [cx, cz] = [Math.cos(a) * r * s, Math.sin(a) * r * s];
    const [dx, dz] = [-Math.sin(a) * 0.05 * s, Math.cos(a) * 0.05 * s];
    const tip: [number, number, number] = [cx * 1.9, h, cz * 1.9];
    // Faces outward: from any side you look at the far blades' backs, so half of them are turned round.
    const f = i % 2 ? 1 : -1;
    m.v(cx - dx * f, 0, cz - dz * f, 0, 1, 0, low);
    m.v(...tip, 0, 1, 0, high);
    m.v(cx + dx * f, 0, cz + dz * f, 0, 1, 0, low);
  }
  m.mesh(p, 'none', x, 0, z).castShadow = false;
}

/** A patch of `n` wild flowers on short stems (3 triangles each). */
export function flowers(p: P, x: number, z: number, r = 0.5, seed = 1, look: NatureLook = SUMMER, n = 6): void {
  if (look.snow) return;
  const B = look.blooms ?? BLOOMS;
  const m = new Mass();
  const c = col(B[seed % B.length]!);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed;
    const d = r * Math.sqrt((i + 0.5) / n);
    const [fx, fz] = [Math.cos(a) * d, Math.sin(a) * d];
    const h = 0.16 + hash2(i, seed, 6) * 0.12;
    m.v(fx - 0.03, 0, fz + 0.03, 0, 1, 0, col('forest'));
    m.v(fx + 0.03, 0, fz - 0.03, 0, 1, 0, col('forest'));
    m.v(fx, h, fz, 0, 1, 0, col('green'));
    petal(m, fx, h, fz, 0.075, c, a);
  }
  m.mesh(p, 'none', x, 0, z).castShadow = false;
}

/** A mossy boulder with a smaller one beside it (about 35 triangles). */
export function rock(p: P, x: number, z: number, s = 1, seed = 1, look: NatureLook = SUMMER): void {
  const m = new Mass();
  const low = shade('slate', 'dusk', 0.3);
  const high = look.snow ? col('white') : seed % 2 ? shade('silver', 'steel', 0.3) : shade('steel', 'green', 0.45); // moss
  lump(m, 0, 0, 0.2 * s, 0, 0.5 * s, 0.38 * s, 0.42 * s, low, high, seed, 0.4, look.snow ? 0.8 : 0);
  lump(m, 0, 0.44 * s, 0.08 * s, 0.2 * s, 0.24 * s, 0.2 * s, 0.22 * s, low, high, seed + 3, 0.4, look.snow ? 0.8 : 0);
  m.mesh(p, 'stone', x, 0, z, hash2(seed, 8, 8) * 6);
}

/** A sawn stump with pale rings. */
export function stump(p: P, x: number, z: number, s = 1, look: NatureLook = SUMMER): void {
  const m = new Mass();
  addStump(m, 0, 0, 0, { r: 0.25 * s, h: 0.36 * s, n: 6, seed: 1, snow: look.snow }, BARK.oak);
  m.mesh(p, 'none', x, 0, z);
}

/** A fallen mossy log (len along its own x), turned by yaw. */
export function log(p: P, x: number, z: number, len = 1.8, yaw = 0, look: NatureLook = SUMMER): void {
  const m = new Mass();
  const top = look.snow ? col('white') : shade('oak', 'green', 0.5);
  limb(m, [-len / 2, 0.2, 0], [len / 2, 0.18, 0], 0.22, 0.17, 6, col('walnut'), shade('walnut', 'oak', 0.5));
  for (const [sx, r] of [[-1, 0.22], [1, 0.17]] as const)
    for (let k = 0; k < 6; k++) {
      const [a, b] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
      const c = col('sand');
      const [y0, e] = [sx < 0 ? 0.2 : 0.18, (sx * len) / 2];
      m.v(e, y0, 0, sx, 0, 0, col('oak'));
      m.v(e, y0 + Math.cos(a) * r, Math.sin(a) * r * sx, sx, 0, 0, c);
      m.v(e, y0 + Math.cos(b) * r, Math.sin(b) * r * sx, sx, 0, 0, c);
    }
  lump(m, 0, 0.1 * len, 0.33, 0, len * 0.26, 0.1, 0.15, top, top, 3, 0.2, 0);
  m.mesh(p, 'planks', x, 0, z, yaw);
}

/** A rail fence from (x0, z0) to (x1, z1): round-topped posts, two rails (posts about 1.2 apart). */
export function fence(p: P, x0: number, z0: number, x1: number, z1: number, look: NatureLook = SUMMER): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.3) return;
  const n = Math.max(1, Math.round(len / 1.25));
  const m = new Mass();
  const [low, high] = [shade('walnut', 'outline', 0.3), look.snow ? shade('oak', 'white', 0.35) : shade('oak', 'tan', 0.35)];
  const g: [number, number, number] = [(x1 - x0) / len, 0, (z1 - z0) / len];
  for (let i = 0; i <= n; i++) {
    const [px, pz] = [g[0] * ((len * i) / n), g[2] * ((len * i) / n)];
    limb(m, [px, 0, pz], [px, 0.62, pz], 0.075, 0.065, 4, low, high);
    // The post's end; in winter a little cone of snow on it.
    const [r, up] = look.snow ? [0.11, 0.12] : [0.06, 0];
    const c = (k: number): [number, number, number] => [px + (k === 1 || k === 2 ? r : -r), 0.62, pz + (k > 1 ? r : -r)];
    if (up) for (let k = 0; k < 4; k++) { const [a, b] = [c(k), c((k + 1) % 4)]; m.v(px, 0.62 + up, pz, 0, 1, 0, WHITE); for (const q of [b, a]) m.v(...q, (q[0] - px) * 6, 0.5, (q[2] - pz) * 6, WHITE); }
    else for (const k of [0, 3, 2, 0, 2, 1]) m.v(...c(k), 0, 1, 0, high);
  }
  for (const [y0, dip] of [[0.28, 0.02], [0.5, -0.02]] as const) limb(m, [0, y0 + dip, 0], [g[0] * len, y0 - dip, g[2] * len], 0.04, 0.04, 4, low, high);
  m.mesh(p, 'planks', x0, 0, z0);
}
