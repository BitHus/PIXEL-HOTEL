// DOOR GLITCH fix (2 Dec): the back-wall cells an Inn door stands over. The wall piece there is drawn PLAIN (no window, no pilaster,
// no chair rail) and the farm hedge there sits back without bushes, so nothing of the wall pokes through the door's planks.
import { innDoorSpots, type DoorRoom } from '@pixel-hotel/shared';

/** Cell keys "c,r" (r = the door's spot row: the floor row whose top edge carries the wall). */
export function innDoorCells(room: DoorRoom): Set<string> {
  const out = new Set<string>();
  for (const d of innDoorSpots(room)) if (d.side !== 'west') for (let i = 0; i < d.w; i++) out.add(`${d.col + i},${d.row}`); // a west door is in the side wall (world.ts westDoorCells)
  return out;
}
