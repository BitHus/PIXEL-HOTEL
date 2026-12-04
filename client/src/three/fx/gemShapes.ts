// GS2 ONE SILHOUETTE PER GEM SIZE (owner 4 Dec, docs/RESEARCH-GEM-SIZES-4DEC.md): each denomination has its own cut, so the five read
// apart by SHAPE (phone, grayscale, colour-blind), not only by colour and size:
//   1   ROUND CHIP   blue    a small round brilliant, as wide as tall (also the price / pill icon: the ONLY gem on prices)
//   5   BAGUETTE     green   the 'long gem': a step-cut bar lying flat, about 2.6 x as long as deep
//   25  TALL KITE    violet  an upright 6-sided crystal, short crown, long point down (taller than wide)
//   100 WIDE BRILLIANT amber a low, wide 10-sided brilliant with a big table (wider than tall)
//   500 HEART        crimson a puffy faceted heart standing up, heart-shaped table on the front
// Flat facets coloured from ONE Endesga ramp (dark, mid, light) by how much each facet faces the key light (top-left); the table stays
// mid so the light step stays a few small facets. Used by the instanced 3D drops (fx/gems3d.ts) AND the baked icons (fx/gemIconBake.ts),
// so the icon and the ground gem are the same drawing (GEM LOOK 4 DEC: brilliant star + girdle facets on 1 and 100; GEM LIGHT FIX: ONE top-left light, the underside lifted to mid on the key side and deepest bottom-right, never a glow on the shadow side). Cheap: 48 .. 112 triangles a gem (instanced, one draw call per denomination).
import * as THREE from 'three';
import { PALETTE, PALETTE_NAMES, type GemDenom, type PaletteName } from '@pixel-hotel/shared';

const hexOf = (n: PaletteName): string => PALETTE[PALETTE_NAMES.indexOf(n)]!;

/** One planar facet; `table` = the big flat face (kept mid, carries the icon glint). */
export interface GemFacet {
  pts: THREE.Vector3[];
  table?: boolean;
  /** GEM LOOK 4 DEC: a table WEDGE (pts[0] = the table centre): the wedges toward the key are the light step, a bright table
   *  highlight round the glint (a dark wedge read as a notch at 24 px, so the darker core lives in the pavilion). */
  wedge?: boolean;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** A ring of `n` points round Y at height y, radius rx (x) / rz (z), turned by `turn` steps. */
function ring(n: number, rx: number, y: number, turn = 0, rz = rx): THREE.Vector3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + turn) / n) * Math.PI * 2;
    return V(Math.cos(a) * rx, y, Math.sin(a) * rz);
  });
}

/** Facets between two rings of the same length (quads), a fan to a point, or a flat cap. */
function band(a: THREE.Vector3[], b: THREE.Vector3[], out: GemFacet[]): void {
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    out.push({ pts: [a[i]!, b[i]!, b[j]!, a[j]!] });
  }
}
function fan(r: THREE.Vector3[], tip: THREE.Vector3, out: GemFacet[], table = false): void {
  for (let i = 0; i < r.length; i++) out.push({ pts: [tip, r[i]!, r[(i + 1) % r.length]!], table });
}

/**
 * GEM LOOK 4 DEC: a real brilliant pattern (more facets, owner: "more of a real gem"): the n-sided table, then per table edge two
 * UPPER-GIRDLE triangles and a STAR triangle down to a 2n-sided girdle; below, two LOWER-GIRDLE triangles and a pavilion facet per
 * pavilion point. Each triangle has its own plane, so the lighting breaks crown and pavilion into many small facets.
 * `t` = table ring (n, t[i] above g[2i + 1]), `g` = girdle ring (2n); `gb` = girdle bottom (2n), `l` = pavilion ring (n, under g[2i + 1]).
 */
/** The table of a brilliant: a star of WEDGES from the centre (toned by where they point, see GemFacet.wedge). */
function brilliantTable(t: THREE.Vector3[], centre: THREE.Vector3, out: GemFacet[]): void {
  for (let i = 0; i < t.length; i++) out.push({ pts: [centre, t[i]!, t[(i + 1) % t.length]!], table: true, wedge: true });
}

