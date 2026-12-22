import { BUILD_CELL, TAVERN_FULL_ITEMS } from './config.ts';
import type { GameState } from './gameState.ts';
import { aisleCheck } from './aisleCheck.ts';
import { canPlace, getFurnitureType, poseAtCell, roomBlockers, standPointFor } from './furniture.ts';
import { applyChange } from './ledger.ts';
import { standReachable } from './stashStart.ts';
import { startSpotsOf } from './room.ts';
import type { Facing } from './types.ts';

const MARK = 'inn:opening-furniture';
type Piece = readonly [string, number, number, Facing?];

// Keep a clear run from the front mat to the taps and around the end of the bar.
// Floor anchors are the top left of each footprint. A chair is never a rider.
// OP-1 (owner 17 Dec): the round table's chairs sit in two square pairs (two behind, two in front, one per table cell), no pinwheel; the
// 3 x 2 rug can never be centred under a 2 x 2 table, so it lies flush in front of the bench and the plant (a sitting nook, same width).
const plan: Piece[] = [
  ['round_table', 13, 11],
  ['chair', 13, 10, 'down'], ['chair', 14, 10, 'down'],
  ['chair', 13, 13, 'up'], ['chair', 14, 13, 'up'],
  ['plant', 17, 9],
  ['bench', 1, 14, 'up'], ['plant', 3, 14], ['rug', 1, 12],
  ['barrel', 4, 0], ['crate', 4, 1], ['barrel', 0, 0],
  // TAVERN CLUTTER 18 DEC (owner: the kitchen corner was full, things stood inside each other): the prep table stands beside the stove,
  // not in front of the bread oven (kitchenFixtures.ts ovenCells).
  ['sink', 17, 0], ['prep_table', 13, 0],
  // TAVERN CLUTTER 19 DEC (owner: a piece that reads as a strange block is a bug): the pantry on the east wall turned its plain back to the
  // first view (the east wall is cut away), and the shelf stood free in the hall with its back to the serving hatch. Both now stand with their
  // back on a SEEN wall and their front to the first view: the pantry on the kitchen's west wall under the bread oven (the wall's shelves fold
  // away behind a floor piece, roomView shellYield), the shelf on the brewhouse's west wall below the cellar door. FRONT_TO_VIEW test.
  ['pantry', 10, 3, 'right'], ['shelf', 0, 4, 'right'],
];

/** Dress only an original, untouched starter room from before 22 Dec 2026 (OWNER 22 DEC: a new tavern, planV 3, starts almost empty; the player
 * fills it). All pieces are movable and granted once. */
export function furnishInn(s: GameState, at: number): GameState {
  if (s.player.seen[MARK] || s.run) return s;
  const room = s.rooms.find(r => r.id === s.tavern.roomId);
  if (!room || room.shape !== 'square_shop' || room.backRooms !== 'apart' || room.planV === 3 || room.level !== 1) return s;
  const present = s.items.filter(i => i.roomId === room.id);
  const original = startSpotsOf(room);
  if (!original || room.wallStyle !== 'bare' || room.drops?.length || present.length !== 18 || Object.keys(room.blocks).length || Object.keys(room.plants).length ||
      Object.keys(room.floorCells ?? {}).length || room.floorStyle !== 'bare') return s;
  for (const { key, typeId, facing } of [...TAVERN_FULL_ITEMS, { key: 'serving_hatch', typeId: 'serving_hatch', facing: 'down' }]) {
    const pos = original[key];
    if (!pos || !present.some(i => i.typeId === typeId && i.facing === facing && i.x === pos.x && i.y === pos.y && i.onItemUid === null)) return s;
  }
  if (!original.bar || !original.bar_end) return s;
  for (let x = original.bar.x; x <= original.bar_end.x; x += BUILD_CELL) {
    const bar = present.find(i => i.typeId === 'bar' && i.facing === 'down' && i.x === x && i.y === original.bar!.y);
    if (!bar) return s;
    const rider = x === original.bar.x ? 'register' : x === original.tap_stand?.x ? 'tap_stand' : null;
    if (rider && !present.some(i => i.typeId === rider && i.onItemUid === bar.uid && i.facing === 'down' && i.x === x && i.y === bar.y)) return s;
  }
  const gift = applyChange(s, { reason: 'start', addFurniture: plan.map(([id]) => id), note: 'opening furniture' }, at);
  if (!gift) return s;
  const items = [...s.items];
  // Leave the centre aisle open to the right of the bar (the hatch moves); the stove keeps its start cells (11-12) by the oven corner.
  // Keep the original UIDs so cooks and loaded plates follow their stations.
  for (const [id, c, r] of [['serving_hatch', 13, 5]] as const) {
    const index = items.findIndex(i => i.roomId === room.id && i.typeId === id);
    const piece = items[index]!;
    const t = getFurnitureType(id);
    const pose = poseAtCell(t, piece.facing, c, r);
    if (!canPlace(room, items.filter(i => i !== piece), t, pose.x, pose.y, piece.facing)) return s;
    items[index] = { ...piece, ...pose };
  }
  for (const [k, [id, c, r, facing = 'down']] of plan.entries()) {
    const t = getFurnitureType(id);
    const p = poseAtCell(t, facing, c, r);
    if (!canPlace(room, items, t, p.x, p.y, facing)) return s;
    items.push({ ...gift.items[s.items.length + k]!, ...p, roomId: room.id });
  }
  const blockers = roomBlockers(room, items);
  if (aisleCheck(room, items).line) return s;
  for (const i of items.filter(i => i.roomId === room.id)) {
    if (['stove', 'brewing_barrel', 'serving_hatch'].includes(i.typeId) &&
        !standReachable(room, blockers, standPointFor(i, getFurnitureType(i.typeId)))) return s;
  }
  const seen = { ...gift.player.seen, [MARK]: { count: 1, firstSeenAt: at } };
  return { ...gift, items, player: { ...gift.player, seen } };
}
