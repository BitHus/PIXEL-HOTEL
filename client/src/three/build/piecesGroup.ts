// BUILD HELPERS (H3): the "Pieces" list's data, pure and tested: every placed item of the room, grouped by type, by name. Items in the
// bag (roomId null) and in other rooms are not listed.
import { getFurnitureType, type FurnitureItem } from '@pixel-hotel/shared';

export interface PieceGroup {
  typeId: string;
  name: string;
  hidden: number;
  /** Hidden copies first, then visible copies, each in uid order. */
  uids: number[];
}

export function groupPieces(items: readonly FurnitureItem[], roomId: number, covered: ReadonlySet<number> = new Set()): PieceGroup[] {
  const by = new Map<string, PieceGroup>();
  for (const i of items) {
    if (i.roomId !== roomId) continue;
    let g = by.get(i.typeId);
    if (!g) by.set(i.typeId, (g = { typeId: i.typeId, name: getFurnitureType(i.typeId).name, hidden: 0, uids: [] }));
    if (covered.has(i.uid)) g.hidden++;
    g.uids.push(i.uid);
  }
  for (const g of by.values()) g.uids.sort((a, b) => Number(covered.has(b)) - Number(covered.has(a)) || a - b);
  return [...by.values()].sort((a, b) => Number(b.hidden > 0) - Number(a.hidden > 0) || a.name.localeCompare(b.name) || a.typeId.localeCompare(b.typeId));
}

/** The next piece of a group after `current` (wraps; the first when `current` is not in it). */
export function nextPiece(g: PieceGroup, current: number | null): number {
  const at = current === null ? -1 : g.uids.indexOf(current);
  return g.uids[(at + 1) % g.uids.length]!;
}
