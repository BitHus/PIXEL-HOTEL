// RARE BLOCKS ON THE LAND (blocks/rareBlockFx.ts): which cells of the land hold a rare, ultra rare or legendary block that can be SEEN
// (at least one side open to air). Scanned when the land changes; blocks/rareBlocks3d.ts draws them. Pure (no three.js).
import { type BlockId, getBlockType, getCell, realmBlockId, type RealmGrid, WORLD_LOCK_ID } from '@pixel-hotel/shared';
import { rareFxOf } from '../blocks/rareBlockFx.ts';
import type { RareSpot } from '../blocks/rareBlocks3d.ts';
import { type ChunkRef, type ColumnArea, chunkAreas, chunkSet, gridArea, inChunkSet } from './chunkScan.ts';
import { placedFindModel } from './wildFindsPlan.ts';

/** B7: a shape that does not fill its cube (stairs, slab, post, fence, trellis, door, the world lock) has no cube faces to carry the emblem or the aura. */
const isCubeKind = (kind: string, id: string): boolean => kind === id && id !== WORLD_LOCK_ID && !(getBlockType(id as BlockId) as { shape?: string }).shape;

const rareOfPalette = new WeakMap<readonly string[], (string | null)[]>();

/** The block id of each palette index when it is a rare+ block, else null (cached per palette; the palette only grows). */
function rareIds(g: RealmGrid): (string | null)[] {
  let list = rareOfPalette.get(g.palette);
  if (!list || list.length !== g.palette.length) {
    list = g.palette.map((k, i) => {
      if (i === 0 || placedFindModel(k)) return null; // BIG-LAND-4: a placed find wears its own model (glow + sparkle), no cube shell
      const id = realmBlockId(k);
      return id && rareFxOf(id) && isCubeKind(k, id) ? id : null;
    });
    rareOfPalette.set(g.palette, list);
  }
  return list;
}

/** Every rare+ block of the land with an open side, as the bottom middle of its cube. */
export function realmRareSpots(g: RealmGrid): RareSpot[] {
  const ids = rareIds(g);
  if (!ids.some((x) => x !== null)) return [];
  const out: RareSpot[] = [];
  scanArea(g, ids, gridArea(g), out);
  return out;
}

function scanArea(g: RealmGrid, ids: readonly (string | null)[], a: ColumnArea, out: RareSpot[]): void {
  const open = (x: number, y: number, z: number): boolean => y >= g.h || getCell(g, x, y, z) === 0;
  for (let z = a.z0; z < a.z1; z++)
    for (let x = a.x0; x < a.x1; x++)
      for (let y = 1; y < g.h; y++) {
        const id = ids[getCell(g, x, y, z)];
        if (!id) continue;
        if (open(x + 1, y, z) || open(x - 1, y, z) || open(x, y + 1, z) || open(x, y - 1, z) || open(x, y, z + 1) || open(x, y, z - 1)) out.push({ id, x: x + 0.5, y, z: z + 0.5, ...(open(x, y + 1, z) ? { open: true } : {}) });
      }
}

/**
 * LAND HOLD PERF: the spots after a change in `changed` chunks: `prev` (the last full or merged list) outside them, those chunks
 * scanned again. Same list, same order as realmRareSpots(g) (z, then x, then y), at a fraction of the cost.
 */
export function realmRareSpotsChanged(prev: readonly RareSpot[], g: RealmGrid, changed: readonly ChunkRef[]): RareSpot[] {
  const ids = rareIds(g);
  if (!ids.some((x) => x !== null)) return [];
  const set = chunkSet(changed);
  const out = prev.filter((s) => !inChunkSet(set, s.x, s.z));
  for (const a of chunkAreas(g, changed)) scanArea(g, ids, a, out);
  return out.sort((a, b) => a.z - b.z || a.x - b.x || a.y - b.y);
}
