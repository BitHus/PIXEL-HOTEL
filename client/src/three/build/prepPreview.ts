import {
  footprintRect, getFurnitureType, kitchenZone, prepAnywhereOf, prepBonus, prepTablesFor, rectInZone,
  type Bonuses, type FurnitureItem, type Room,
} from '@pixel-hotel/shared';

/** Show what this table contributes at its proposed position, even when moving an existing one. */
export function prepPreview(room: Room, items: readonly FurnitureItem[], ghost: FurnitureItem, movingUid: number | null, skills: Bonuses): string | null {
  if (room.kind !== 'shop' || ghost.roomId !== room.id || ghost.typeId !== 'prep_table' || ghost.onItemUid !== null) return null;
  const anywhere = prepAnywhereOf(skills);
  const zone = kitchenZone(room);
  if (!anywhere && !rectInZone(zone, footprintRect(ghost))) return 'Move the table into the kitchen';

  const before = items.filter(i => i.roomId === room.id && i.uid !== movingUid && i.onItemUid === null);
  const after = [...before, ghost];
  let capped = false;
  let stoveInRange = false;
  for (const stove of before) {
    if (!getFurnitureType(stove.typeId).cooks || (!anywhere && !rectInZone(zone, footprintRect(stove)))) continue;
    stoveInRange = true;
    if (!prepTablesFor(after, room, stove.uid, skills).includes(ghost)) continue;
    const extra = prepBonus(after, room, stove.uid, skills) - prepBonus(before, room, stove.uid, skills);
    if (extra > 0) return `+${extra} ${extra === 1 ? 'dish' : 'dishes'} per batch`;
    capped = true;
  }
  if (capped) return 'Stove bonus at maximum';
  if (!stoveInRange && !anywhere) return 'Place a stove in the kitchen';
  return 'Share an edge with a stove';
}
