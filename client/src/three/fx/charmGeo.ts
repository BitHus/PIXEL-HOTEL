// ICON CHARMS: the shared types, Endesga colours and small geometry helpers of the baked 3D icon charms
// (fx/iconCharms3d.ts = tools, ores, tabs, branch emblems; fx/skillCharms3d.ts = the 92 skill node charms, R2).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type V3 = readonly [number, number, number];
export interface Ramp {
  readonly d: string;
  readonly m: string;
  readonly l: string;
  /** SKILL ICONS R2: the node's ONE accent colour (natural colour of its key part: a red plume, a cyan gem). */
  readonly a?: string;
}
export interface Part {
  readonly geo: THREE.BufferGeometry;
  readonly c: string;
  readonly p?: V3;
  readonly r?: V3;
  readonly s?: V3;
  /** Faceted (rocks, gems). */
  readonly flat?: boolean;
}
export type Pose = 'face' | 'stand';
export interface Shape {
  readonly pose: Pose;
  /** 'stand' only: extra turn about y (radians; 0.5 shows the front nearly square on, for faces and covers). */
  readonly turn?: number;
  /** 'face' only: roll in the picture plane (radians; FISH ICONS R1: a fish lifts its nose up-left to fill the square). */
  readonly roll?: number;
  readonly parts: (k: Ramp) => Part[];
}

// Endesga 32 by name (shared/palette.ts order).
export const C = {
  rust: '#be4a2f', clay: '#d77643', cream: '#ead4aa', sand: '#e4a672', oak: '#b86f50', walnut: '#733e39', ink: '#3e2731',
  wine: '#a22633', red: '#e43b44', orange: '#f77622', amber: '#feae34', butter: '#fee761', lime: '#63c74d', green: '#3e8948',
  forest: '#265c42', pine: '#193c3e', navy: '#124e89', sky: '#0099db', cyan: '#2ce8f5', white: '#ffffff', silver: '#c0cbdc',
  steel: '#8b9bb4', slate: '#5a6988', dusk: '#3a4466', night: '#262b44', black: '#181425', plum: '#68386c', orchid: '#b55088',
  rose: '#f6757a', peach: '#e8b796', tan: '#c28569',
} as const;
/** WARE (24 Dec, owner: no warm cast; read off his sheet in neutral light): what tableware is made of, so wood, brass, iron and china stand apart.
 * In-between shades for 3D things; the table model and its bag icon use the same ones. */
export const WARE = {
  brass: '#b88d3c', brassLit: '#d9b65c', brassDark: '#8a682c', wood: '#8f6440', woodLit: '#ad8054', woodDark: '#573a2a', iron: '#43596b',
  china: '#f1efea', chinaShade: '#c6c5c4', chinaRim: '#7f94ad', chinaLine: '#4a6fae', crust: '#cf9850', crustDark: '#935d34', pewter: '#7c838e', pewterDark: '#5f6672',
} as const;

// ---- geometry helpers (fresh geometry per call; the bake page disposes them) ----
/** SAME-MODEL RULE (4 Dec): 1 = the bake's full detail; lower (withCharmDetail) = fewer segments, for in-world copies of a charm
 *  (tavern/carryModels3d.ts builds the carried mug from the SAME parts as the bag icon, under the 500-triangle prop budget). */
let detail = 1;
const segs = (n: number, min: number): number => (detail === 1 ? n : Math.max(min, Math.round(n * detail)));
/** Runs `make` with the helpers at `k` of their segment counts (each at least a small minimum); the bake never calls it. */
export function withCharmDetail<T>(k: number, make: () => T): T {
  const was = detail;
  detail = k;
  try {
    return make();
  } finally {
    detail = was;
  }
}
export const rb = (w: number, h: number, d: number, r = Math.min(w, h, d) * 0.3): THREE.BufferGeometry =>
  detail === 1 ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d);
export const cy = (rt: number, rbot: number, h: number, seg = 24): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rbot, h, segs(seg, 8));
/** A body turned about +y through [radius, height] points, bottom to top on the outside (a way back down with a smaller radius = its inside). Never under 12 sides. */
export function turnedBody(pts: readonly (readonly [number, number])[], seg = 32): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs(seg, 12));
  // a point on the axis is one corner, not a ring: leave out the flat triangles there
  const n = pts.length;
  const all = [...g.index!.array];
  const keep: number[] = [];
  for (let i = 0; i < all.length; i += 3) {
    const t = all.slice(i, i + 3);
    if (t.filter((v) => pts[v % n]![0] === 0).length < 2) keep.push(...t);
  }
  g.setIndex(keep);
  return g;
}
/** A flat hoop round a body of radius `r`, `h` high: only its outside. Never under 12 sides. */
export const hoopBand = (r: number, h: number, seg = 32): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, h, segs(seg, 12), 1, true);
export const sp = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, segs(24, 5), segs(16, 3));
export const to = (R: number, t: number, arcLen = Math.PI * 2): THREE.BufferGeometry => new THREE.TorusGeometry(R, t, segs(12, 3), segs(32, 5), arcLen);
export const co = (r: number, h: number, seg = 20): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, segs(seg, 5));
export const ic = (r: number): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 0);
export const ca = (r: number, len: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, len, segs(6, 2), segs(16, 4));
/** A flat outline (x, y points, counter-clockwise) extruded to `t` thick with a soft round bevel; centred on z. */
export function ext(pts: readonly (readonly [number, number])[], t: number, bevel = 0.05, bevelSegments = 5): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments, curveSegments: 16 });
  g.translate(0, 0, -t / 2);
  return g;
}
/** Points along an arc (centre cx, cy; radius r; from a0 to a1 radians). */
export function arc(cx: number, cy0: number, r: number, a0: number, a1: number, n = 14): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + r * Math.cos(a), cy0 + r * Math.sin(a)]);
  }
  return out;
}
/** A smooth tapering tube through [x, y, z, radius] points, closed at both ends (R4 recipes: the mead horn, stems, kelp stalks). */
export function taper(pts: readonly (readonly [number, number, number, number])[], tubular = 28, radial = 20): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const n = segs(tubular, 5);
  const m = segs(radial, 4);
  const g = new THREE.TubeGeometry(curve, n, 1, m, false);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, c);
    const t = curve.getUtoTmapping(i / n, 0) * (pts.length - 1);
    const j = Math.min(pts.length - 2, Math.floor(t));
    const r = i === 0 || i === n ? 0 : pts[j]![3] + (pts[j + 1]![3] - pts[j]![3]) * (t - j); // the end rings close to a point
    for (let k = 0; k <= m; k++) {
      const v = i * (m + 1) + k;
      pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * r, c.y + (pos.getY(v) - c.y) * r, c.z + (pos.getZ(v) - c.z) * r);
    }
  }
  return g;
}
/** A star outline with `n` points (outer radius ro, inner ri), first point straight up. */
export function star(n: number, ro: number, ri: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / n;
    const r = i % 2 ? ri : ro;
    out.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return out;
}
/** Scale and move an outline. */
export function xf(pts: readonly (readonly [number, number])[], s: number, dx = 0, dy = 0): [number, number][] {
  return pts.map(([x, y]) => [x * s + dx, y * s + dy]);
}
/** A thin rod from (x0, y0) to (x1, y1) in the picture plane (z = z0). */
export function line(x0: number, y0: number, x1: number, y1: number, r: number, c: string, z0 = 0): Part[] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  return [{ geo: cy(r, r, Math.hypot(dx, dy), 8), c, p: [(x0 + x1) / 2, (y0 + y1) / 2, z0], r: [0, 0, Math.atan2(-dx, dy)] }];
}
