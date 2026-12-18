// D16 BLOCK SHAPES (W-B6, IT1, IT3; pure): the shapes after the stairs (stairs.ts). blocks.json `shape`:
//   'fence' = posts and two rails across the cell. A WALL for the player (TOY_WALL_LEVEL: never stepped onto or over). It runs along an
//             AXIS: BlockCell.facing 0 = east-west, 1 = north-south (odd facings = north-south). Nothing goes on top.
//   'slab'  = a half-height block. Walked at n - 0.5 on every edge (a half step up from the floor, a half step on to a full block).
//             Nothing goes on top (the stack model has whole levels only).
//   'pane'  = a thin window pane standing in the middle of the cell, along an axis like the fence. A wall for the player; nothing on top.
//   'post'  = SPLICE TREE S4: a square pillar in the middle of the cell (no axis, no facing). A wall for the player; nothing on top.
// Guests, the cat and the door / counter / seat refusals treat every block as a wall (unchanged), so a shape never cuts the door route.
// No facing on a slab; old saves have no shaped blocks: no SAVE bump.
import { TOY_WALL_LEVEL } from './config.ts';
import { getBlockType, isBlockId, type BlockShape } from './blockTypes.ts';
import { blockStack, type Room } from './room.ts';

/** The shape of a block id ('full' for a plain block or anything that is not a block). */
export function shapeOf(id: string | null | undefined): BlockShape {
  return id && isBlockId(id) ? (getBlockType(id).shape ?? 'full') : 'full';
}

/** True for the shapes that run along an axis (fence, pane): facing 0 / 2 = east-west, 1 / 3 = north-south. */
export function isAxisShape(shape: BlockShape): boolean {
  return shape === 'fence' || shape === 'pane';
}

/** True for the shapes that are a wall for the player (never stood on). */
export function isWallShape(shape: BlockShape): boolean {
  return shape === 'fence' || shape === 'pane' || shape === 'post';
}

/** The shape of the block on top of a cell's stack, or null for an empty cell. */
export function topShape(room: Room, c: number, r: number): BlockShape | null {
  const top = blockStack(room, c, r).at(-1);
  return top ? shapeOf(top.id) : null;
}

/** D16: true when the top of the cell is a fence, slab, pane or (S4) post (nothing is stacked or planted on it: problem 'no_top'). Stairs keep
 *  their own problem ('stairs'). */
export function topHasNoFlatTop(room: Room, c: number, r: number): boolean {
  const s = topShape(room, c, r);
  return s === 'fence' || s === 'slab' || s === 'pane' || s === 'post';
}

/** D16: the PLAYER's walk level of a cell whose top is a fence, slab or pane (n = stack size, the shape included), else null (the normal
 *  rule: stairs.ts cellWalkLevel). A slab = n - 0.5 on every edge; a fence or a pane = TOY_WALL_LEVEL (a wall). */
export function shapeWalkLevel(room: Room, c: number, r: number): number | null {
  const s = topShape(room, c, r);
  if (s === 'slab') return blockStack(room, c, r).length - 0.5;
  if (s !== null && isWallShape(s)) return TOY_WALL_LEVEL;
  return null;
}

/** D16: the axis of a fence or pane facing: 0 = runs east-west, 1 = runs north-south. */
export function shapeAxis(facing: unknown): 0 | 1 {
  return facing === 1 || facing === 3 ? 1 : 0;
}
