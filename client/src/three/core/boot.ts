// 3D boot: opens the real game (LocalGameAPI, the shared rules) on the 3D page's OWN save (storage3d.ts). When the 3D save is
// new it asks `makeChoice` (the 3D character maker, charMaker/) until createPlayer accepts, or makes the default player
// (tests, no maker). Then it enters the tavern. The clock is started by main.ts.
import { defaultShape, START_LOOK, type NewPlayerChoice, type RoomState, type Rng } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { loadBody } from '../people/body3d.ts';
import { BLOCKY_CHARACTERS } from '../people/blocky/flag.ts';

export const DEFAULT_CHOICE_3D: NewPlayerChoice = { name: 'Keeper', look: { ...START_LOOK }, hotelShape: defaultShape('hotel') };

export interface Game3d {
  api: LocalGameAPI;
  /** A message for the player when the save was migrated or damaged. */
  notice: string | null;
  /** The tavern as entered (room, items, the own avatar). */
  room: RoomState;
}

export async function openGame3d(
  storage: SaveStorage,
  now: () => number = Date.now,
  rng: Rng = Math.random,
  makeChoice: (() => Promise<NewPlayerChoice>) | null = null,
  /** Hears of the game as soon as it is open, so a start that fails later can halt it. */
  onOpen: (api: LocalGameAPI) => void = () => {},
): Promise<Game3d> {
  // The connected avatar body (people/body3d.ts) is in before any figure is built (no box-body flash).
  // The blocky figures need no file, so the game does not wait for body.glb (it loads lazily only if the smooth body is switched on).
  if (!BLOCKY_CHARACTERS) await loadBody();
  const { api, notice } = LocalGameAPI.open(storage, now, rng);
  onOpen(api);
  if (await api.needsNewPlayer()) {
    if (!makeChoice) await api.createPlayer(DEFAULT_CHOICE_3D);
    else while (!(await api.createPlayer(await makeChoice())));
  }
  const p = await api.getPlayer();
  const room = await api.enterRoom(p.shopRoomId);
  return { api, notice, room };
}
