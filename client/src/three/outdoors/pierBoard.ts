// F-C PIER BOARD (19 Dec, BIG-BEACH-2 step): WHERE the weigh-in board of the town park stands, in cells (1 unit = one 32 px cell). Pure,
// no three.js: pierBoard3d.ts draws it, pierBoard.test.ts checks it is never in the way. It stands in the shallows right beside the
// pier's north edge, its posts in the water (a water cell blocks walking, so nobody walks through it), its face toward the camera (south),
// so a player on the deck reads it and is never hidden behind it. West of the Old One's ring.
import type { Cell2 } from './parkLife.ts';

/** The board's middle on the ground (cells) and the half gap between its two posts. */
export const PIER_BOARD: Cell2 = { x: 8.35, z: 4.84 };
export const PIER_BOARD_POST_DX = 0.3;
/** Where the posts stand (cells). */
export function pierBoardPosts(): Cell2[] {
  return [-PIER_BOARD_POST_DX, PIER_BOARD_POST_DX].map((dx) => ({ x: PIER_BOARD.x + dx, z: PIER_BOARD.z }));
}
