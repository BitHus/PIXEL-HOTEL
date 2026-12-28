// KERMIS 25 DEC (sheet Bladen/kermis.png): the shared pieces of the fair: its clean colours, striped cloth that hangs in smooth curves with a thick
// wavy hem, fat timber, strings of bulbs and pennants. Everything is a plain mesh for the bake (square/squareBake.ts): no textures, no marks
// on anything (owner: no logos, no emblems). y 0 = the ground, 1 = one cell; an angle 0 looks at +z (south), a quarter at +x (east). Looks only.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { painted, type Pattern } from '../nature/paint3d.ts';
import { IRON, STONE, STONE_LIGHT, WOOD, WOOD_DARK, WOOD_LIGHT } from '../square/streetPieces3d.ts';
import { boxFaces, cone, material, shell, tint, type Tone, tube } from '../square/townPieces3d.ts';

export type P = THREE.Object3D;
export type V3 = readonly [number, number, number];

/** The fair's cloth and paint: the sheet's colours washed out by sun and rain (28 Dec: natural dyes, undyed linen). */
export const CREAM = tint('cream', 'silver', 0.45);
export const BERRY = tint('crimson', 'plum', 0.55);
export const CORAL = tint('crimson', 'oak', 0.38);
export const BLUE = tint('dusk', 'steel', 0.28);
export const MINT = tint('forest', 'tan', 0.4);
export const PLUM = tint('plum', 'walnut', 0.4);
export const HONEY = tint('gold', 'oak', 0.45);
export const DARK = tint('plum', 'outline', 0.72);
export const SNOW = tint('white', 'silver', 0.35);
/** A tent's data colour as this cloth. */
export const clothOf = (n: PaletteName): THREE.Material => ({ crimson: CORAL, navy: BLUE, forest: MINT, plum: PLUM, rust: BERRY, gold: HONEY, cream: CREAM, butter: CREAM } as Partial<Record<PaletteName, THREE.Material>>)[n] ?? tint(n, null, 0);

const lamp = new Map<string, THREE.MeshStandardMaterial>();
/** Lit horn for the bake's glow mesh: candle amber in four uneven shades (28 Dec: no coloured electric bulbs). */
export function bulb(tone: 'warm' | 'coral' | 'mint' | 'blue' = 'warm'): THREE.MeshStandardMaterial {
  let m = lamp.get(tone);
  if (!m) {
    const c = { warm: '#ffc988', coral: '#f7a55c', mint: '#ffd9a0', blue: '#ffb871' }[tone];
    lamp.set(tone, (m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.7 })));
  }
  return m;
}

/** A small horn lantern on its string: an iron cap over a lit four-sided body. */
export function bulbAt(p: P, x: number, y: number, z: number, tone: 'warm' | 'coral' | 'mint' | 'blue' = 'warm', r = 0.1): void {
  tube(p, r * 0.85, r * 0.62, r * 1.7, bulb(tone), x, y - r * 0.95, z, 4);
  cone(p, r * 1.15, r * 0.8, IRON, x, y + r * 0.7, z, 4);
}

/** Collects triangles with their own normals and leaves them as one mesh. */
export class Sheet {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  /** Four corners in order round the face; `n` = one normal for all, or one a corner. Wound so it is seen from the normal's side. */
  quad(a: V3, b: V3, c: V3, d: V3, n: V3 | readonly [V3, V3, V3, V3]): void {
    const each = (Array.isArray(n[0]) ? n : [n, n, n, n]) as readonly [V3, V3, V3, V3];
    const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]] as const;
    const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    const m = each[0]!;
    const q = [a, b, c, d];
    // Corners that fall together (a tip, a pole) make no triangle.
    const near = (i: number, j: number): boolean => Math.hypot(q[i]![0] - q[j]![0], q[i]![1] - q[j]![1], q[i]![2] - q[j]![2]) < 0.004;
    const flip = (f[0] || f[1] || f[2] ? f[0] * m[0] + f[1] * m[1] + f[2] * m[2] : -1) < 0;
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]] as const) {
      if (near(i, j) || near(j, k) || near(i, k)) continue;
      for (const c of flip ? [i, k, j] : [i, j, k]) {
        this.pos.push(...q[c]!);
        this.nor.push(...each[c]!);
      }
    }
  }
  /** The same face seen from both sides. */
  both(a: V3, b: V3, c: V3, d: V3, n: V3): void {
    this.quad(a, b, c, d, n);
    this.quad(a, b, c, d, [-n[0], -n[1], -n[2]]);
  }
  mesh(p: P, tone: Tone, pat: Pattern = 'none'): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.normalizeNormals();
    const m = painted(new THREE.Mesh(g, material(tone)), pat);
    p.add(m);
    return m;
  }
}

