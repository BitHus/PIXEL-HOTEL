// SAVE 92 (owner 30 Dec): 16 x 12, see growCellar92 at the end; an older save gets there in one step.
// THE BIG CELLAR (SAVE 77, owner 24 Dec; vault 'Tavern en kelder per vakje' step 1): every cellar is 12 x 8 cells, free. It holds every older
// cellar (8 x 5, 10 x 5, 10 x 7), so furniture, back and left wall pieces, drops and casks (keyed by uid) keep their place. Pure.
import { CELLAR_LOAM_CELLS } from './config.ts';
import { settleOrphans } from './cellarRooms.ts';
import { footprintRect, FURNITURE_TYPES, getFurnitureType, nearestValidPlacement, pickUpItem, ridersOf } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { doorZoneRect, rectsOverlap, roomAtLevel, type Room } from './room.ts';
import { addTileCredit } from './roomPlan.ts';
import { rehangWalls } from './wallMove.ts';

/** The loam beds before SAVE 77 per level; a plant moves from cell i to cell i of CELLAR_LOAM_CELLS. */
const OLD_LOAM: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 2], [0, 3], [0, 4], [1, 4]],
  [[0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4]],
  [[0, 2], [0, 3], [0, 4], [1, 4], [2, 4], [3, 4], [0, 5], [0, 6]],
];
/** Floor cells bought with cellar level 2 and 3 (over level 1): tile credit now. */
export const CELLAR_LEVEL_TILES: readonly [number, number, number] = [0, 10, 30];

/** Migration 76 -> 77: the player's cellars grow to 12 x 8. */
export function growCellar(state: GameState): GameState {
  return growAll(state, state.rooms.filter((r) => r.kind === 'cellar'), bedOf77);
}

/**
 * Migration 91 -> 92 (THE BIG TAVERN, 30 Dec): every cellar grows from 12 x 8 to 16 x 12, free. The new cells come right of and in front of the old ones, so
 * all that stands keeps its place (the loam bed too); what hung on the right or front wall hangs on the new one. A cellar with its own drawn plan stays.
 */
export function growCellar92(state: GameState): GameState {
  return growAll(state, state.rooms.filter((r) => r.kind === 'cellar' && !r.plan?.rows && (roomAtLevel(r, r.level).w > r.w || roomAtLevel(r, r.level).h > r.h)), (r) => roomAtLevel(r, r.level));
}

function growAll(state: GameState, cellars: readonly Room[], grown: (old: Room) => Room): GameState {
  if (!cellars.length) return state;
  // A piece this build does not know waits aside: the repair after the migrations decides about it (it must never stop a save from loading).
  const known = new Set(FURNITURE_TYPES.map((t) => t.id));
  let next: GameState = { ...state, items: state.items.filter((i) => known.has(i.typeId)) };
  for (const old of cellars) next = growOne(next, grown(old));
  const after = new Map(next.items.map((i) => [i.uid, i]));
  return { ...next, items: state.items.map((i) => after.get(i.uid) ?? i) };
}

/** SAVE 77: the bigger room, its mushrooms on the new bed, the floor bought with levels as credit. */
function bedOf77(old: Room): Room {
  const credit = CELLAR_LEVEL_TILES[old.level - 1] ?? 0;
  const from = OLD_LOAM[old.level - 1] ?? [];
  const to = CELLAR_LOAM_CELLS[old.level - 1] ?? [];
  const bed = new Map(from.map(([c, r], i) => [`${c},${r}`, `${to[i]![0]},${to[i]![1]}`]));
  const plants: Room['plants'] = {};
  for (const [k, p] of Object.entries(old.plants ?? {})) plants[bed.get(k) ?? k] = p;
  return { ...roomAtLevel(old, old.level), plants, ...(credit ? { plan: addTileCredit(old.plan, credit) } : {}) };
}

function growOne(state: GameState, room: Room): GameState {
  let items = rehangWalls(state.items, room);
  // The door zone lies elsewhere now: a piece in it goes to the nearest free spot (its riders come along), else the bag.
  const zone = doorZoneRect(room);
  for (const it of items.filter((i) => i.roomId === room.id && i.onItemUid === null).sort((a, b) => a.uid - b.uid)) {
    const t = getFurnitureType(it.typeId);
    if (t.wall || !rectsOverlap(footprintRect(it, t), zone)) continue;
    const riders = new Set(ridersOf(items, it.uid).map((r) => r.uid));
    const pose = nearestValidPlacement(room, items.filter((i) => i.uid !== it.uid && !riders.has(i.uid)), t, it.facing, { x: it.x, y: it.y });
    if (!pose) {
      items = pickUpItem(items, it.uid);
      continue;
    }
    items = items.map((i) => (i.uid === it.uid ? { ...i, x: pose.x, y: pose.y, facing: pose.facing } : riders.has(i.uid) ? { ...i, x: i.x + pose.x - it.x, y: i.y + pose.y - it.y } : i));
  }
  return settleOrphans({ ...state, items, rooms: state.rooms.map((r) => (r.id === room.id ? room : r)) });
}
