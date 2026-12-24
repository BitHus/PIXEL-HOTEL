// WHY THE GHOST IS RED (playtest 24 Dec: a third keg rack was refused everywhere without a word): one line over the place bar.
import { CELLAR_RACK_MAX_BY_LEVEL, rackLimitReached, type FurnitureItem, type FurnitureType, type Placement, type Room } from '@pixel-hotel/shared';
import { DOOR_MAT_TAG, ghostOnDoorMat } from './doorMat3d.ts';

/** Pure: the reason a refused ghost does not fit; `moving` = the uid of a placed piece that is being moved (it does not count itself). */
export function whyNot(room: Room, items: readonly FurnitureItem[], type: FurnitureType, plan: Placement, moving: number | null): string {
  if (rackLimitReached(room, items.filter((i) => i.uid !== moving), type)) {
    const now = CELLAR_RACK_MAX_BY_LEVEL[room.level - 1] ?? 0;
    const more = CELLAR_RACK_MAX_BY_LEVEL.slice(room.level).find((n) => n > now);
    return `This cellar holds ${now} keg racks.${more ? ` Upgrade it to hold ${more}.` : ''}`;
  }
  if (ghostOnDoorMat(room, type, plan)) return `${DOOR_MAT_TAG}.`;
  return 'Tap or drag to a free spot, then Place.';
}
