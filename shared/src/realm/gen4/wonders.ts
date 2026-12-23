// WONDERS (owner 23 Dec; design sheets in the vault, Beelden/Ontwerpbladen 'Ontwerpblad Wonder 1..3'): on three of the five wild world kinds
// a giant stands on, round or beside the block landmark. LOOK ONLY and nothing is saved: what it is and where follows from the seed, and it
// stands as long as most of its landmark's blocks do (dig them away and the wonder is gone). Its low parts are solid for the WALK through
// the trunk hook (walk.ts setRealmTrunks), so the grid's cells, the codec and the golden hash stay as they are.
// Coordinates: the origin is the landmark's middle column at (x, z) corner, y = the first level over its ground.
import { getCell, R_AIR, type RealmCell, type RealmGrid } from '../grid.ts';
import type { WorldKind } from './config.ts';
import { world4 } from './world.ts';

export type WonderId = 'keg_wyrm' | 'sky_carp' | 'water_clock';
export const WONDER_OF: Readonly<Partial<Record<WorldKind, WonderId>>> = { island: 'keg_wyrm', heights: 'sky_carp', valley: 'water_clock' };
/** The wonder stands while at least this share of its landmark's blocks is there. */
export const WONDER_STANDS = 0.6;

export interface Wonder {
  id: WonderId;
  at: RealmCell;
  cells: readonly RealmCell[];
}

/** The keg wyrm's body: x, y, z, radius along its length, tail to neck (a Catmull-Rom line; the client draws the same one). */
export const WYRM_PATH: readonly (readonly [number, number, number, number])[] = [
  [-4.3, 2.4, 5, 0.12], [-5, 1.2, 4.1, 0.28], [-4.1, 0.5, 3.1, 0.45], [-2.2, 0.62, 3.5, 0.6], [-0.5, 0.8, 2.9, 0.75], [0.1, 1.3, 1, 0.85], [1, 1.9, -1.4, 0.9],
  [3.7, 2.7, -2.3, 0.95], [6.3, 3.6, -0.9, 1], [6.4, 4.6, 1.9, 1], [4.3, 5.4, 3.3, 1], [1, 6.1, 3.4, 1], [-2.6, 6.9, 3.1, 1], [-5, 7.9, 1.4, 0.98], [-4.1, 8.9, -0.9, 0.95],
  [-1.4, 9.2, -1.1, 0.92], [1.6, 9.3, -1.2, 0.9], [3.9, 9.9, -0.2, 0.85], [4.6, 11.3, 1.2, 0.75], [3.7, 12.8, 1.6, 0.66], [3.6, 13.9, 2.4, 0.6],
];
/** The water clock's round foot (middle x, z, radius) and its basin with the wheel (x0, x1, z0, z1). */
export const CLOCK_FOOT = { x: 1, z: 0.5, r: 3 } as const;
export const CLOCK_BASIN = { x0: -3.4, x1: 2.4, z0: 3, z1: 5.3 } as const;
/** The sky carp's two mooring stakes (column middles). */
export const CARP_STAKES: readonly (readonly [number, number])[] = [[4.5, -1.5], [-1.5, 4.5]];

/** A point on a Catmull-Rom line at t in 0..1. */
export function splineAt(ps: readonly (readonly number[])[], t: number): number[] {
  const n = ps.length - 1;
  const f = Math.min(n - 1e-6, Math.max(0, t) * n);
  const i = Math.floor(f);
  const u = f - i;
  const g = (k: number): readonly number[] => ps[Math.max(0, Math.min(n, k))]!;
  return g(i).map((b, d) => {
    const a = g(i - 1)[d]!;
    const c = g(i + 1)[d]!;
    const e = g(i + 2)[d]!;
    return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - e) * u * u + (3 * b - a - 3 * c + e) * u * u * u);
  });
}

/** The wonder of a land (null: its kind has none, or it is no wild world). */
export function wonderOf(land: { gen: number; seed: number }): Wonder | null {
  if (land.gen !== 4) return null;
  const w = world4(land.seed);
  const id = WONDER_OF[w.kind];
  if (!id) return null;
  const { x, z, cells } = w.landmark;
  return { id, at: { x, y: Math.min(...cells.map((c) => c.y)), z }, cells };
}

/** The wonder that stands on this grid now (null = none, or its landmark was dug away). */
export function standingWonder(g: RealmGrid): Wonder | null {
  const w = wonderOf(g);
  if (!w) return null;
  let left = 0;
  for (const c of w.cells) if (getCell(g, c.x, c.y, c.z) !== R_AIR) left++;
  return left >= w.cells.length * WONDER_STANDS ? w : null;
}

/** Levels round the ground a low part blocks (the ground may lie a step lower beside the landmark's flat disc). */
const LOW = -2;
const HIGH = 3;

/** The solid cells of a wonder relative to its origin. */
export const WONDER_SOLIDS: Readonly<Record<WonderId, readonly RealmCell[]>> = (() => {
  const set = (f: (add: (x: number, y: number, z: number) => void) => void): RealmCell[] => {
    const m = new Map<string, RealmCell>();
    f((x, y, z) => m.set(`${x},${y},${z}`, { x, y, z }));
    return [...m.values()];
  };
  return {
    keg_wyrm: set((add) => {
      for (let i = 0; i <= 400; i++) {
        const [x, y, z, r] = splineAt(WYRM_PATH, i / 400) as [number, number, number, number];
        for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++)
          for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++)
            for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) if ((cx + 0.5 - x) ** 2 + (cy + 0.5 - y) ** 2 + (cz + 0.5 - z) ** 2 <= r * r + 0.05) add(cx, cy, cz);
      }
    }),
    sky_carp: set((add) => {
      for (const [x, z] of CARP_STAKES) for (let y = LOW; y <= 1; y++) add(Math.floor(x), y, Math.floor(z));
    }),
    water_clock: set((add) => {
      const { x, z, r } = CLOCK_FOOT;
      const b = CLOCK_BASIN;
      for (let y = LOW; y <= HIGH; y++)
        for (let cz = -4; cz <= 6; cz++)
          for (let cx = -4; cx <= 5; cx++) {
            const X = cx + 0.5;
            const Z = cz + 0.5;
            if ((X - x) ** 2 + (Z - z) ** 2 <= r * r || (X > b.x0 && X < b.x1 && Z > b.z0 - 0.5 && Z < b.z1)) add(cx, y, cz);
          }
    }),
  };
})();

/** The walk's solid cells with the standing wonder's in ("x,y,z"; walk.ts setRealmTrunks). Any other land: `cells` itself. */
export function withWonder(cells: ReadonlySet<string> | null, g: RealmGrid): ReadonlySet<string> | null {
  if (g.gen !== 4) return cells;
  const w = standingWonder(g);
  if (!w) return cells;
  const out = new Set(cells ?? []);
  for (const c of WONDER_SOLIDS[w.id]) out.add(`${w.at.x + c.x},${w.at.y + c.y},${w.at.z + c.z}`);
  return out;
}
