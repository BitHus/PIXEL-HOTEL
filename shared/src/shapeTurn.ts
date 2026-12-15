// D16 BLOCK SHAPES: which placed shapes TURN and to what facing (pure). Stairs turn through 4 facings (stairs.ts); a fence or pane
// flips between its two axes. A new stair rises away from the avatar; a new fence or pane runs ACROSS the line from the avatar (so it
// stands in front of you like a wall you face). Slabs and full blocks carry no facing.
import type { BlockCell } from './blockTypes.ts';
import { isAxisShape, shapeAxis, shapeOf } from './blockShapes.ts';
import { blockStack, type Room } from './room.ts';
import { rotateFacing, stairFacing, stairFacingFrom } from './stairs.ts';
import type { Point } from './types.ts';

/** True for a block id whose placed block has a facing that a tap can turn (stairs, fence, pane). */
export function isTurnableId(id: string | null | undefined): boolean {
  const s = shapeOf(id);
  return s === 'stairs' || isAxisShape(s);
}

/** The facing stored for a new block of this id (undefined = none: a full block or a slab). */
export function shapeFacing(id: string, facing: unknown): number | undefined {
  const s = shapeOf(id);
  if (s === 'stairs') return stairFacing(facing);
  if (isAxisShape(s)) return shapeAxis(facing);
  return undefined;
}

/** The next facing of a turned block of this id (stairs: clockwise; fence / pane: the other axis). */
export function turnFacing(id: string, facing: unknown): number {
  return isAxisShape(shapeOf(id)) ? 1 - shapeAxis(facing) : rotateFacing(facing);
}

/** The facing a new block of this id gets when the avatar at `from` places it at (c, r) (undefined = none). */
export function placeFacingFrom(id: string, from: Point | null, c: number, r: number): number | undefined {
  return shapeFacing(id, stairFacingFrom(from, c, r));
}

/** The turnable block on top of a cell (stairs, fence, pane), or null. */
export function topTurnable(room: Room, c: number, r: number): BlockCell | null {
  const top = blockStack(room, c, r).at(-1);
  return top && isTurnableId(top.id) ? top : null;
}
