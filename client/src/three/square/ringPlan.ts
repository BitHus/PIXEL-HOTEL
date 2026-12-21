// CS-1 OUTER RING C3 (owner OK 14 Dec, docs/PLAN-OUTER-RING-13DEC.md C3, mock docs/art-sheets/outer-ring-13dec/option-C3.png): the pure
// layout of what lies round the castle square's walls: the shore line, the beach, the dock, the falls, the roads out of the three gates and
// the bins the baked meshes are cut in. World units = cells; the town spans x 0..w, z 0..h (48 x 36). No three.js, no rules, nothing walked.

import { townRoad } from '@pixel-hotel/shared';

export type Pt = readonly [number, number];

/** A small seeded random (mulberry32): the ring is the same on every visit and in every test. */
export function ringRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The shore's control points, west to east (the mock's C3 line): the beach runs x BEACH_X0..BEACH_X1, rocks and headlands past both ends. */
export const SHORE: readonly Pt[] = [
  [-120, 40], [-84, 42], [-64, 46.6], [-54, 53.4], [-42, 56], [-30, 55.8], [-14, 55.2], [0, 56.4], [14, 55.6], [26, 56.2], [40, 55.6],
  [56, 56.4], [70, 55.4], [84, 56.2], [96, 54.6], [104, 48.4], [116, 43], [160, 41],
];
export const BEACH_X0 = -50;
export const BEACH_X1 = 98;
/** The dock: its middle line x and how far it runs (z) from the sand out to the T-head. */
export const DOCK = { x: 30, z0: 50.6, z1: 67.4 } as const;
/** The falls: the lip's middle (x, z) and its height. */
export const FALLS = { x: -20.6, z: 24.2, h: 11 } as const;
/** The town park's lake by the west road (the real park is its own place; this is its picture from the square). */
export const TARN = { x: -14.5, z: 34, rx: 5.6, rz: 3.8 } as const;
/** How far the sea and the land reach (x and z), past the widest view a camera may take of the square. */
export const RING_X0 = -150;
export const RING_X1 = 200;
export const RING_Z0 = -80;
export const SEA_Z1 = 260;

/** Centripetal Catmull-Rom through the points, `per` samples per span (the mock's THREE curve, without three.js). */
export function smoothLine(pts: readonly Pt[], per = 8): Pt[] {
  const out: Pt[] = [];
  const at = (i: number): Pt => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number): number =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

let shoreCache: Pt[] | null = null;
/** The shore line, sampled (about every 2 cells). */
export function shoreLine(): Pt[] {
  shoreCache ??= smoothLine(SHORE, 12);
  return shoreCache;
}

/** The water's edge (z) at x: the shore line read west to east. */
export function shoreZ(x: number): number {
  const s = shoreLine();
  if (x <= s[0]![0]) return s[0]![1];
  for (let i = 0; i + 1 < s.length; i++) {
    const a = s[i]!, b = s[i + 1]!;
    if (x >= a[0] && x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / Math.max(1e-6, b[0] - a[0]);
  }
  return s[s.length - 1]![1];
}

/** The top of the beach (z) at x: where the meadow's dune grass meets the sand. */
export function duneZ(x: number): number {
  return 47.2 + Math.sin(x * 0.21) * 0.7 + Math.sin(x * 0.07 + 1) * 0.6;
}

/** The tide line (z) at x, where the sea leaves its things. */
export function tideZ(x: number): number {
  return shoreZ(x) - 2.4;
}

/** The roads out of the gates (the gate first), each ends at a place's picture. Widths in cells. W1a: the three gate roads (south, west,
 *  east) are DATA (stalls.json square.town.roads, shared townRoads.ts), the same lines the big world (?world=big) walks; the rest stay here. */
const gateRoad = (id: string): { id: string; pts: readonly Pt[]; w: number } => {
  const r = townRoad(id);
  if (!r) throw new Error(`stalls.json town.roads has no '${id}'`);
  return { id, pts: r.pts, w: r.w };
};
export const ROADS: readonly { id: string; pts: readonly Pt[]; w: number }[] = [
  gateRoad('south'),
  gateRoad('west'),
  { id: 'mill', pts: [[-12.4, 27.4], [-8.4, 31], [-6.4, 36], [-3.6, 41]], w: 1.3 },
  gateRoad('east'),
  { id: 'mine', pts: [[60, 14.4], [63, 11], [64.6, 7.4]], w: 1.6 },
  { id: 'crypt', pts: [[60, 14.4], [61.4, 19], [61, 25], [62.6, 30.6]], w: 1.6 },
];

/** Points along a polyline every `step` cells. */
export function alongLine(pts: readonly Pt[], step = 1.5): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, c = pts[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / step));
    for (let k = 0; k <= n; k++) out.push([a[0] + ((c[0] - a[0]) * k) / n, a[1] + ((c[1] - a[1]) * k) / n]);
  }
  return out;
}

