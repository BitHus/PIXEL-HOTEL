// LAND BANK (25 Dec): how natural ground runs into still water. A water cell keeps its place in the rules (a full, unwalkable cube); only the
// drawing lets the ground beside it slope into it, so the waterline is one soft joined line instead of a staircase of sawn cubes.
// Pure and small: the land's mesher (realmMeshCore.ts, also in the worker) draws the slope and the water's mesher (water3d.ts) lays its foam
// where that slope goes under, both from bankAt() on the SAME grid lines, so the two always meet.
// Everything here reads only the eight cells round the water cell and fades to nothing one block away from the land: two water cells side by
// side always agree on the edge they share (no cracks, also across chunks).

/** The grid lines of one water cell: close together near the land, where the line runs. Hundredths of a block (the packed positions). */
export const BANK_LINES = [0, 0.13, 0.32, 0.68, 0.87, 1] as const;
/** Under water a few lines do. */
export const BED_LINES = [0, 0.32, 0.68, 1] as const;
/** The slope's reach (blocks) along a straight bank, the extra where it fills an inner corner, and the most there is. */
export const BANK_REACH = 0.58;
const CORNER_FILL = 3.4;
/** In a hole or a ditch (land on two facing sides) far less, or a one-block pond would fill up. */
const NARROW_FILL = 0.3;
/** LAND GROUND 26 DEC: and there the slope is steep: two gentle ones left a strip so thin that it was all foam, no water. */
const NARROW_STEEP = 0.5;
/** The share of the reach where the slope passes the water's surface. */
export const LINE_AT = 0.48;
/** Where it has gone down to the bed, in shares of the reach. */
export const BANK_END = 1.6;

/** The offsets of the eight cells round a water cell; bankAt's `land` holds one flag for each, in this order. */
export const BANK_AROUND: readonly (readonly [number, number])[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** The grid lines (along x, along z) one cell is cut on: along a plain straight bank two pieces do; every line that meets the next cell stays. */
export function bankLines(land: readonly boolean[], bed: boolean): readonly [readonly number[], readonly number[]] {
  const L = bed ? BED_LINES : BANK_LINES;
  const long = bed ? [0, 1] : [0, 0.5, 1];
  const [nw, n, ne, w, e, sw, s, se] = land;
  if (!w && !e && ((n && !s && !sw && !se) || (s && !n && !nw && !ne))) return [long, L];
  if (!n && !s && ((w && !e && !ne && !se) || (e && !w && !nw && !sw))) return [L, long];
  return [L, L];
}

export interface BankPoint {
  /** Height of the slope in its cell: 1 = level with the land, 0 = the bed. */
  h: number;
  /** Blocks past the waterline: below 0 = dry ground, above 0 = water. */
  out: number;
  /** Shares of the reach away from the land. */
  t: number;
}

const ease = (x: number): number => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};
/** Slow ups and downs of the reach (world place), so a long straight bank is not a ruler. */
const wander = (x: number, z: number): number => 1 + 0.1 * Math.sin(x * 1.7 + z * 0.6 + 0.8) + 0.08 * Math.sin(z * 2.1 - x * 0.9);

/** Land faces land across this cell, or the ditch bends here (the corner inside the bend is land too). */
const isNarrow = ([nw, n, ne, w, e, sw, s, se]: readonly boolean[]): boolean =>
  !!((n && s) || (w && e) || (w && s && ne) || (w && n && se) || (e && s && nw) || (e && n && sw));
/** How narrow the water is at (u, v), 0..1. An edge two water cells share is narrow when land stands at both its ends: both cells see the
 *  same columns there, so they agree; inside, the cell's own answer blends in. */
function narrowAt(land: readonly boolean[], u: number, v: number): number {
  const [nw, n, ne, w, e, sw, s, se] = land;
  let sum = isNarrow(land) ? 2 : 0;
  let all = 2;
  for (const [closed, d, a, b] of [[w, u, n || nw, s || sw], [e, 1 - u, n || ne, s || se], [n, v, w || nw, e || ne], [s, 1 - v, w || sw, e || se]] as const) {
    if (closed) continue;
    const k = a && b ? 1 : 0;
    if (d < 1e-6) return k;
    sum += k / d;
    all += 1 / d;
  }
  return sum / all;
}

/** The slope at (u, v) of a water cell at world column (x, z); `water` = the surface height in the cell
 *  (1 = a step in the bed, wholly under water). */
export function bankAt(land: readonly boolean[], x: number, z: number, u: number, v: number, water: number): BankPoint {
  let d = 1;
  BANK_AROUND.forEach(([dx, dz], i) => {
    if (!land[i]) return;
    d = Math.min(d, Math.hypot(Math.max(dx - u, u - dx - 1, 0), Math.max(dz - v, v - dz - 1, 0)));
  });
  if (d >= 1) return { h: 0, out: 1, t: 9 };
  // an inner corner fills up; at the cell's open edges this is 0, so the next cell agrees
  const [n, w, e, s] = [land[1]!, land[3]!, land[4]!, land[6]!];
  const corner = Math.max(w ? 1 - u : 0, e ? u : 0) * Math.max(n ? 1 - v : 0, s ? v : 0);
  const narrow = narrowAt(land, u, v);
  const reach = (1 - NARROW_STEEP * narrow) * (BANK_REACH + (isNarrow(land) ? NARROW_FILL : CORNER_FILL) * corner) * wander(x + u, z + v);
  const t = d / reach;
  // a gentle shoulder (a steep one shades itself in ragged teeth), a short beach, then down to the bed
  const h = t < LINE_AT ? 1 - (1 - water) * (t / LINE_AT) ** 1.2 : water * (1 - ease((t - LINE_AT) / (BANK_END - LINE_AT)));
  return { h, out: d - LINE_AT * reach, t };
}
