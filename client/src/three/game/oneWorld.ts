// ONE WORLD trial (owner Q88, docs/NOTES.md "ONE WORLD TRIAL"): the tavern's back door leads straight into the realm and a door in the realm
// leads back, no Worlds panel hop. Off by default. Flag: ?world=one in the address, else the Debug row's stored choice (device key).
export type WorldMode = 'worlds' | 'one';

export const WORLD_MODE_KEY = 'world-mode';
/** The tavern door that leads outside (the garden door; with the trial on it opens onto the realm). */
export const REALM_DOOR_ID = 'tavern_to_garden';

/** ?world=one wins over the stored choice; anything else is the Worlds panel. */
export function worldModeOf(query: string | null, stored: string | null | undefined): WorldMode {
  const v = query ?? stored;
  return v === 'one' ? 'one' : 'worlds';
}

/** Does this door, in this room kind, open the realm? */
export function doorOpensRealm(mode: WorldMode, roomKind: string, doorId: string): boolean {
  return mode === 'one' && roomKind === 'shop' && doorId === REALM_DOOR_ID;
}
