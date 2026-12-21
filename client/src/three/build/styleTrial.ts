// TRY IT ON (R21-HB-A): the pure half. A trial is a floor or wall style the room only WEARS on this screen: the room view draws
// wornRoom(room, trial) while its own `room` stays the stored one, so nothing that reads the room (score, blocks, online) sees the trial.
import { isPublicRoomId, paintWholeFloor, type Room, type StyleKind } from '@pixel-hotel/shared';

export interface StyleTrial {
  readonly kind: StyleKind;
  readonly id: string;
}

/** The room as a bought style would leave it (the same as the shared applyStyle: a floor covers the painted cells). Never changes `room`. */
export function wornRoom(room: Room, trial: StyleTrial | null): Room {
  if (!trial) return room;
  return trial.kind === 'floor' ? paintWholeFloor(room, trial.id) : { ...room, wallStyle: trial.id };
}

/** True when the stored room already looks like the trial (it was bought and put on). */
export function wearsTrial(room: Room, trial: StyleTrial): boolean {
  return trial.kind === 'floor' ? room.floorStyle === trial.id && !room.floorCells : room.wallStyle === trial.id;
}

/** Only in a room of your own with a floor and walls to dress: not the farm, the park, the square, the Grand Hotel or a visit. */
export function canWearStyles(room: Room): boolean {
  return !isPublicRoomId(room.id) && (room.kind === 'hotel' || room.kind === 'shop' || room.kind === 'cellar');
}

/** Cells the player painted by hand that this trial covers (Keep covers them for good, Put back shows them again). */
export function coveredCells(room: Room, trial: StyleTrial): number {
  return trial.kind === 'floor' ? Object.keys(room.floorCells ?? {}).length : 0;
}
