// D7 TOY BLOCKS THAT DO SOMETHING (docs/ROADMAP.md DEPTH WAVE D7, owner 14 Dec KEUZE 8: door, ball, campfire; never by chance, never
// money). Pure rules on plain data; nothing here touches the ledger, the bag or the wallet. State lives in the optional BlockCell.open
// (no SAVE bump). The PLAYER's walk levels come from toyBlocks.ts toyWalkLevel (stairs.ts cellWalkLevel asks it); guests and the
// placement checks keep treating every block as a wall (the safe side), open doors too.
//   toy_door        a tap opens or shuts it; open = the player walks through. It is never shut on an avatar standing in it.
//   kick_ball       a tap kicks it away from the avatar (the dominant axis): it rolls up to BALL_ROLL_CELLS cells and stops before the
//                   first cell a block could not stand on (cellProblem: floor, door zone, furniture, plants, blocks, avatars, the door and
//                   the counter staying reachable, tavern seats). A ball on a stack, or with no room to roll, stays ('stuck', 0 cells).
//   campfire_block  a tap walks the avatar to a free side of the fire and sits it down facing the flames (campfireSeats picks the side).
import { BALL_ROLL_CELLS, BUILD_CELL } from './config.ts';
import { getBlockType, type BlockCell } from './blockTypes.ts';
import { cellProblem, inReach, roomOf, withRoom, type BlockProblem } from './blocks.ts';
import { getFurnitureType, type FurnitureLookup } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { isCellFree, type NavGrid } from './nav.ts';
import { blockKey, blockStack, cellOf, cellOnFloor, plantInCell, type Room } from './room.ts';
import { cellWalkLevel } from './stairs.ts';
import { roomTapToyAt } from './toyBlocks.ts';
import type { Point } from './types.ts';

/** Who stands where and who acts (as blocks.ts BlockContext, without the room-blocks switch: a toy is used, never placed). */
export interface ToyContext {
  standing: readonly Point[];
  /** The acting avatar; null = no reach limit (tests). */
  from: Point | null;
  reach?: number;
}

export type ToyActionResult<T> = ({ ok: true; state: GameState } & T) | { ok: false; problem: BlockProblem };

/** The four sides of a cell: north, east, south, west (as stairs.ts FACING_VEC). */
const SIDES: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Common checks: the player's own room, the tap toy of this kind on top, in reach. */
function toyCheck(state: GameState, roomId: number, c: number, r: number, kind: 'door' | 'ball', ctx: ToyContext): { room: Room } | { problem: BlockProblem } {
  const room = roomOf(state, roomId);
  if (!room || room.ownerId !== state.player.id) return { problem: 'not_owner' };
  if (roomTapToyAt(room, c, r) !== kind) return { problem: 'no_block' };
  if (ctx.from && !inReach(ctx.from, c, r, ctx.reach)) return { problem: 'reach' };
  return { room };
}

const standsIn = (p: Point, c: number, r: number): boolean => {
  const at = cellOf(p);
  return at.c === c && at.r === r;
};

/** THE DOOR: opens a shut door or shuts an open one. Refused: 'shut_on_you' when an avatar (or the acting one) stands in its cell. */
export function toggleDoor(state: GameState, roomId: number, c: number, r: number, ctx: ToyContext): ToyActionResult<{ open: boolean }> {
  const chk = toyCheck(state, roomId, c, r, 'door', ctx);
  if ('problem' in chk) return { ok: false, problem: chk.problem };
  const { room } = chk;
  const stack = blockStack(room, c, r);
  const top = stack[stack.length - 1]!;
  const open = top.open !== true;
  if (!open && [...ctx.standing, ...(ctx.from ? [ctx.from] : [])].some((p) => standsIn(p, c, r))) return { ok: false, problem: 'shut_on_you' };
  const { open: _was, ...rest } = top;
  const next: BlockCell = open ? { ...rest, open: true } : rest;
  return { ok: true, state: withRoom(state, { ...room, blocks: { ...room.blocks, [blockKey(c, r)]: [...stack.slice(0, -1), next] } }), open };
}