export type Profile = readonly (readonly [number, number])[];
export interface RoundOpts {
  /** From and to which angle (default all round). */
  a0?: number;
  a1?: number;
  /** Facets a stripe (default 2). */
  steps?: number;
  /** Seen from the inside (a lining). */
  inside?: boolean;
  /** Stripes left out (an entrance). */
  skip?: (i: number) => boolean;
  /** Stretches of a stadium: the middle pushed along x (0 = a circle). */
}
/** Cloth turned round (x, z): `prof` = (radius, height) from the hem up, `n` stripes in turn in `tones`, smooth over the curve. */
export function roundCloth(p: P, line: Profile, x: number, z: number, n: number, tones: readonly Tone[], o: RoundOpts = {}): void {
  const { a0 = 0, a1 = Math.PI * 2, steps = 2, inside = false } = o;
  const s = inside ? -1 : 1;
  // A tip is one point, or the facets would leave hairlines between them.
  const prof = line.map(([r, y]) => [r < 0.01 ? 0 : r, y] as const);
  // The normal of each ring: the mean of the slopes it joins.
  const slope = prof.slice(1).map((q, i) => { const [dr, dy] = [q[0] - prof[i]![0], q[1] - prof[i]![1]]; const l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l] as const; });
  const nrm = prof.map((_q, i) => { const [a, b] = [slope[Math.max(0, i - 1)]!, slope[Math.min(slope.length - 1, i)]!]; return [a[0] + b[0], a[1] + b[1]] as const; });
  const at = (i: number, a: number): V3 => [x + Math.sin(a) * prof[i]![0], prof[i]![1], z + Math.cos(a) * prof[i]![0]];
  const no = (i: number, a: number): V3 => [Math.sin(a) * nrm[i]![0] * s, nrm[i]![1] * s, Math.cos(a) * nrm[i]![0] * s];
  tones.forEach((tone, ti) => {
    const sh = new Sheet();
    for (let k = 0; k < n; k++) {
      if (k % tones.length !== ti || o.skip?.(k)) continue;
      for (let j = 0; j < steps; j++) {
        const [a, b] = [a0 + ((a1 - a0) * (k + j / steps)) / n, a0 + ((a1 - a0) * (k + (j + 1) / steps)) / n];
        for (let i = 0; i + 1 < prof.length; i++) sh.quad(at(i, a), at(i, b), at(i + 1, b), at(i + 1, a), [no(i, a), no(i, b), no(i + 1, b), no(i + 1, a)]);
      }
    }
    sh.mesh(p, tone);
  });
}

/** A line on the ground plan: the point at u (0..1) and which way is out. */
export type Edge = (u: number) => { x: number; z: number; nx: number; nz: number; y: number };
export const ringEdge = (x: number, z: number, r: number, y: number, a0 = 0, a1 = Math.PI * 2): Edge => (u) => {
  const a = a0 + (a1 - a0) * u;
  return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, nx: Math.sin(a), nz: Math.cos(a), y };
};
/** A straight edge from (x0, z0) to (x1, z1); out is to its left hand (from west to east: south). */
export const lineEdge = (x0: number, z0: number, x1: number, z1: number, y0: number, y1 = y0): Edge => {
  const l = Math.hypot(x1 - x0, z1 - z0) || 1;
  return (u) => ({ x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, nx: -(z1 - z0) / l, nz: (x1 - x0) / l, y: y0 + (y1 - y0) * u });
};
/** THE THICK WAVY HEM under a roof's edge: one round lobe a stripe, `drop` deep in its middle, a real cloth thickness. */
export function hem(p: P, edge: Edge, n: number, tones: readonly Tone[], drop = 0.34, thick = 0.07, segs = 4): void {
  tones.forEach((tone, ti) => {
    const sh = new Sheet();
    for (let k = 0; k < n; k++) {
      if (k % tones.length !== ti) continue;
      for (let j = 0; j < segs; j++) {
        const col = (t: number): { o: V3; i: V3; lo: V3; li: V3; n: V3 } => {
          const e = edge((k + t) / n);
          const d = drop * (0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)));
          return { o: [e.x + e.nx * thick, e.y + 0.03, e.z + e.nz * thick], i: [e.x, e.y + 0.03, e.z], lo: [e.x + e.nx * thick, e.y - d, e.z + e.nz * thick], li: [e.x, e.y - d, e.z], n: [e.nx, 0, e.nz] };
        };
        const [a, b] = [col(j / segs), col((j + 1) / segs)];
        const back: V3 = [-a.n[0], 0, -a.n[2]];
        sh.quad(a.o, b.o, b.lo, a.lo, [a.n, b.n, b.n, a.n]);
        sh.quad(a.i, b.i, b.li, a.li, back);
        sh.quad(a.o, b.o, b.i, a.i, [0, 1, 0]);
      }
    }
    sh.mesh(p, tone);
  });
}

