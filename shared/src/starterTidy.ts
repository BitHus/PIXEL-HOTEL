// OP-1 TIDY STARTER (owner 17 Dec: "everything must be perfect in a starter tavern"). Pure.
// The starter layouts changed (config TAVERN_START_ITEMS + roomShapes.json chair_front; innFurnishing.ts plan): no pinwheel chairs, no rug
// half under a table. A tavern made before that still has the old untouched pieces: this moves ONLY a piece that still stands exactly on its
// old start pose (place and facing), and only as a whole group (the table and every chair of it untouched), to the new pose when that pose
// is free. Anything the player moved, added around or built over stays where it is. Runs once per save (seen mark), no SAVE bump.
import { aisleCheck } from './aisleCheck.ts';
import { BUILD_CELL } from './config.ts';
import { canPlace, getFurnitureType, poseAtCell } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { startSpotsOf } from './room.ts';
import type { Facing, FurnitureItem } from './types.ts';

export const TIDY_MARK = 'inn:tidy-17dec';

type Pose = { x: number; y: number; facing: Facing };
/** One group: pieces that must all stand on their old poses, and the moves (old pose -> new pose) of the group. */
interface Group {
  stay: readonly (Pose & { typeId: string })[];
  moves: readonly { typeId: string; from: Pose; to: Pose }[];
}

const cellPose = (typeId: string, c: number, r: number, facing: Facing = 'down'): Pose => ({ ...poseAtCell(getFurnitureType(typeId), facing, c, r), facing });

/** The old start groups of this tavern room and where their pieces go now. */
function groupsOf(room: GameState['rooms'][number]): Group[] {
  const out: Group[] = [];
  const spots = startSpotsOf(room);
  const back = spots?.chair_back;
  if (spots?.table && spots.chair_left && spots.chair_right && back) {
    // The start table: the old front chair (below the table's right cell, facing up) goes beside the back chair (facing down).
    out.push({
      stay: [
        { typeId: 'table', ...spots.table, facing: 'down' },
        { typeId: 'chair', ...spots.chair_left, facing: 'right' },
        { typeId: 'chair', ...spots.chair_right, facing: 'left' },
        { typeId: 'chair', ...back, facing: 'down' },
      ],
      moves: [{ typeId: 'chair', from: { x: back.x + BUILD_CELL, y: back.y + 2 * BUILD_CELL, facing: 'up' }, to: { x: back.x + BUILD_CELL, y: back.y, facing: 'down' } }],
    });
  }
  if (room.shape === 'square_shop' && room.backRooms === 'apart') {
    // The opening furniture's round table (innFurnishing.ts before 17 Dec): two pinwheel chairs into square pairs, the rug to the bench nook.
    out.push({
      stay: [{ typeId: 'round_table', ...cellPose('round_table', 13, 11) }, { typeId: 'chair', ...cellPose('chair', 13, 10, 'down') }, { typeId: 'chair', ...cellPose('chair', 14, 13, 'up') }],
      moves: [
        { typeId: 'chair', from: cellPose('chair', 12, 11, 'right'), to: cellPose('chair', 14, 10, 'down') },
        { typeId: 'chair', from: cellPose('chair', 15, 12, 'left'), to: cellPose('chair', 13, 13, 'up') },
      ],
    });
    out.push({ stay: [{ typeId: 'round_table', ...cellPose('round_table', 13, 11) }], moves: [{ typeId: 'rug', from: cellPose('rug', 13, 11), to: cellPose('rug', 1, 12) }] });
  }
  return out;
}

const at = (i: FurnitureItem, typeId: string, p: Pose): boolean => i.typeId === typeId && i.x === p.x && i.y === p.y && i.facing === p.facing && i.onItemUid === null;

/** Tidies the untouched old starter groups of the tavern once (see the file head). Returns `s` itself when nothing changes. */
export function tidyStarterInn(s: GameState, now: number): GameState {
  return applyGroups(s, TIDY_MARK, groupsOf, now);
}

/** TAVERN CLUTTER 18 DEC: the second tidy pass (its own mark, so saves tidied on 17 Dec get it too). */
export const KITCHEN_TIDY_MARK = 'inn:tidy-18dec';

/**
 * TAVERN CLUTTER 18 DEC (owner: "the kitchen corner is full, things stand inside each other"): the opening furniture's kitchen before
 * 18 Dec put the prep table in front of the bread oven (kitchenFixtures.ts ovenCells) and the pantry over the west wall's shelves, the stove
 * moved off its start cells to make room. An untouched kitchen like that moves as one group: the stove back to its start cells, the prep
 * table beside it, the pantry to the free east wall (innFurnishing.ts plan). A kitchen the player changed stays as it is.
 */
