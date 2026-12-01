// K1 slice 2 look: which table seats glow while a decor piece is being placed. Pure (tested); SeatGlow3d draws it.
// A seat glows when the ghost raises its comfort score (decor within COMFORT_RADIUS_CELLS, shared seatComfort). The strength
// follows the tier the seat would reach: Cosy = 1, Lovely = 2; a rise that stays Plain is a faint hint (0) so the first piece still shows where it matters.
import { comfortTier, getFurnitureType, isWorkingPiece, kitchenZone, seatComfort, tavernSeats, type ComfortTier, type FurnitureItem, type Room } from '@pixel-hotel/shared';

export interface GlowSeat {
  uid: number;
  index: number;
  /** Where the guest sits, world px. */
  x: number;
  y: number;
  /** The tier the seat reaches with the ghost (0 = still Plain: the faint hint). */
  tier: ComfortTier;
  before: number;
  after: number;
}

/** True when this type can add comfort at all (decor with appeal that is not a working piece). */
export function addsComfort(typeId: string): boolean {
  const t = getFurnitureType(typeId);
  return t.appeal > 0 && !isWorkingPiece(t);
}

/**
 * The seats the ghost would make comfier. `items` = every item as the API returns them, `ghost` = the ghost as an item (null = nothing placing),
 * `exceptUid` = the item being moved (it is not there while it moves).
 */
export function glowSeats(room: Room, items: readonly FurnitureItem[], ghost: FurnitureItem | null, exceptUid: number | null): GlowSeat[] {
  if (!ghost || room.kind !== 'shop' || !addsComfort(ghost.typeId)) return [];
  const base = exceptUid === null ? items : items.filter((i) => i.uid !== exceptUid);
  const withGhost = [...base, ghost];
  const out: GlowSeat[] = [];
  for (const s of tavernSeats(items, room.id, kitchenZone(room))) {
    const before = seatComfort(base, room.id, s);
    const after = seatComfort(withGhost, room.id, s);
    if (after > before) out.push({ uid: s.uid, index: s.index, x: s.x, y: s.y, tier: comfortTier(after), before, after });
  }
  return out;
}
