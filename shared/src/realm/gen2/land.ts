// GEN 2 LAND HOOKS (the switch, REALM_GEN2_ENABLED): what the island adds on top of the terrain, read by the rules and the 3D view.
// PIECES: world2(seed).pieces (lantern posts, the woodpile, reeds, flower patches) are DECOR the seed places, never blocks and never saved:
// a piece stands while its own cell and the block under it are as the seed made them (dig the host or build into the cell: it is gone, like a
// wild tree on a changed column). The claim and the wilds are plots.ts inWilds; the wild trees are trees.ts wildTreesOf; the lava-free zone
// round the door is REALM_GEN2_LAVA_FREE_R (owner L6).
import { REALM_GEN2_LAVA_FREE_R } from '../../config/realm.ts';
import { getCell, inside, type RealmGrid } from '../grid.ts';
import { pondBaseCell, pondOf } from '../pond.ts';
import { type Piece, world2 } from './world.ts';

export const REALM_LAVA_FREE_R = REALM_GEN2_LAVA_FREE_R;

/** The island pieces that stand now on this grid (none on a gen 1 land). "As seeded" = the codec's base with the pond laid in
 * (pond.ts pondBaseCell): the reeds stand IN the pond water, which terrain baseCell never holds (LW1 FINDING 4 DEC: no reeds stood). */
export function realmPiecesStanding(g: RealmGrid): Piece[] {
  if (g.gen !== 2) return [];
  const pond = pondOf(g);
  const base = (x: number, y: number, z: number): number => pondBaseCell(2, g.seed, g.size, x, y, z, pond);
  return world2(g.seed).pieces.filter(
    (p) => inside(g, p.x, p.y, p.z) && getCell(g, p.x, p.y, p.z) === base(p.x, p.y, p.z) && getCell(g, p.x, p.y - 1, p.z) === base(p.x, p.y - 1, p.z),
  );
}