function kitchenGroups(room: GameState['rooms'][number]): Group[] {
  if (room.shape !== 'square_shop' || room.backRooms !== 'apart') return [];
  return [{
    stay: [{ typeId: 'sink', ...cellPose('sink', 17, 0) }],
    moves: [
      { typeId: 'pantry', from: cellPose('pantry', 10, 2, 'right'), to: cellPose('pantry', 17, 2, 'left') },
      { typeId: 'stove', from: cellPose('stove', 12, 0), to: cellPose('stove', 11, 0) },
      { typeId: 'prep_table', from: cellPose('prep_table', 10, 0), to: cellPose('prep_table', 13, 0) },
    ],
  }];
}

/** Tidies an untouched old opening kitchen once (kitchenGroups). Returns `s` itself when it already ran. */
export function tidyKitchen18(s: GameState, now: number): GameState {
  return applyGroups(s, KITCHEN_TIDY_MARK, kitchenGroups, now);
}

/** TAVERN CLUTTER 19 DEC: the third tidy pass (its own mark, so saves tidied on 17 and 18 Dec get it too). */
export const FRONT_TIDY_MARK = 'inn:tidy-19dec';

/**
 * TAVERN CLUTTER 19 DEC (owner: a piece that reads as a strange block is a bug): the opening pantry on the east wall showed its plain back
 * to the first view and the opening shelf stood free in the hall behind the serving hatch. Each untouched piece moves on its own to its new
 * pose (innFurnishing.ts plan): the pantry to the kitchen's west wall, the shelf to the brewhouse's west wall. A moved piece stays.
 */
function frontGroups(room: GameState['rooms'][number]): Group[] {
  if (room.shape !== 'square_shop' || room.backRooms !== 'apart') return [];
  return [
    { stay: [], moves: [{ typeId: 'pantry', from: cellPose('pantry', 17, 2, 'left'), to: cellPose('pantry', 10, 3, 'right') }] },
    { stay: [], moves: [{ typeId: 'shelf', from: cellPose('shelf', 16, 7), to: cellPose('shelf', 0, 4, 'right') }] },
  ];
}

/** Turns an untouched opening pantry and shelf to face the first view once (frontGroups). Returns `s` itself when it already ran. */
export function tidyFront19(s: GameState, now: number): GameState {
  return applyGroups(s, FRONT_TIDY_MARK, frontGroups, now);
}

/** Moves every group whose pieces all still stand on their old poses (the moving pieces of a group make room for each other), once per mark. */
function applyGroups(s: GameState, mark: string, groups: (room: GameState['rooms'][number]) => Group[], now: number): GameState {
  if (s.player.seen[mark] || s.run) return s;
  const room = s.rooms.find((r) => r.id === s.tavern.roomId);
  if (!room) return s;
  let items = s.items;
  let moved = 0;
  for (const g of groups(room)) {
    const here = items.filter((i) => i.roomId === room.id);
    if (!g.stay.every((p) => here.some((i) => at(i, p.typeId, p)))) continue;
    const pieces = g.moves.map((m) => here.find((i) => at(i, m.typeId, m.from)));
    if (pieces.some((p) => !p)) continue;
    const pending = new Set(pieces.map((p) => p!.uid));
    let next = items;
    let ok = true;
    for (const [k, m] of g.moves.entries()) {
      const piece = pieces[k]!;
      pending.delete(piece.uid);
      // the group's pieces still waiting to move are leaving their spots: they never block a move of the same group
      const rest = next.filter((i) => i.uid !== piece.uid && !pending.has(i.uid) && i.onItemUid !== piece.uid);
      if (!canPlace(room, rest, getFurnitureType(m.typeId), m.to.x, m.to.y, m.to.facing)) {
        ok = false;
        break;
      }
      next = next.map((i) => (i.uid === piece.uid ? { ...i, x: m.to.x, y: m.to.y, facing: m.to.facing } : i));
    }
    if (!ok || aisleCheck(room, next).line) continue;
    items = next;
    moved += g.moves.length;
  }
  const seen = { ...s.player.seen, [mark]: { count: 1, firstSeenAt: now } };
  return { ...s, ...(moved ? { items } : {}), player: { ...s.player, seen } };
}
