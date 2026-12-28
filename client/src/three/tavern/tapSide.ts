// WHICH OF THE TWO TAPS (29 Dec). The taps of the new cask stand (models/stations.ts TAP) stand a third of a cell apart: about 15 px on a phone, less
// than a fingertip. So a finger near the middle of the stand is a wish for the stand, not for a side: it gets the drink a guest waits for, else
// the tap that has something in it. A finger that is clearly on one side always gets that side.

/** Half the strip in the middle where a waiting guest decides, px. */
export const DOUBT_PX = 14;
/** Half the strip where only one filled tap decides, as a share of the way from the middle to a tap (an empty tap stays easy to fill). */
const DOUBT_SHARE = 0.5;

interface Px { x: number; y: number }

/** The side (0 left, 1 right) under a finger at `at`; `a` and `b` = the two taps on the screen, `filled` / `asked` = what they pour and whether a guest waits for it. */
export function tapSide(at: Px, a: Px, b: Px, filled: readonly [boolean, boolean], asked: readonly [boolean, boolean]): 0 | 1 {
  const gap = Math.hypot(b.x - a.x, b.y - a.y);
  // How far the finger is from the middle, along the line through both taps.
  const off = gap > 0.01 ? ((at.x - (a.x + b.x) / 2) * (b.x - a.x) + (at.y - (a.y + b.y) / 2) * (b.y - a.y)) / gap : 0;
  const near = off <= 0 ? 0 : 1;
  if (Math.abs(off) <= DOUBT_PX && asked[0] !== asked[1]) return asked[0] ? 0 : 1;
  if (Math.abs(off) <= Math.max(3, (gap / 2) * DOUBT_SHARE) && filled[0] !== filled[1]) return filled[0] ? 0 : 1;
  return near;
}