/** A table wedge's tone: its direction from the table centre (in plan) against the key: toward = light, else mid. */
function wedgeTone(pts: readonly THREE.Vector3[], key: THREE.Vector3): GemTone {
  const dx = (pts[1]!.x + pts[2]!.x) / 2 - pts[0]!.x, dz = (pts[1]!.z + pts[2]!.z) / 2 - pts[0]!.z;
  const dl = Math.hypot(dx, dz), kl = Math.hypot(key.x, key.z);
  const d = dl < 1e-6 || kl < 1e-6 ? 0 : (dx * key.x + dz * key.z) / (dl * kl);
  return d > 0.35 ? 'light' : 'mid';
}
function brilliantCrown(t: THREE.Vector3[], g: THREE.Vector3[], out: GemFacet[]): void {
  const n = t.length;
  for (let i = 0; i < n; i++) {
    const g2 = g[(2 * i + 2) % (2 * n)]!;
    out.push({ pts: [t[i]!, g[2 * i]!, g[2 * i + 1]!] }, { pts: [t[i]!, g[2 * i + 1]!, g2] }, { pts: [t[i]!, g2, t[(i + 1) % n]!] });
  }
}
function brilliantPavilion(gb: THREE.Vector3[], l: THREE.Vector3[], out: GemFacet[]): void {
  const n = l.length;
  for (let i = 0; i < n; i++) {
    const g2 = gb[(2 * i + 2) % (2 * n)]!;
    out.push({ pts: [gb[2 * i]!, gb[2 * i + 1]!, l[i]!] }, { pts: [gb[2 * i + 1]!, g2, l[i]!] }, { pts: [l[i]!, g2, l[(i + 1) % n]!] });
  }
}

/** 1: a round brilliant chip. 8-sided table, 16-sided girdle radius 1, height 1.67 (y -1.05 .. 0.62), a rounded pavilion to a point. */
function roundChip(): GemFacet[] {
  const f: GemFacet[] = [];
  const table = ring(8, 0.56, 0.62, 0.5);
  const girdle = ring(16, 1, 0.14);
  const gBot = ring(16, 1, 0.0);
  const low = ring(8, 0.62, -0.5, 0.5);
  brilliantTable(table, V(0, 0.62, 0), f);
  brilliantCrown(table, girdle, f);
  band(girdle, gBot, f);
  brilliantPavilion(gBot, low, f);
  fan(low, V(0, -1.05, 0), f);
  return f;
}

/** 5: the long baguette, a step-cut bar along X lying flat: 2.8 long, 1.2 deep, 1.1 high (chunky, never a stick). */
function baguette(): GemFacet[] {
  const f: GemFacet[] = [];
  const rect = (hx: number, hz: number, y: number): THREE.Vector3[] => [V(hx, y, hz), V(hx, y, -hz), V(-hx, y, -hz), V(-hx, y, hz)];
  const table = rect(1.1, 0.32, 0.58);
  const step = rect(1.3, 0.52, 0.4);
  const gTop = rect(1.4, 0.6, 0.14);
  const gBot = rect(1.4, 0.6, -0.06);
  const keel = rect(1.05, 0.16, -0.5);
  f.push({ pts: [...table].reverse(), table: true });
  band(table, step, f);
  band(step, gTop, f);
  band(gTop, gBot, f);
  band(gBot, keel, f);
  f.push({ pts: keel });
  return f;
}

/** 25: the tall kite, an upright 6-sided crystal: width 1.44, height 2.65 (short crown, long point down). */
function tallKite(): GemFacet[] {
  const f: GemFacet[] = [];
  const table = ring(6, 0.32, 1.1, 0.5);
  const girdle = ring(6, 0.72, 0.52);
  const waist = ring(6, 0.72, 0.36);
  fan(table, V(0, 1.1, 0), f, true);
  band(table, girdle, f);
  band(girdle, waist, f);
  fan(waist, V(0, -1.55, 0), f);
  return f;
}

