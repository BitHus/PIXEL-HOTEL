// VOXEL PROTOTYPE glue (no save, a page-local bag): hits per block and what a break drops. The real rule is S2's shared realm
// punch.ts (hardness x BLOCK_HIT_COOLDOWN_MS, BLOCK_DROPS); this page is deleted after B3.
import { breakable, getCell, R_AIR, R_DIRT, R_GRASS, R_STONE, type RealmCell, type RealmGrid, setCell } from '@pixel-hotel/shared';

/** Hits to break a block (grass and dirt 2, stone 3; any other kind 2). */
export function hitsOf(id: number): number {
  return id === R_STONE ? 3 : 2;
}

/** What a broken block drops into the page bag (grass gives dirt). */
function dropOf(id: number): number | null {
  return id === R_GRASS || id === R_DIRT ? R_DIRT : id === R_STONE ? R_STONE : null;
}

/** One punch on block b after `done` earlier hits: the new hit count, and the drop when it broke (the block is gone then). */
export function punch(g: RealmGrid, b: RealmCell, done: number): { hits: number; broke: boolean; drop: number | null } | null {
  if (!breakable(g, b.x, b.y, b.z)) return null;
  const id = getCell(g, b.x, b.y, b.z);
  const hits = done + 1;
  if (hits < hitsOf(id)) return { hits, broke: false, drop: null };
  setCell(g, b.x, b.y, b.z, R_AIR);
  return { hits, broke: true, drop: dropOf(id) };
}
