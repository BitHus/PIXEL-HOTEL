import type { Box3, Group } from 'three';

// Keep a little air above the counter and below the lowest top rail (2.3 - 0.18).
const GAP = 0.04;
const RAIL = 2.12;

/** Lift the drawing and its pick target together. The shell and garland use these same boxes.
 * A full-height cupboard or another decoration in the way leaves the original hanging intact. */
export function liftWallDecor(pieces: readonly { b: Box3; model: Group; wall: boolean }[]): void {
  for (const piece of pieces) {
    if (!piece.wall || piece.b.isEmpty()) continue;
    const box = piece.b;
    let above = box.min.y;
    for (const other of pieces) {
      if (!other.wall && box.intersectsBox(other.b)) above = Math.max(above, other.b.max.y + GAP);
    }
    const dy = above - box.min.y;
    if (!dy || box.max.y + dy > RAIL - GAP) continue;
    const raised = box.clone();
    raised.min.y += dy;
    raised.max.y += dy;
    if (pieces.some(other => other !== piece && raised.intersectsBox(other.b))) continue;
    piece.model.position.y += dy;
    box.copy(raised);
  }
}
