// 3D boot: opens the real game (LocalGameAPI, the shared rules) on the 3D page's OWN save (storage3d.ts), makes a default
// player when the 3D save is new (no character maker yet in 3D) and enters the tavern. The clock is started by main.ts.
import { defaultShape, START_LOOK, type NewPlayerChoice, type RoomState, type Rng } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';

export const DEFAULT_CHOICE_3D: NewPlayerChoice = { name: 'Keeper', look: { ...START_LOOK }, hotelShape: defaultShape('hotel') };

export interface Game3d {
  api: LocalGameAPI;
  /** A message for the player when the save was migrated or damaged. */
  notice: string | null;
  /** The tavern as entered (room, items, the own avatar). */
  room: RoomState;
}

export async function openGame3d(storage: SaveStorage, now: () => number = Date.now, rng: Rng = Math.random): Promise<Game3d> {
  const { api, notice } = LocalGameAPI.open(storage, now, rng);
  if (await api.needsNewPlayer()) await api.createPlayer(DEFAULT_CHOICE_3D);
  const p = await api.getPlayer();
  const room = await api.enterRoom(p.shopRoomId);
  return { api, notice, room };
}