/** 100: the wide brilliant, 10-sided table, 20-sided girdle radius 1.3, height 1.55: low crown with a big table, a deep point below (wider than tall). */
function wideBrilliant(): GemFacet[] {
  const f: GemFacet[] = [];
  const table = ring(10, 0.7, 0.5, 0.5);
  const girdle = ring(20, 1.3, 0.12);
  const gBot = ring(20, 1.3, 0.0);
  brilliantTable(table, V(0, 0.5, 0), f);
  brilliantCrown(table, girdle, f);
  band(girdle, gBot, f);
  fan(gBot, V(0, -1.05, 0), f);
  return f;
}

/** The heart outline in the XY plane (front = +Z), `n` points from the top notch round, width about 2.3, height about 2.1, centred. */
function heartOutline(n: number, s: number, z: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push(V((x / 14) * s, ((y + 2.5) / 14) * s, z));
  }
  return pts;
}

/** 500: a puffy faceted heart standing up (front +Z): heart-shaped table, crown band, side band, a faceted back to one point. */
function heart(): GemFacet[] {
  const f: GemFacet[] = [];
  const N = 16;
  const table = heartOutline(N, 0.5, 0.42);
  const front = heartOutline(N, 1, 0.16);
  const back = heartOutline(N, 1, -0.16);
  fan(table, V(0, (2.5 / 14) * 0.5 + 0.02, 0.42), f, true);
  band(table, front, f);
  band(front, back, f);
  fan(back, V(0, 0.15, -0.46), f);
  return f;
}

const BUILDERS: Record<GemDenom, () => GemFacet[]> = { 1: roundChip, 5: baguette, 25: tallKite, 100: wideBrilliant, 500: heart };

/** The facets of a denomination's gem in its own space (y up; the heart's front faces +Z, the baguette lies along X). */
export const gemFacets = (denom: GemDenom): GemFacet[] => BUILDERS[denom]();

/** Outward unit normal of a planar facet (the gem's centre is near the origin). */
function normalOf(pts: readonly THREE.Vector3[], centre: THREE.Vector3): THREE.Vector3 {
  const n = new THREE.Vector3().subVectors(pts[1]!, pts[0]!).cross(new THREE.Vector3().subVectors(pts[2]!, pts[0]!));
  if (n.lengthSq() < 1e-12 && pts.length > 3) n.subVectors(pts[2]!, pts[0]!).cross(new THREE.Vector3().subVectors(pts[3]!, pts[0]!));
  n.normalize();
  const mid = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length).sub(centre);
  return n.dot(mid) < 0 ? n.negate() : n;
}

/** Ramp step of a facet: the table mid, facets turned to the key light (dot > lightCut) light, toward it (dot > midCut) mid, the rest dark. */
export function facetStep(n: THREE.Vector3, key: THREE.Vector3, table: boolean, lightCut = 0.62, midCut = 0.05): 0 | 1 | 2 {
  if (table) return 1;
  const d = n.dot(key);
  return d > lightCut ? 2 : d > midCut ? 1 : 0;
}

/** GEM LOOK tones: the three ramp steps plus DEEP (the deepest, still coloured tone, bottom-right away from the key). */
export type GemTone = 'deep' | 'dark' | 'mid' | 'light';

/**
 * GEM LIGHT FIX 4 DEC (owner: "the light on the gem sits on 2 different sides"): ONE light, from the top-left. A facet that faces DOWN
 * (the pavilion) never gets the light step: the facets that lean toward the key or to the front (in plan) are MID (soft ambient lift, so
 * the underside is never black), the next ones DARK and only those turned straight away from the key are DEEP (the bottom-right, the end of the gradient). Nothing on
 * the shadow side is brighter than the lit side (no through-light glow, no rim). Upper facets keep facetStep. `n`, `key` unit vectors (y up).
 */
export function facetTone(n: THREE.Vector3, key: THREE.Vector3, table: boolean, lightCut = 0.62, midCut = 0.05): GemTone {
  if (!table && n.y < -0.3) {
    const hl = Math.hypot(n.x, n.z), kl = Math.hypot(key.x, key.z);
    const toward = hl < 1e-6 || kl < 1e-6 ? 0 : (n.x * key.x + n.z * key.z) / (hl * kl);
    return toward > -0.3 ? 'mid' : toward > -0.75 ? 'dark' : 'deep';
  }
  return (['dark', 'mid', 'light'] as const)[facetStep(n, key, table, lightCut, midCut)];
}

