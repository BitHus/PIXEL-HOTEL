// NATURE + VILLAGE KIT 2: WHAT GROWS (owner 22 Dec: "town, forest, paths, style"). Round leafy trees (oak, birch, apple), pines, bushes, tall
// grass, flowers, ferns, rocks, stumps, fallen logs, mushrooms and a rail fence: low-poly, soft normals, a lit top and a dark foot, painted by
// paint3d.ts. Every builder adds plain meshes to a TEMPLATE group that the caller bakes (square/squareBake.ts bakeParts), so a whole wood costs
// no draw call of its own. Sizes are world units (cells); y 0 = the ground. `look` picks the season: leaves by palette name, snow on what faces up.
// Shared kit: the castle town uses it; the woodland and the land may use the same builders. Pure looks, no rules, no Math.random (a seed picks).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { painted, type Pattern } from './paint3d.ts';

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
const own = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.9 });

/** Triangles with their own vertex colours, ready to bake. */
class Mass {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: THREE.Color): void {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.col.push(c.r, c.g, c.b);
  }
  mesh(p: P, pat: Pattern, x: number, y: number, z: number, yaw = 0): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.Mesh(g, own);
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
  for (let k = 0; k < 6; k++) {
    const [a, b] = [(k / 6) * Math.PI * 2, ((k + 1) / 6) * Math.PI * 2];
    m.v(0, 0, 0, 0, 1, 0, c);
    m.v(Math.sin(a) * r, 0, Math.cos(a) * r, 0, 1, 0, c);
    m.v(Math.sin(b) * r, 0, Math.cos(b) * r, 0, 1, 0, c);
  }
  m.mesh(p, 'none', x, 0.03, z).castShadow = false;
}

export type TreeKind = 'oak' | 'birch' | 'apple' | 'pine';
export const TREE_KINDS: readonly TreeKind[] = ['oak', 'birch', 'apple', 'pine'];
/** How far a tree's crown reaches from its trunk at size 1 (for keeping roofs and stalls clear). */
export const TREE_REACH: Readonly<Record<TreeKind, number>> = { oak: 1.15, birch: 0.85, apple: 0.95, pine: 0.95 };

/** A tree standing at (x, z), `s` = its size (1 = a crown about 2 wide, 2.9 high: a good two dolls). About 90 to 130 triangles, a pine 66; `far` (a wood seen from
 * a distance) = a simpler crown: about 60, a pine 47. */
export function tree(p: P, kind: TreeKind, x: number, z: number, s = 1, seed = 1, look: NatureLook = SUMMER, far = false): void {
  const y = 0;
  const leaf = leafOf(look);
  const yaw = hash2(seed, 3, 7) * Math.PI * 2;
  const snow = look.snow ? 0.92 : 0;
  if (kind === 'pine') {
    const trunk = new Mass();
    limb(trunk, [0, 0, 0], [0, 0.8 * s, 0], 0.17 * s, 0.12 * s, 5, shade('walnut', 'outline', 0.4), col('walnut'));
    trunk.mesh(p, 'planks', x, y, z);
    const m = new Mass();
    // Four skirts, each a drooping ring of fir branches: pointed at the rim so the outline is jagged, never a clean cone.
    const tiers = far ? 3 : 4;
    const n = 7;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const r = (0.98 - f * 0.62) * s;
      const base = (0.5 + t * (far ? 0.78 : 0.56)) * s;
      const h = (far ? 1.2 : 0.98 - f * 0.12) * s;
      const low = shade('pine', 'forest', 0.25 + f * 0.35);
      const high = shade('forest', 'green', 0.15 + f * 0.5);
      if (snow) high.lerp(WHITE, t % 2 ? 0.9 : 0.55);
      for (let k = 0; k < n; k++) {
        const a0 = ((k + (t % 2) * 0.5) / n) * Math.PI * 2;
        const a1 = a0 + (Math.PI * 2) / n;
        const am = (a0 + a1) / 2;
        const rr = r * (0.9 + hash2(k, t, seed) * 0.22);
        const q = (a: number, rad: number, yy: number, c: THREE.Color): void => m.v(Math.sin(a) * rad, yy, Math.cos(a) * rad, Math.sin(a) * 0.8, 0.62, Math.cos(a) * 0.8, c);
        q(am, rr, base - 0.1 * s, low);
        q(a1, r * 0.62, base + h * 0.34, high);
        q(a0, r * 0.62, base + h * 0.34, high);
        q(a0, r * 0.62, base + h * 0.34, high);
        q(a1, r * 0.62, base + h * 0.34, high);
        q(am, 0, base + h, high);
      }
    }
    m.mesh(p, 'leaves', x, y, z, yaw);
    return;
  }
  const birch = kind === 'birch';
  const h = (birch ? 1.55 : kind === 'apple' ? 0.95 : 1.15) * s;
  const bark = new Mass();
  const [b0, b1] = birch ? [shade('silver', 'steel', 0.6), col('cream')] : [shade('walnut', 'outline', 0.45), shade('walnut', 'oak', 0.45)];
  limb(bark, [0, 0, 0], [0.05 * s, h, 0], (birch ? 0.12 : 0.21) * s, (birch ? 0.08 : 0.13) * s, 5, b0, b1);
  // Two root toes: the tree stands IN the ground, not on it.
  if (!birch) for (const a of [0.6, 3.4]) limb(bark, [Math.cos(a) * 0.38 * s, -0.02, Math.sin(a) * 0.38 * s], [0, 0.36 * s, 0], 0.05 * s, 0.13 * s, 3, b0, b1);
  bark.mesh(p, birch ? 'none' : 'planks', x, y, z, yaw);
  const crown = new Mass();
  const tone: PaletteName = birch ? 'lime' : seed % 3 === 0 ? 'lime' : 'green';
  const low = shade(leaf(birch ? 'green' : 'forest'), 'pine', birch ? 0.15 : 0.3);
  const high = birch ? shade(leaf('lime'), 'butter', 0.18) : shade(leaf('green'), leaf(tone), 0.6);
  const r = (birch ? 0.7 : kind === 'apple' ? 0.82 : 0.98) * s;
  lump(crown, far ? 0 : 1, 0, h + r * 0.62, 0, r, r * (birch ? 1.18 : 0.86), r, low, high, seed, 0.2, snow);
  const extra = birch || kind === 'apple' || far ? 1 : 2;
  for (let i = 0; i < extra; i++) {
    const a = i * 2.5 + hash2(seed, i, 9);
    lump(crown, 0, Math.cos(a) * r * 0.66, h + r * (birch ? 1.25 : 0.38 + i * 0.5), Math.sin(a) * r * 0.66, r * 0.56, r * 0.5, r * 0.56, low, high, seed + i + 5, 0.18, snow);
  }
  crown.mesh(p, 'leaves', x, y, z, yaw);
  if (kind === 'apple' && !look.snow) {
    const fruit = new Mass();
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const up = 0.2 + hash2(i, seed, 4) * 0.7;
      const rr = r * Math.sqrt(Math.max(0.1, 1 - (up - 0.3) ** 2)) * 0.99;
      const [fx, fy, fz, f] = [Math.cos(a) * rr, h + r * (0.3 + up * 0.62), Math.sin(a) * rr, 0.085 * s];
      const c = shade('red', 'crimson', hash2(i, 2, seed) * 0.6);
      for (const [dx, dz, ex, ez] of [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]] as const) {
        fruit.v(fx, fy + f, fz, 0, 1, 0, col('rose'));
        fruit.v(fx + ex * f, fy, fz + ez * f, ex, 0.2, ez, c);
        fruit.v(fx + dx * f, fy, fz + dz * f, dx, 0.2, dz, c);
      }
    }
    fruit.mesh(p, 'none', x, y, z, yaw);
  }
}

