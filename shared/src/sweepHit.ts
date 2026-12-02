// GP3-5 TOOL SWEEPS in ROOMS: one swing = hitBlock on the hit cell (cooldown, reach, owner as always), then ONE hit on each block of the
// sweep line behind it (sweep.ts sweepLine2). Each of those is a normal hit of its own top block: its own cracks, its own drops and
// 'block_break' entry (no multiplier). The line stops at the first cell that is not a plain block in reach: an empty cell, a plant (plants
// are never swept), the door zone, a cell someone stands on, or anything hitBlock refuses. Pure.
import { getBlockType, type BlockLookup } from './blockTypes.ts';
import { blockInCell, cellOf, cellRectOf, doorZoneRect, plantInCell, rectsOverlap } from './room.ts';
import { hitBlock, roomOf, type HitBlockResult } from './blocks.ts';
import type { SweepTier } from './config/sweep.ts';
import { sweepLength, sweepLine2, type GridCell } from './sweep.ts';
import type { GameState } from './gameState.ts';
import type { Point, Rng } from './types.ts';

export interface RoomSweepOpts {
  tier: SweepTier;
  /** The Sweep setting (off = the hit cell only; the tier still sets the hits). */
  sweep: boolean;
  ground?: boolean;
  lookup?: BlockLookup;
  /** Where avatars stand now (their cells are never swept). */
  standing?: readonly Point[];
}

export type RoomSweepResult = HitBlockResult & { swept?: GridCell[] };

/** Why the sweep skips this cell (null = it takes a hit). */
function skipCell(state: GameState, roomId: number, c: number, r: number, standing: readonly Point[]): boolean {
  const room = roomOf(state, roomId);
  if (!room || !blockInCell(room, c, r) || plantInCell(room, c, r)) return true;
  if (rectsOverlap(cellRectOf(c, r), doorZoneRect(room))) return true;
  return standing.some((p) => {
    const at = cellOf(p);
    return at.c === c && at.r === r;
  });
}

/** One swing at (c, r) with the tool's sweep. `from` null = no reach check and no line. `swept` = the extra cells that took a hit. */
export function sweepHitBlock(state: GameState, roomId: number, c: number, r: number, at: number, lastHitAt: number, rng: Rng, from: Point | null, opts: RoomSweepOpts): RoomSweepResult {
  const lookup = opts.lookup ?? getBlockType;
  const first = hitBlock(state, roomId, c, r, at, lastHitAt, rng, from, lookup, opts.ground === true, opts.tier);
  if (!first.ok || !from) return first;
  const line = sweepLine2(cellOf(from), { c, r }, sweepLength(opts.tier, opts.sweep));
  if (line.length === 0) return first;
  const standing = [from, ...(opts.standing ?? [])];
  let st = first.state;
  const swept: GridCell[] = [];
  for (const cell of line) {
    if (skipCell(st, roomId, cell.c, cell.r, standing)) break;
    const res = hitBlock(st, roomId, cell.c, cell.r, at, -Infinity, rng, from, lookup, opts.ground === true, opts.tier);
    if (!res.ok) break;
    st = res.state;
    swept.push(cell);
  }
  return swept.length > 0 ? { ...first, state: st, swept } : first;
}
