import {
  cookOf, cookReady, getFurnitureType, getMaterialType, PREP_BONUS, prepTablesFor,
  type Bonuses, type Cook, type FurnitureItem, type Room,
} from '@pixel-hotel/shared';
import { markThing, type WorldMark } from '../core/worldMarks.ts';

interface Link {
  stove: FurnitureItem;
  rank: number;
  mark?: WorldMark;
}

/** Built on a room or cooking refresh, never in the render loop. A table shared by
 * two stoves collects ready food first, then offers a free stove, then a timer. */
export function prepWork(room: Room, items: readonly FurnitureItem[], skills: Bonuses, cooks: readonly Cook[], now: number) {
  const links = new Map<number, Link>();
  if (room.kind !== 'shop') return links;
  const stoves = items.filter(s => s.roomId === room.id && s.onItemUid === null && getFurnitureType(s.typeId).cooks);
  for (const stove of stoves.sort((a, b) => a.uid - b.uid)) {
    const batch = cookOf(cooks, stove.uid);
    const rank = !batch ? 1 : cookReady(batch, now) ? 0 : 2;
    // The batch already owns its bonus. New or moved tables can never raise it.
    let remaining = batch?.bonus ?? 0;
    for (const table of prepTablesFor(items, room, stove.uid, skills).sort((a, b) => a.uid - b.uid)) {
      const current = links.get(table.uid);
      if (current && current.rank <= rank) continue;
      const link: Link = { stove, rank };
      if (batch && rank === 2 && remaining > 0) {
        const extra = Math.min(remaining, PREP_BONUS.perTable);
        remaining -= extra;
        link.mark = {
          thing: markThing('item', table.uid), tier: 'info', look: 'dot', icon: batch.food,
          count: `+${extra}`, tappable: true, label: `Preparing ${getMaterialType(batch.food).name}, +${extra}`,
        };
      }
      links.set(table.uid, link);
    }
  }
  return links;
}