/** Striped upright cloth along a line, from `y0` up to `top(u)`, seen from both sides. */
export function wallCloth(p: P, edge: Edge, n: number, tones: readonly Tone[], y0: number, top: (u: number) => number, half = false): void {
  tones.forEach((tone, ti) => {
    const sh = new Sheet();
    for (let k = 0; k < n; k++) {
      if (k % tones.length !== ti) continue;
      // A stripe under a peak is cut in its middle, so the peak stays sharp.
      const cuts = half ? [0, 0.5, 1] : [0, 1];
      for (let c = 0; c + 1 < cuts.length; c++) {
        const [u, v] = [(k + cuts[c]!) / n, (k + cuts[c + 1]!) / n];
        const [a, b] = [edge(u), edge(v)];
        sh.both([a.x, y0, a.z], [b.x, y0, b.z], [b.x, top(v), b.z], [a.x, top(u), a.z], [a.nx, 0, a.nz]);
      }
    }
    sh.mesh(p, tone);
  });
}

/** A round thing on its foot (a ball, a pin, a mug's belly): (radius, height) from the bottom up. */
export function turnedThing(p: P, prof: Profile, x: number, y: number, z: number, tone: Tone, n = 8, pat: Pattern = 'none'): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  p.add(g);
  roundCloth(g, prof, 0, 0, n, [tone], { steps: 1 });
  if (pat !== 'none') painted(g, pat);
  return g;
}
export const ballProfile = (r: number, n = 4): Profile => Array.from({ length: n + 1 }, (_v, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI; return [Math.max(0.001, Math.cos(a) * r), r + Math.sin(a) * r] as const; });

/** A squared fat post with a lighter cut top. */
export function post(p: P, x: number, z: number, h: number, w = 0.18, tone: Tone = WOOD, y = 0): void {
  painted(boxFaces(p, w, h, w, tone, x, y, z, [0, 1, 4, 5]), 'planks');
  painted(cone(p, w * 0.8, 0.1, tone === WOOD ? WOOD_LIGHT : tone, x, y + h, z, 4), 'planks');
}
/** A beam between two points (its middle line), square, seen from all sides. */
export function beam(p: P, a: V3, b: V3, w: number, tone: Tone, pat: Pattern = 'planks', h = w): void {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const m = painted(new THREE.Mesh(new THREE.BoxGeometry(w, h, Math.hypot(dx, dy, dz)), material(tone)), pat);
  m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.lookAt(b[0], b[1], b[2]);
  p.add(m);
}
/** A plank counter on a boarded front; its top at `h`. */
export function counter(p: P, x: number, z: number, w: number, d: number, h: number, front: Tone, top: Tone = WOOD_LIGHT): void {
  painted(shell(p, w - 0.12, h - 0.09, d - 0.12, front, x, 0, z), 'planks');
  painted(boxFaces(p, w, 0.1, d, top, x, h - 0.1, z, [0, 1, 2, 3, 4, 5]), 'planks');
  for (const s of [-1, 1]) painted(shell(p, 0.12, h - 0.1, d - 0.04, WOOD, x + s * (w / 2 - 0.08), 0, z), 'planks');
}
/** A turned barrel standing at (x, z): staves with a belly, two iron hoops. */
export function keg(p: P, x: number, z: number, r = 0.27, h = 0.62, tone: Tone = WOOD, y = 0): void {
  const g = turnedThing(p, [[r * 0.8, 0], [r, h * 0.5], [r * 0.8, h], [0.001, h]], x, y, z, tone, 7, 'planks');
  for (const k of [0.2, 0.74]) roundCloth(g, [[r * 0.92, h * k], [r * 0.94, h * (k + 0.1)]], 0, 0, 7, [IRON], { steps: 1 });
}