export interface GemBuildOpts {
  /** Applied to the points BEFORE the facets are lit (icons: face the camera, a small turn). */
  orient?: THREE.Matrix4;
  lightCut?: number;
  midCut?: number;
  /** The deepest underside tone, bottom-right (default: the ramp's dark). */
  deep?: PaletteName;
}

/** The gem as flat-shaded triangles with vertex colours from `ramp` (dark, mid, light); `key` = direction TO the key light. */
export function gemShapeGeometry(denom: GemDenom, ramp: readonly [PaletteName, PaletteName, PaletteName], key: THREE.Vector3, opts: GemBuildOpts = {}): THREE.BufferGeometry {
  const k = key.clone().normalize();
  const [dark, mid, light] = ramp.map((r) => new THREE.Color(hexOf(r))) as [THREE.Color, THREE.Color, THREE.Color];
  const tones: Record<GemTone, THREE.Color> = {
    deep: opts.deep ? new THREE.Color(hexOf(opts.deep)) : dark,
    dark,
    mid,
    light,
  };
  const facets = gemFacets(denom).map((f) => ({ ...f, pts: f.pts.map((p) => (opts.orient ? p.clone().applyMatrix4(opts.orient) : p.clone())) }));
  const centre = new THREE.Vector3();
  let count = 0;
  for (const f of facets) for (const p of f.pts) (centre.add(p), count++);
  centre.multiplyScalar(1 / count);
  const pos: number[] = [];
  const col: number[] = [];
  for (const f of facets) {
    const n = normalOf(f.pts, centre);
    const c = tones[f.wedge ? wedgeTone(f.pts, k) : facetTone(n, k, !!f.table, opts.lightCut, opts.midCut)];
    let pts = f.pts;
    const raw = new THREE.Vector3().subVectors(pts[1]!, pts[0]!).cross(new THREE.Vector3().subVectors(pts[2]!, pts[0]!));
    if (raw.lengthSq() > 1e-12 && raw.dot(n) < 0) pts = [...pts].reverse(); // outward winding (three.js front = counter-clockwise outside)
    for (let t = 1; t < pts.length - 1; t++) {
      for (const v of [pts[0]!, pts[t]!, pts[t + 1]!]) {
        pos.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); // non-indexed: one normal per facet
  g.computeBoundingBox();
  return g;
}

/** Where the icon glint lies, per cut (own space): on the table toward the top-left; 'y' = a top table, 'z' = the heart's front table. */
const GLINT_AT: Record<GemDenom, { at: [number, number, number]; normal: 'y' | 'z' }> = {
  1: { at: [-0.2, 0.63, -0.16], normal: 'y' },
  5: { at: [-0.55, 0.59, -0.06], normal: 'y' },
  25: { at: [-0.08, 1.11, -0.06], normal: 'y' },
  100: { at: [-0.28, 0.51, -0.2], normal: 'y' },
  500: { at: [-0.3, 0.36, 0.43], normal: 'z' },
};

/** The icon glint: a small slanted white chip lying on the table near its top-left (unlit), placed per cut, then turned by orient. */
export function gemShapeGlint(denom: GemDenom, orient?: THREE.Matrix4, size = 1): THREE.Mesh {
  const { at, normal } = GLINT_AT[denom];
  const c = V(...at);
  const side = V(1, 0, 0);
  const dir = normal === 'y' ? V(0, 0, -1) : V(0, 1, 0); // 'up' on screen across the table
  const a = 0.15 * size, b = 0.07 * size;
  const p = [
    c.clone().addScaledVector(side, -a).addScaledVector(dir, -b),
    c.clone().addScaledVector(side, a).addScaledVector(dir, -b),
    c.clone().addScaledVector(side, a * 0.7).addScaledVector(dir, b),
    c.clone().addScaledVector(side, -a * 0.7).addScaledVector(dir, b),
  ].map((v) => (orient ? v.applyMatrix4(orient) : v));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], p[2], p[1], p[0], p[3], p[2]].flatMap((v) => [v!.x, v!.y, v!.z]), 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
}
