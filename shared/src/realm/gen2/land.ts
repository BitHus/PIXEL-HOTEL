// GEN 2 LAND HOOKS (the switch, REALM_GEN2_ENABLED): what the island adds on top of the terrain, read by the rules and the 3D view.
// PIECES: world2(seed).pieces (lantern posts, the woodpile, reeds, flower patches) are DECOR the seed places, never blocks and never saved:
// a piece stands while its own cell and the block under it are as the seed made them (dig the host or build into the cell: it is gone, like a
// wild tree on a changed column). The claim and the wilds are plots.ts inWilds; the wild trees are trees.ts wildTreesOf; the lava-free zone
// round the door is REALM_GEN2_LAVA_FREE_R (owner L6).
import { REALM_GEN2_LAVA_FREE_R } from '../../config/realm.ts';
import { getCell, inside, islandGen, R_AIR, R_GRASS, type RealmGrid } from '../grid.ts';
import { worldOf } from '../gen4/world.ts';
import { pondBaseCell, pondOf } from '../pond.ts';
import type { RealmState } from '../state.ts';
import { ihash } from './imath.ts';
import { type Piece, world2 } from './world.ts';

export const REALM_LAVA_FREE_R = REALM_GEN2_LAVA_FREE_R;

/** Low, non-interactive meadow detail on exposed grass, including the former paths.
 * Kept separate from realmPiecesStanding so wildlife and piece taps keep their original homes. */
export function meadowPieces(g: RealmGrid, r: Pick<RealmState, 'plants' | 'trees'>, reserved: readonly { x: number; z: number }[]): Piece[] {
  if (g.gen !== 2) return [];
  const w = world2(g.seed);
  const taken = new Set([...w.trees, ...w.pieces, ...reserved].map(p => p.z * w.w + p.x));
  const out: Piece[] = [];
  for (let dz = -10; dz <= 10; dz++) for (let dx = -10; dx <= 10; dx++) {
    const distance = dx * dx + dz * dz;
    if (distance < 5 || distance > 100) continue;
    const x = w.door.x + dx;
    const z = w.door.z + dz;
    const i = z * w.w + x;
    const h = ihash(x, z, g.seed ^ 0x417);
    if (taken.has(i) || h % 100 >= (distance < 42 ? 22 : 13)) continue;
    const y = w.top[i]!;
    if (getCell(g, x, y, z) !== R_GRASS || getCell(g, x, y + 1, z) !== R_AIR) continue;
    const key = `${x},${y},${z}`;
    if (r.plants[key] || r.trees?.[key]) continue;
    const kind = ['tuft', 'tuft', 'pebbles', 'flowers_violet', 'tuft', 'flowers_yellow', 'pebbles', 'flowers_white'][(h >>> 16) & 7]!;
    out.push({ x, z, y: y + 1, kind });
  }
  return out;
}

/** The island pieces that stand now on this grid (gen 2 and the gen 4 worlds; none on another land). "As seeded" = the codec's base with the pond laid in
 * (pond.ts pondBaseCell): the reeds stand IN the pond water, which terrain baseCell never holds (LW1 FINDING 4 DEC: no reeds stood). */
export function realmPiecesStanding(g: RealmGrid): Piece[] {
  if (!islandGen(g.gen)) return [];
  const pond = pondOf(g);
  const base = (x: number, y: number, z: number): number => pondBaseCell(g.gen, g.seed, g.size, x, y, z, pond);
  return worldOf(g.gen, g.seed).pieces.filter(
    (p) => p.kind !== 'lantern_post' && p.kind !== 'woodpile' && inside(g, p.x, p.y, p.z) && getCell(g, p.x, p.y, p.z) === base(p.x, p.y, p.z) && getCell(g, p.x, p.y - 1, p.z) === base(p.x, p.y - 1, p.z),
  );
}
