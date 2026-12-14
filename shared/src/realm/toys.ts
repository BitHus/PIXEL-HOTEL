// C3 TOY BLOCKS in the realm (shared/src/toyBlocks.ts has the rules; this file reads them off the realm grid). A placed toy is its plain
// kind ("song_block", "spring_cushion", ...): nothing new is saved. Pure.
import type { ToyUse } from '../blockTypes.ts';
import { songNote, TAP_TOYS, toyUseOf } from '../toyBlocks.ts';
import { getCell, kindOf, type RealmGrid } from './grid.ts';
import { realmBlockId } from './kinds.ts';

/** Per grid palette (it only grows): the use of each palette index, filled lazily. */
const usesOf = new WeakMap<readonly string[], (ToyUse | null)[]>();

/** The toy use of the block in a realm cell (null: air, terrain, a plain block, outside). */
export function realmToyAt(g: RealmGrid, x: number, y: number, z: number): ToyUse | null {
  const idx = getCell(g, x, y, z);
  if (idx === 0) return null;
  let list = usesOf.get(g.palette);
  if (!list) {
    list = [];
    usesOf.set(g.palette, list);
  }
  let u = list[idx];
  if (u === undefined) {
    u = toyUseOf(realmBlockId(g.palette[idx] ?? 'air'));
    // D7: the tap toys (door, ball, campfire) are plain blocks on the land for now (no per-cell realm state).
    if (u !== null && TAP_TOYS.includes(u)) u = null;
    list[idx] = u;
  }
  return u;
}

/** The note (0..7) of the song block in this cell: its height y plus the tile under it (toyBlocks.ts songNote), or null. */
export function realmSongNote(g: RealmGrid, x: number, y: number, z: number): number | null {
  if (realmToyAt(g, x, y, z) !== 'song') return null;
  return songNote(y, realmBlockId(kindOf(g, x, y - 1, z)));
}

/** The toy a body standing at level `level` with its middle in (x, z) stands ON (the cell under the middle column), or null. */
export function realmToyUnder(g: RealmGrid, x: number, level: number, z: number): ToyUse | null {
  return realmToyAt(g, Math.floor(x), Math.floor(level) - 1, Math.floor(z));
}
