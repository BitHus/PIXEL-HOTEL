// GP3-5 WIDE HOE in ROOMS (the farm, also hotel and tavern): one tap plants the target cell (normal plantSeed: reach, cap, owner) and then the
// cells BESIDE it across the swing (sweep.ts rowLine2), each with its OWN seed from the bag (ledger 'plant', one entry per cell, the grow time
// per plant as always). On a farm the hoe also TILLS a bare floor cell of the row into soil first (the free 'Paint soil' of the farm, nothing
// is paid for it). A cell that cannot take the plant is skipped (the row goes on); the bag running out ends it. Never a faucet: seeds per plant
// stay one. Pure.
import { roomOf, withRoom, type BlockContext, type BlockProblem } from './blocks.ts';
import { SOIL_STYLE } from './config.ts';
import { isSoil, plantSeed } from './farm.ts';
import { getFurnitureType, type FurnitureLookup } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { blockInCell, cellOf, cellOnFloor, paintFloorCells, plantInCell } from './room.ts';
import { rowLine2, type GridCell } from './sweep.ts';

export type PlantRowResult = { ok: true; state: GameState; planted: GridCell[] } | { ok: false; problem: BlockProblem };

/** Tills a bare farm floor cell into soil (free). Anything else is returned as it was. */
function till(state: GameState, roomId: number, c: number, r: number): GameState {
  const room = roomOf(state, roomId);
  if (!room || room.kind !== 'farm' || !cellOnFloor(room, c, r) || blockInCell(room, c, r) || plantInCell(room, c, r) || isSoil(room, c, r)) return state;
  return withRoom(state, paintFloorCells(room, { c, r }, { c, r }, SOIL_STYLE));
}

/** Plants `seed` on (c, r) and, with a row length above 1 and an avatar position (ctx.from), on the cells beside it. */
export function plantSeedRow(state: GameState, roomId: number, c: number, r: number, seed: string, at: number, ctx: BlockContext, length: number, types: FurnitureLookup = getFurnitureType): PlantRowResult {
  const from = ctx.from;
  const wide = length > 1 && from !== null;
  const first = plantSeed(wide ? till(state, roomId, c, r) : state, roomId, c, r, seed, at, ctx, types);
  if (!first.ok) return { ok: false, problem: first.problem };
  if (!wide || !from) return { ok: true, state: first.state, planted: [{ c, r }] };
  let st = first.state;
  const planted: GridCell[] = [{ c, r }];
  for (const cell of rowLine2(cellOf(from), { c, r }, length)) {
    const res = plantSeed(till(st, roomId, cell.c, cell.r), roomId, cell.c, cell.r, seed, at, ctx, types);
    if (!res.ok) {
      if (res.problem === 'empty') break; // out of seeds
      continue; // this cell cannot take it (the tilling is dropped with it)
    }
    st = res.state;
    planted.push(cell);
  }
  return { ok: true, state: st, planted };
}

/** The extra cells a hoe tap would plant now (the ghost; no state change, the seeds in the bag are counted). */
export function roomRowPreview(state: GameState, roomId: number, c: number, r: number, seed: string, ctx: BlockContext, length: number): GridCell[] {
  if (length < 2 || !ctx.from) return [];
  const res = plantSeedRow(state, roomId, c, r, seed, 0, ctx, length);
  return res.ok ? res.planted.slice(1) : [];
}
