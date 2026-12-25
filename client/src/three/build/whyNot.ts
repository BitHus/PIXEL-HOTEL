// WHY THE GHOST IS RED (playtest 24 Dec: a third keg rack was refused everywhere without a word): one line over the place bar.
import { cellarCaskCap, rackLimitReached, type FurnitureItem, type FurnitureType, type Placement, type Room } from '@pixel-hotel/shared';
import { DOOR_MAT_TAG, ghostOnDoorMat } from './doorMat3d.ts';

/** Pure: the reason a refused ghost does not fit; `moving` = the uid of a placed piece that is being moved (it does not count itself). */
export function whyNot(room: Room, items: readonly FurnitureItem[], type: FurnitureType, plan: Placement, moving: number | null): string {
  if (rackLimitReached(room, items.filter((i) => i.uid !== moving), type)) {
    const now = cellarCaskCap(room.level);
    const more = [room.level + 1, room.level + 2].map(cellarCaskCap).find((n) => n > now);
    return `This cellar holds ${now} casks.${more ? ` Upgrade it to hold ${more}.` : ''}`;
  }
  if (ghostOnDoorMat(room, type, plan)) return `${DOOR_MAT_TAG}.`;
  return 'Tap or drag to a free spot, then Place.';
}
