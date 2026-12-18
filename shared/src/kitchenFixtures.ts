// TAVERN CLUTTER 18 DEC (owner: "the kitchen corner is full, things stand inside each other"). Pure.
// The tavern's built-in kitchen architecture that stands IN a floor cell's edge: the BREAD OVEN on the kitchen's west wall, north end
// (client room/shell/kitchenShell.ts draws it from OVEN_Z0..OVEN_Z1, SHELL_DEPTH into the room). A floor piece in one of these cells would
// stand inside the oven: the start layouts keep them free (kitchenFixtures.test.ts, starterClutter.test.ts) and the 3D oven gives way to
// any piece a player puts there (it is not drawn while a piece stands in its cells). No save field, no rule on placing.
import { BUILD_CELL } from './config.ts';
import { kitchenRoomRect, type Room } from './room.ts';
import type { FurnitureItem, Rect } from './types.ts';
import { footprintRect, getFurnitureType } from './furniture.ts';

/** The oven's span along the kitchen's west wall, in cells from the kitchen's north edge (z0 + 0.35 .. z0 + 1.55, centre z0 + 0.95). */
export const OVEN_Z0 = 0.35;
export const OVEN_Z1 = 1.55;

/** The floor cells (col, row) the kitchen's bread oven stands in, or [] (no tavern kitchen). */
export function ovenCells(room: Room): [number, number][] {
  const k = kitchenRoomRect(room);
  if (!k || room.kind !== 'shop') return [];
  const c = k.x / BUILD_CELL;
  const r0 = k.y / BUILD_CELL;
  const out: [number, number][] = [];
  for (let r = Math.floor(r0 + OVEN_Z0); r < Math.ceil(r0 + OVEN_Z1); r++) out.push([c, r]);
  return out;
}

const touches = (fp: Rect, c: number, r: number): boolean =>
  fp.x < (c + 1) * BUILD_CELL && fp.x + fp.w > c * BUILD_CELL && fp.y < (r + 1) * BUILD_CELL && fp.y + fp.h > r * BUILD_CELL;

/** The floor pieces of the room that stand in an oven cell (wall items and riders never do). */
export function piecesInOven(room: Room, items: readonly FurnitureItem[]): FurnitureItem[] {
  const cells = ovenCells(room);
  if (!cells.length) return [];
  return items.filter((i) => {
    if (i.roomId !== room.id || i.onItemUid !== null) return false;
    const t = getFurnitureType(i.typeId);
    if (t.wall || !t.blocks) return false;
    const fp = footprintRect(i, t);
    return cells.some(([c, r]) => touches(fp, c, r));
  });
}

/** True while the oven may be drawn: no floor piece stands in its cells. */
export function ovenClear(room: Room, items: readonly FurnitureItem[]): boolean {
  return piecesInOven(room, items).length === 0;
}