/** THE FAIR'S FENCE (sheet): a low stone kerb, fat posts with a cut top, two thick rails. */
export function fairFence(p: P, x0: number, z0: number, x1: number, z1: number, snow: boolean): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(len / 1.9));
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  painted(shell(p, alongX ? len : 0.34, 0.2, alongX ? 0.34 : len, STONE_LIGHT, mx, 0, mz), 'stone');
  for (const y of [0.42, 0.7]) painted(boxFaces(p, alongX ? len : 0.09, 0.13, alongX ? 0.09 : len, WOOD_LIGHT, mx, y, mz, alongX ? [2, 3, 4, 5] : [0, 1, 2, 3]), 'planks');
  if (snow) shell(p, alongX ? len : 0.11, 0.035, alongX ? 0.11 : len, SNOW, mx, 0.82, mz);
  for (let i = 0; i <= n; i++) post(p, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.9, 0.2);
}

export const HEMP = tint('tan', 'steel', 0.3);
const BULBS = ['warm', 'coral', 'warm', 'mint', 'warm', 'blue'] as const;
/** A sagging hemp rope with lanterns, hung uneven, from a to b. */
export function bulbString(p: P, a: V3, b: V3, sag = 0.35, seed = 0): void {
  const n = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.62));
  const at = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k];
  const sh = new Sheet();
  for (let i = 0; i < n; i++) {
    const [q, r] = [at(i / n), at((i + 1) / n)];
    const up = (v: V3, d: number): V3 => [v[0], v[1] + d, v[2]];
    const l = Math.hypot(r[0] - q[0], r[2] - q[2]) || 1;
    sh.both(up(q, -0.024), up(r, -0.024), up(r, 0.024), up(q, 0.024), [(r[2] - q[2]) / l, 0, -(r[0] - q[0]) / l]);
    if (i === 0) continue;
    bulbAt(p, q[0], q[1] - 0.16 - ((i * 7 + seed * 3) % 4) * 0.035, q[2], BULBS[(i + seed) % BULBS.length]);
  }
  sh.mesh(p, HEMP);
}
/** A sagging cord with plain pennants. */
export function pennants(p: P, a: V3, b: V3, sag = 0.3, seed = 0): void {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.42));
  const at = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k];
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  const out: V3 = [(b[2] - a[2]) / l, 0, -(b[0] - a[0]) / l];
  const tones = [CORAL, CREAM, BERRY, MINT, BLUE];
  const cord = new Sheet();
  tones.forEach((tone, ti) => {
    const sh = new Sheet();
    for (let i = 0; i < n; i++) {
      const [q, r] = [at(i / n), at((i + 1) / n)];
      if (ti === 0) cord.both([q[0], q[1] - 0.012, q[2]], [r[0], r[1] - 0.012, r[2]], [r[0], r[1] + 0.014, r[2]], [q[0], q[1] + 0.014, q[2]], out);
      if ((i + seed) % tones.length !== ti) continue;
      const mix = (k: number, d: number): V3 => [q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k - d, q[2] + (r[2] - q[2]) * k];
      sh.both(mix(0.1, 0), mix(0.9, 0), mix(0.52, 0.32), mix(0.48, 0.32), out);
    }
    sh.mesh(p, tone);
  });
  cord.mesh(p, WOOD_DARK);
}
/** A standing lantern of the fair (sheet): a stone foot, an iron cage, warm glass, a pointed cap. */
export function fairLantern(p: P, x: number, z: number, snow: boolean): void {
  painted(shell(p, 0.46, 0.3, 0.46, STONE_LIGHT, x, 0, z), 'stone');
  painted(shell(p, 0.3, 0.26, 0.3, STONE, x, 0.3, z), 'stone');
  tube(p, 0.05, 0.07, 0.9, IRON, x, 0.54, z, 5);
  cone(p, 0.16, 0.1, IRON, x, 1.38, z, 4).rotation.x = Math.PI;
  tube(p, 0.19, 0.14, 0.34, bulb(), x, 1.46, z, 4);
  cone(p, 0.32, 0.24, snow ? SNOW : IRON, x, 1.8, z, 4);
}
export const hexColor = (n: PaletteName): THREE.Color => new THREE.Color(hex(n));
export { IRON, STONE, STONE_LIGHT, WOOD, WOOD_DARK, WOOD_LIGHT };
