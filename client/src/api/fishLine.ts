// The line in the water, taken in from outside the fishing session (fishStop, a new cast, another room, onto or off the land): a chest
// on it never bit, so its water remembers it (shared fishChest.ts fishChestAfter, outcome 'cancelled'). The catch streak stays (F2).
import { fishChestAfter, fishDone } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

/** The water a chest that got away waits in (fishChest.ts): the park lake or the land. */
export const chestPlace = (h: Pick<LocalGameAPI, 'inRealm'>): 'realm' | 'lake' => (h.inRealm ? 'realm' : 'lake');

/** Clears the running line. Call it BEFORE `h.inRealm` changes: the memory belongs to the water the line is in. */
export function takeLineIn(h: Pick<LocalGameAPI, 'inRealm' | 'fish' | 'fishChestMemo' | 'wildLine'>): void {
  if (h.fish && !fishDone(h.fish)) {
    const place = chestPlace(h);
    h.fishChestMemo[place] = fishChestAfter({ ...h.fish, outcome: 'cancelled' }, h.fishChestMemo[place], place);
  }
  h.fish = null;
  h.wildLine = false;
}
