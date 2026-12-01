// REALM REACH (B1 S1): how far the avatar punches, places and plants, counted in blocks from its feet cell (REALM_REACH; a skill
// bonus such as Long arms widens the side reach).
import { REALM_REACH } from '../config/realm.ts';
import type { RealmCell } from './grid.ts';

/** Is block `cell` within reach of the feet cell? `bonus` adds to the side reach. */
export function inRealmReach(feet: RealmCell, cell: RealmCell, bonus = 0): boolean {
  const side = REALM_REACH.side + bonus;
  const dy = cell.y - feet.y;
  return Math.abs(cell.x - feet.x) <= side && Math.abs(cell.z - feet.z) <= side && dy >= -REALM_REACH.down && dy <= REALM_REACH.up;
}
