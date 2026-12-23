import {
  BUILD_CELL, getFurnitureType, hatchFill, stashCards, stashPieces, stashPoint,
  type FoodId, type FurnitureItem, type Point, type TavernView,
} from '@pixel-hotel/shared';

/** Where plates just went, for the toast: the piece's own name. */
export function plateSpot(items: readonly FurnitureItem[], uid: number): string {
  const piece = items.find(i => i.uid === uid);
  return piece && getFurnitureType(piece.typeId).foodCounter ? 'on the food counter' : 'on the kitchen food counter';
}

/** Replan at the reached hatch only. Never spend the rest of the player's older stock. */
export function carryFill(
  items: readonly FurnitureItem[], view: Pick<TavernView, 'roomId' | 'stash'>,
  dish: FoodId, collected: number, inBag: number, arrived?: { uid: number; pos: Point },
) {
  const pieces = stashPieces(items, view.roomId).filter(p => !arrived || p.uid === arrived.uid);
  const fill = hatchFill(stashCards(pieces.map(p => p.uid), view.stash), dish, collected, inBag);
  if (!fill) return null;
  const piece = pieces.find(p => p.uid === fill.pieceUid)!;
  const at = stashPoint(items, piece);
  // The hatch spans two cells. Either walkable cell touching its front is close enough.
  if (arrived && Math.hypot(arrived.pos.x - at.x, arrived.pos.y - at.y) > BUILD_CELL) return null;
  return { ...fill, at };
}