/** A round bush (r about 0.5); `flowers` puts blooms on it. About 60 triangles. */
export function bush(p: P, x: number, z: number, s = 1, seed = 1, look: NatureLook = SUMMER, flowers = false, y = 0): void {
  const leaf = leafOf(look);
  const m = new Mass();
  const low = shade(leaf('forest'), 'pine', 0.4);
  const high = shade(leaf('green'), leaf('lime'), 0.2 + hash2(seed, 1, 2) * 0.35);
  const snow = look.snow ? 0.85 : 0;
  lump(m, 0, 0, 0.26 * s, 0, 0.46 * s, 0.42 * s, 0.46 * s, low, high, seed, 0.2, snow);
  lump(m, 0, 0.3 * s, 0.18 * s, 0.16 * s, 0.32 * s, 0.3 * s, 0.32 * s, low, high, seed + 1, 0.2, snow);
  if (s > 0.8) lump(m, 0, -0.24 * s, 0.16 * s, 0.24 * s, 0.28 * s, 0.26 * s, 0.28 * s, low, high, seed + 2, 0.2, snow);
  m.mesh(p, 'leaves', x, y, z, hash2(seed, 5, 1) * 6);
  if (!flowers) return;
  const B = look.snow ? (['red', 'crimson'] as const) : (look.blooms ?? BLOOMS);
  const f = new Mass();
  const c = col(B[seed % B.length]!);
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + seed;
    const r = (0.16 + (i % 3) * 0.12) * s;
    petal(f, Math.cos(a) * r, (0.66 - (i % 3) * 0.1) * s, Math.sin(a) * r, 0.085 * s, c, a);
  }
  f.mesh(p, 'none', x, y, z);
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
  limb(m, [0, 0, 0], [0, 0.34 * s, 0], 0.32 * s, 0.25 * s, 7, shade('walnut', 'outline', 0.5), col('walnut'));
  const n = 7;
  const top = look.snow ? col('white') : col('sand');
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2];
    m.v(0, 0.34 * s, 0, 0, 1, 0, look.snow ? top : col('oak'));
    m.v(Math.sin(a) * 0.25 * s, 0.34 * s, Math.cos(a) * 0.25 * s, 0, 1, 0, top);
    m.v(Math.sin(b) * 0.25 * s, 0.34 * s, Math.cos(b) * 0.25 * s, 0, 1, 0, top);
  }
  m.mesh(p, 'planks', x, 0, z);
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
    m.v(px - 0.06, 0.62, pz - 0.06, 0, 1, 0, high); m.v(px - 0.06, 0.62, pz + 0.06, 0, 1, 0, high); m.v(px + 0.06, 0.62, pz + 0.06, 0, 1, 0, high);
    m.v(px - 0.06, 0.62, pz - 0.06, 0, 1, 0, high); m.v(px + 0.06, 0.62, pz + 0.06, 0, 1, 0, high); m.v(px + 0.06, 0.62, pz - 0.06, 0, 1, 0, high);
  }
  for (const [y0, dip] of [[0.28, 0.02], [0.5, -0.02]] as const) limb(m, [0, y0 + dip, 0], [g[0] * len, y0 - dip, g[2] * len], 0.04, 0.04, 4, low, high);
  m.mesh(p, 'planks', x0, 0, z0);
}
