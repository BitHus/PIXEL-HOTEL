// ST2: what a TAP on a cell that holds a block does. With a block (not a seed) selected and the block fits on top, the tap STACKS it;
// otherwise it punches the top block. A plant is always punched (harvest). Holding still 300 ms on a stackable block punches it instead
// (the client starts a hold hit), and with no block selected a tap punches as before. Pure; the client feeds what it knows.

import type { BlockProblem } from './blocks.ts';
import { isStairsId } from './stairs.ts';
import { isTurnableId } from './shapeTurn.ts';

/** STYLE 7: 'turn' = a stairs block is selected and the cell's top is a stair: the tap turns that stair (GameAPI.placeBlock does it). */
export type BlockTapAction = 'stack' | 'punch' | 'turn';

export interface BlockTapInput {
  /** The hotbar block (or seed) id, or null. */
  selectedId: string | null;
  selectedIsSeed: boolean;
  hasPlant: boolean;
  /** blockProblem for placing the selected block in this cell now (null = it fits on top of the stack). */
  placeProblem: BlockProblem | null;
  /** D16: true when the cell's top block is a fence or a pane (a turnable shape that refuses with 'no_top'). */
  topTurnable?: boolean;
}

/** A tap on a cell that holds a block or a plant. */
export function blockTapAction(a: BlockTapInput): BlockTapAction {
  if (a.hasPlant || a.selectedId === null || a.selectedIsSeed) return 'punch';
  if (a.placeProblem === 'stairs' && isStairsId(a.selectedId)) return 'turn';
  // D16: a fence or pane selected on a fence or pane top turns it (a toy or a slab top stays a punch).
  if (a.placeProblem === 'no_top' && a.topTurnable === true && isTurnableId(a.selectedId)) return 'turn';
  return a.placeProblem === null ? 'stack' : 'punch';
}