/** The kick direction: from the avatar toward the ball's cell centre, along the dominant axis (ties go north / south). */
export function kickDirection(from: Point, c: number, r: number): { dc: number; dr: number } {
  const dx = (c + 0.5) * BUILD_CELL - from.x;
  const dy = (r + 0.5) * BUILD_CELL - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return { dc: dx > 0 ? 1 : -1, dr: 0 };
  return { dc: 0, dr: dy >= 0 ? 1 : -1 };
}

/**
 * THE BALL: kicked by the avatar at `from`, it rolls along kickDirection up to BALL_ROLL_CELLS cells (BALL_ROLL_CELLS in config). `cells`
 * = how far it went (0 = stuck: on a stack, or the first cell is not free; the state is unchanged then). `to` = where it rests.
 */
export function kickBall(
  state: GameState,
  roomId: number,
  c: number,
  r: number,
  from: Point,
  ctx: Omit<ToyContext, 'from'>,
  types: FurnitureLookup = getFurnitureType,
): ToyActionResult<{ to: { c: number; r: number }; cells: number }> {
  const chk = toyCheck(state, roomId, c, r, 'ball', { ...ctx, from });
  if ('problem' in chk) return { ok: false, problem: chk.problem };
  const { room } = chk;
  const stack = blockStack(room, c, r);
  const ball = stack[stack.length - 1]!;
  if (stack.length !== 1) return { ok: true, state, to: { c, r }, cells: 0 };
  const { dc, dr } = kickDirection(from, c, r);
  const { [blockKey(c, r)]: _gone, ...rest } = room.blocks;
  const without: Room = { ...room, blocks: rest };
  const place = getBlockType(ball.id).placeIn;
  // The ball never rolls under the kicker or anyone else standing.
  const look = { standing: [...ctx.standing, from], from: null };
  let at = { c, r };
  let cells = 0;
  for (let i = 0; i < BALL_ROLL_CELLS; i++) {
    const n = { c: at.c + dc, r: at.r + dr };
    if (blockStack(without, n.c, n.r).length > 0 || cellProblem(without, state.items, place, n.c, n.r, look, types) !== null) break;
    at = n;
    cells++;
  }
  if (cells === 0) return { ok: true, state, to: { c, r }, cells: 0 };
  const moved: Room = { ...without, blocks: { ...without.blocks, [blockKey(at.c, at.r)]: [ball] } };
  return { ok: true, state: withRoom(state, moved), to: at, cells };
}

/** A place to sit by a campfire: the cell, the sitting point (world px, nudged toward the fire) and the facing toward the flames. */
export interface CampfireSeat {
  c: number;
  r: number;
  at: Point;
  /** The step from the seat toward the fire (one of the four sides). */
  face: { dc: number; dr: number };
}

/** How far (share of a cell) a campfire seat sits from its cell centre toward the fire. */
const SEAT_NUDGE = 0.2;

/**
 * THE CAMPFIRE: its free sides to sit on (a free nav cell on the floor at walk level 0, no block, no plant), nearest to `from` first.
 * The API walks to the first one it can reach. Empty when the fire is not a campfire on top of its cell, or every side is taken.
 */
export function campfireSeats(room: Room, grid: NavGrid, c: number, r: number, from: Point | null): CampfireSeat[] {
  if (roomTapToyAt(room, c, r) !== 'campfire') return [];
  const out: CampfireSeat[] = [];
  for (const [dc, dr] of SIDES) {
    const sc = c + dc;
    const sr = r + dr;
    if (!cellOnFloor(room, sc, sr) || !isCellFree(grid, sc, sr) || blockStack(room, sc, sr).length > 0 || plantInCell(room, sc, sr)) continue;
    if (cellWalkLevel(room, sc, sr) !== 0) continue;
    out.push({ c: sc, r: sr, at: { x: (sc + 0.5 - dc * SEAT_NUDGE) * BUILD_CELL, y: (sr + 0.5 - dr * SEAT_NUDGE) * BUILD_CELL }, face: { dc: -dc || 0, dr: -dr || 0 } });
  }
  if (!from) return out;
  return out.sort((a, b) => Math.hypot(a.at.x - from.x, a.at.y - from.y) - Math.hypot(b.at.x - from.x, b.at.y - from.y));
}