/** Spots nothing tall may stand on: the roads, the river, the lake, the falls' pool, the mill, the mine, the crypt, the boathouse. */
let avoidCache: Pt[] | null = null;
export function avoidSpots(): Pt[] {
  if (avoidCache) return avoidCache;
  const out: Pt[] = [];
  for (const r of ROADS) out.push(...alongLine(r.pts));
  out.push(...alongLine(RIVER), ...alongLine(OUTFLOW));
  out.push([TARN.x, TARN.z], [TARN.x - 3.5, TARN.z], [TARN.x + 3.5, TARN.z], [TARN.x, TARN.z - 3], [TARN.x, TARN.z + 3]);
  out.push([64.6, 5], [64.6, 8.4], [65.4, 31.4], [65.4, 34], [63, 34], [68, 34], [61.5, 33]);
  out.push([FALLS.x, FALLS.z + 2.8], [FALLS.x - 3, FALLS.z + 2.8], [FALLS.x + 3, FALLS.z + 2.8], [FALLS.x, FALLS.z + 5]);
  out.push([-2.4, 43.4], [DOCK.x + 7.6, 49.6]);
  avoidCache = out;
  return out;
}

/** The falls' stream down to the lake, and the lake's outflow across the beach to the sea. */
export const RIVER: readonly Pt[] = [[FALLS.x + 0.4, FALLS.z + 4.4], [FALLS.x + 1.4, FALLS.z + 6.6], [-17.6, 31.6]];
export const OUTFLOW: readonly Pt[] = [[-14.5, 37.6], [-15.2, 42], [-14, 47], [-13.6, 52], [-13.2, 57]];

export const near = (x: number, z: number, pts: readonly Pt[], d: number): boolean => pts.some(([px, pz]) => Math.hypot(x - px, z - pz) < d);

/** True where a tree or rock may stand: outside the town and the walls' foot (4 cells), above the dune, off the roads and water. */
export function openGround(x: number, z: number, w: number, h: number): boolean {
  if (x > -7.5 && x < w + 7.5 && z > -18 && z < h + 11) return false;
  if (z > duneZ(x) - 1) return false;
  if (Math.abs(x - FALLS.x) < 6.5 && z > FALLS.z - 5 && z < FALLS.z + 1) return false;
  return !near(x, z, avoidSpots(), 2.6);
}

/** The bins the ring's baked geometry is cut in (each its own mesh, culled alone by the square's tight box cull). TALL parts (pines, peaks,
 *  boats) go to fine bins: columns of BIN_W cells (the town's x 0..48 = two columns) and bands north to south (z where the next starts),
 *  so a bin's box stays close to its things and does not reach into views that never show them. FLAT parts (ground, sea, sand, roads)
 *  go to coarse bins (their boxes are thin, the cull is exact for them). Small things go to DETAIL bins (Low quality hides them). */
export const BIN_W = 24;
export const BANDS: readonly [string, number][] = [['f', -52], ['r', -38], ['n', -20], ['h', -6], ['a', 10], ['b', 26], ['c', 44], ['s', 58], ['o', Infinity]];
const colOf = (cx: number, w: number): number => Math.max(-9, Math.min(9, Math.floor(cx / w)));
export function ringBin(cx: number, cz: number): string {
  const band = BANDS.find(([, z]) => cz < z)![0];
  // The far and middle ranges (few, big, plain peaks) take wide columns; the near range half as wide; the rest BIN_W.
  const w = band === 'f' || band === 'r' ? BIN_W * 4 : band === 'n' ? BIN_W * 2 : BIN_W;
  return `${band}:${colOf(cx, w) + 10}`;
}
const coarse = (cz: number): string => (cz < -6 ? 'n' : cz < 44 ? 'm' : 's');
/** The FLAT bins: 96-cell columns, three bands. */
export function ringFlatBin(cx: number, cz: number): string {
  return `g${coarse(cz)}:${colOf(cx, 96) + 10}`;
}
/** The DETAIL bins (small things Low quality hides): 48-cell columns, three bands, a key starting with 'd'. */
export function ringDetailBin(cx: number, cz: number): string {
  return `d${coarse(cz)}:${colOf(cx, 48) + 10}`;
}
