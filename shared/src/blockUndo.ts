// W-B7 DC16 UNDO LINE (RESEARCH-BLOCK-FEEL: "a 6 s Undo line chip after a drag-line"). The LAST line of placed blocks (one hold-line, or one
// single place) can be taken back for BLOCK_UNDO_MS after its last block: everything that line placed that is still untouched goes back to the
// bag through the ledger ('block_return'), nothing is lost, no gems, no drops. Pure: the clock is passed in. The realm twin is realm/undo.ts.
import { getBlockType } from './blockTypes.ts';
import { BLOCK_UNDO_MAX_CELLS, BLOCK_UNDO_MS } from './config/blocks.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { blockKey, blockStack, plantInCell } from './room.ts';
import { roomOf, withRoom } from './blocks.ts';

export type UndoWhere = 'room' | 'realm';

/** One placed block: a room cell (x = c, y = the stack index it went to, z = r) or a realm cell. */
export interface UndoCell {
  x: number;
  y: number;
  z: number;
  /** Realm only. Remember the displaced lava for this undo line, never in the save. */
  filledLava?: true;
}

export interface UndoLine {
  where: UndoWhere;
  /** The room (rooms only; a line never survives a room change). */
  roomId: number;
  blockId: string;
  cells: UndoCell[];
  /** When the first and the last block of the line went in (ms, the caller's clock). */
  startedAt: number;
  lastAt: number;
  /** The press ended: the next place starts a new line. */
  closed: boolean;
}

export interface UndoNote {
  where: UndoWhere;
  roomId: number;
  blockId: string;
  cell: UndoCell;
  at: number;
  /** True = a hold-line cell after the first (it joins an open line); false = a tap or the start of a line (a new line). */
  extend: boolean;
}

/** Is the line still takeable back at `now`? */
export const undoOpen = (line: UndoLine | null, now: number): line is UndoLine => line !== null && line.cells.length > 0 && now - line.lastAt < BLOCK_UNDO_MS;

/** Ms left of the window (0 = over). */
export const undoLeftMs = (line: UndoLine | null, now: number): number => (line === null ? 0 : Math.max(0, BLOCK_UNDO_MS - (now - line.lastAt)));

/** The line after one more block was placed: it joins the open line of the same kind of block, else a new line starts. */
export function undoNote(line: UndoLine | null, n: UndoNote): UndoLine {
  const joins =
    n.extend && line !== null && !line.closed && line.where === n.where && line.roomId === n.roomId && line.blockId === n.blockId && undoOpen(line, n.at) && line.cells.length < BLOCK_UNDO_MAX_CELLS;
  if (!joins || line === null) return { where: n.where, roomId: n.roomId, blockId: n.blockId, cells: [n.cell], startedAt: n.at, lastAt: n.at, closed: false };
  return { ...line, cells: [...line.cells, n.cell], lastAt: n.at };
}

/** The press ended: the line stays takeable but the next block starts a new one. */
export const undoClose = (line: UndoLine | null): UndoLine | null => (line === null ? null : { ...line, closed: true });

export interface UndoRoomResult {
  state: GameState;
  /** Blocks back in the bag. */
  returned: number;
  /** Cells left alone (broken since, built over, a plant on top). */
  skipped: number;
}

/**
 * Takes the cells of a room line back (newest first). A cell is only undone while its TOP block is still the placed one at the height it
 * went in and no plant stands on it; anything else is skipped and keeps its block. The blocks return in ONE ledger entry (block_return).
 * The room must be the player's own. Time is NOT checked here (the client holds the window; the server later checks it with `lastAt`).
 */
export function undoRoomLine(state: GameState, roomId: number, cells: readonly UndoCell[], blockId: string, at: number): UndoRoomResult {
  const room = roomOf(state, roomId);
  if (!room || room.ownerId !== state.player.id) return { state, returned: 0, skipped: cells.length };
  getBlockType(blockId); // throws on an unknown id (a bug in the caller), before anything changes
  const blocks = { ...room.blocks };
  let returned = 0;
  let skipped = 0;
  for (const cell of [...cells].reverse()) {
    const key = blockKey(cell.x, cell.z);
    const stack = blockStack({ ...room, blocks }, cell.x, cell.z);
    const top = stack[stack.length - 1];
    if (!top || top.id !== blockId || stack.length !== cell.y + 1 || plantInCell(room, cell.x, cell.z)) {
      skipped++;
      continue;
    }
    if (stack.length === 1) delete blocks[key];
    else blocks[key] = stack.slice(0, -1);
    returned++;
  }
  if (returned === 0) return { state, returned, skipped };
  const paid = applyChange(withRoom(state, { ...room, blocks }), { reason: 'block_return', materials: { [blockId]: returned }, notFound: { [blockId]: returned }, note: `undo line @room ${roomId}` }, at);
  return paid ? { state: paid, returned, skipped } : { state, returned: 0, skipped: cells.length };
}
