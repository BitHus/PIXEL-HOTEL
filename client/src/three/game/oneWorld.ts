// ONE WORLD trial (owner Q88, docs/NOTES.md "ONE WORLD TRIAL"): the tavern's back door leads straight into the realm and a door in the realm
// leads back, no Worlds panel hop. FH-B (15 Dec): the land door is on for everyone (landDoorOn); the rest of the trial is off by default. Flag: ?world=one in the address, else the Debug row's stored choice (device key).
import { BUILD_CELL, DOOR_PRELOAD_CELLS, LAND_DOOR_ENABLED } from '@pixel-hotel/shared';

export type WorldMode = 'worlds' | 'one';

export const WORLD_MODE_KEY = 'world-mode';
/** The tavern door that leads outside (the garden door; with the trial on it opens onto the realm). */
export const REALM_DOOR_ID = 'tavern_to_garden';

/** ?world=one wins over the stored choice; anything else is the Worlds panel. */
export function worldModeOf(query: string | null, stored: string | null | undefined): WorldMode {
  const v = query ?? stored;
  return v === 'one' ? 'one' : 'worlds';
}

/** FH-B LAND CHAPTER: is the land door on? For everyone while LAND_DOOR_ENABLED (shared config), else only in the ?world=one trial. The
 *  trial's other parts (no land pin on the Travel map, new blocks on the land) stay with the trial. */
export function landDoorOn(mode: WorldMode, flag: boolean = LAND_DOOR_ENABLED): boolean {
  return mode === 'one' || flag;
}

/** Does this door, in this room kind, open the realm? Only the tavern's garden door, while the land door is on. */
export function doorOpensRealm(mode: WorldMode, roomKind: string, doorId: string, flag: boolean = LAND_DOOR_ENABLED): boolean {
  return landDoorOn(mode, flag) && roomKind === 'shop' && doorId === REALM_DOOR_ID;
}

/** WG3: is the avatar (room px) close enough to the land door's spot (room px) to prepare the land? Null spot = no door = never. */
export function nearRealmDoor(avatar: { x: number; y: number }, spot: { x: number; y: number } | null, cells = DOOR_PRELOAD_CELLS): boolean {
  return spot !== null && Math.hypot(avatar.x - spot.x, avatar.y - spot.y) <= cells * BUILD_CELL;
}
