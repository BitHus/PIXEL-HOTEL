// LAND HOLD PERF (17 Dec): a hit, place or plant changes one cell; the layers that scan the land for what it shows (toys, rare blocks)
// rescan only the chunks the change touched (shared changedChunks: the cell's chunk plus a neighbour on an edge, so a look that reads
// the cells next to it, like a rare block's open side or a coastal beacon's lens, is still inside the scanned area). Pure, no three.js.
import { chunkOf, REALM_CHUNK, type RealmGrid } from '@pixel-hotel/shared';

export interface ChunkRef {
  cx: number;
  cz: number;
}

/** A block of columns: x0..x1 and z0..z1, the ends excluded. */
export interface ColumnArea {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** The set key of a chunk. */
export const chunkKey = (cx: number, cz: number): string => `${cx},${cz}`;

/** The chunk keys of a list (duplicates once). */
export function chunkSet(chunks: readonly ChunkRef[]): Set<string> {
  return new Set(chunks.map((c) => chunkKey(c.cx, c.cz)));
}

/** True when column (x, z) lies in one of the chunks of `set`. */
export function inChunkSet(set: ReadonlySet<string>, x: number, z: number): boolean {
  const { cx, cz } = chunkOf(Math.floor(x), Math.floor(z));
  return set.has(chunkKey(cx, cz));
}

/** The grid columns of these chunks, clipped to the grid (a chunk off the grid gives nothing; duplicates once). */
export function chunkAreas(g: Pick<RealmGrid, 'x0' | 'z0' | 'size'>, chunks: readonly ChunkRef[]): ColumnArea[] {
  const out: ColumnArea[] = [];
  for (const key of chunkSet(chunks)) {
    const [cx, cz] = key.split(',').map(Number) as [number, number];
    const x0 = Math.max(g.x0, cx * REALM_CHUNK);
    const z0 = Math.max(g.z0, cz * REALM_CHUNK);
    const x1 = Math.min(g.x0 + g.size, (cx + 1) * REALM_CHUNK);
    const z1 = Math.min(g.z0 + g.size, (cz + 1) * REALM_CHUNK);
    if (x0 < x1 && z0 < z1) out.push({ x0, z0, x1, z1 });
  }
  return out;
}

/** The whole grid as one area. */
export function gridArea(g: Pick<RealmGrid, 'x0' | 'z0' | 'size'>): ColumnArea {
  return { x0: g.x0, z0: g.z0, x1: g.x0 + g.size, z1: g.z0 + g.size };
}
