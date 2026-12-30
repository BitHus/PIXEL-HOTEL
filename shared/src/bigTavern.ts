// THE BIG TAVERN (SAVE 92, owner 30 Dec: his drawings groter-taverne-2 and groter-keuken-2): the hall grows from 18 x 10 to 25 x 14 cells and the
// kitchen from 8 x 6 to 12 x 8, still one map. Pure.
// An older tavern ('square_shop') keeps its whole layout and its level: the kitchen gets two rows between its back wall and the hall, the hall grows to
// the right and to the front. What stands on the same side of that seam keeps every distance, so nothing can end up inside something else, in a wall or
// in the bag. Taverns of the other old shapes stay as they are.
import { BUILD_CELL } from './config.ts';
import type { GameState } from './gameState.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { remapRoomContents } from './kitchenAbove.ts';
import { roomApart, roomAtLevel, type Room } from './room.ts';
import type { FurnitureItem, Point } from './types.ts';
import { backLineOf, BIG_TAVERN_ROWS, wallRuns } from './wallFaces.ts';
import { rehangWalls } from './wallMove.ts';

/** Migration 91 -> 92. A tavern whose floor the player planned himself (Room.plan.rows) is left alone. */
export function growTavern(state: GameState): GameState {
  const old = state.rooms.filter((r) => r.kind === 'shop' && r.shape === 'square_shop' && r.annexAbove === true && !r.plan?.rows);
  if (!old.length) return state;
  // A piece this build does not know waits aside: the repair after the migrations decides about it (it must never stop a save from loading).
  const known = new Set(FURNITURE_TYPES.map((t) => t.id));
  let next: GameState = { ...state, items: state.items.filter((i) => known.has(i.typeId)) };
  for (const room of old) next = growOne(next, room);
  const after = new Map(next.items.map((i) => [i.uid, i]));
  return { ...next, items: state.items.map((i) => after.get(i.uid) ?? i) };
}

function growOne(state: GameState, from: Room): GameState {
  const to = roomAtLevel({ ...from, shape: 'tavern_hall' }, from.level);
  const moved = roomApart(from) ? hallDown(state, from, to) : remapRoomContents(state, from, to, (p) => p, wallAtOf(from));
  return { ...moved, items: rehangWalls(moved.items, to) };
}

/** A piece on a back wall belongs to the floor edge under that wall, not to the height it hangs at. */
const wallAtOf = (from: Room): ((i: FurnitureItem) => Point) => {
  const runs = wallRuns(from);
  return (i) => ({ x: i.x, y: i.wallSide ? i.y : (backLineOf(runs, i) ?? i.y) });
};

/** Everything from the pass row down moves two rows: the apart kitchen of the big tavern is two rows deeper (also tavernLayout.ts: Keep mine). */
export function hallDown(state: GameState, from: Room, to: Room): GameState {
  const seam = BIG_TAVERN_ROWS.from * BUILD_CELL;
  const down = (y: number): number => (y >= seam ? y + BIG_TAVERN_ROWS.by * BUILD_CELL : y);
  return remapRoomContents(state, from, to, (p) => ({ x: p.x, y: down(p.y) }), wallAtOf(from));
}
