import { kindOf, type RealmGrid } from '@pixel-hotel/shared';

const SIDES = [
  { dx: 0, dz: 1 },
  { dx: 1, dz: 0 },
  { dx: 0, dz: -1 },
  { dx: -1, dz: 0 },
] as const;

/** One beam per lantern, even in a tower with several windows. The offset points at the lens.
 * Read the placed cells only, when the land changes. Nothing to store, consume or award. */
export function coastalBeacon(g: RealmGrid, x: number, y: number, z: number) {
  if (kindOf(g, x, y, z) !== 'lantern_block') return null;
  const base = kindOf(g, x, y - 1, z);
  if (base !== 'sea_brick' && base !== 'granite' && base !== 't:granite') return null;
  const cap = kindOf(g, x, y + 1, z);
  if (cap !== 'copper_plate' && cap !== 'terracotta_edge') return null;
  for (const side of SIDES) {
    const lens = kindOf(g, x + side.dx, y, z + side.dz);
    if (lens !== 'glass' && lens !== 'leaded_window') continue;
    const tile = kindOf(g, x + side.dx, y - 1, z + side.dz);
    if (tile === 'shell_tile' || tile === 'tidestone') return side;
  }
  return null;
}
