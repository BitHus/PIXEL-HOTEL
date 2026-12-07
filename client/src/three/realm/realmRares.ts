// RARE BLOCKS ON THE LAND (blocks/rareBlockFx.ts): which cells of the land hold a rare, ultra rare or legendary block that can be SEEN
// (at least one side open to air). Scanned when the land changes; blocks/rareBlocks3d.ts draws them. Pure (no three.js).
import { getCell, realmBlockId, type RealmGrid } from '@pixel-hotel/shared';
import { rareFxOf } from '../blocks/rareBlockFx.ts';
import type { RareSpot } from '../blocks/rareBlocks3d.ts';

const rareOfPalette = new WeakMap<readonly string[], (string | null)[]>();

/** The block id of each palette index when it is a rare+ block, else null (cached per palette; the palette only grows). */
function rareIds(g: RealmGrid): (string | null)[] {
  let list = rareOfPalette.get(g.palette);
  if (!list || list.length !== g.palette.length) {
    list = g.palette.map((k, i) => {
      if (i === 0) return null;
      const id = realmBlockId(k);
      return id && rareFxOf(id) ? id : null;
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
  const open = (x: number, y: number, z: number): boolean => y >= g.h || getCell(g, x, y, z) === 0;
  for (let z = g.z0; z < g.z0 + g.size; z++)
    for (let x = g.x0; x < g.x0 + g.size; x++)
      for (let y = 1; y < g.h; y++) {
        const id = ids[getCell(g, x, y, z)];
        if (!id) continue;
        if (open(x + 1, y, z) || open(x - 1, y, z) || open(x, y + 1, z) || open(x, y - 1, z) || open(x, y, z + 1) || open(x, y, z - 1)) out.push({ id, x: x + 0.5, y, z: z + 0.5 });
      }
  return out;
}
