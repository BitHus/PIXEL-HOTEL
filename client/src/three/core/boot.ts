// 3D boot: opens the real game (LocalGameAPI, the shared rules) on the 3D page's OWN save (storage3d.ts). When the 3D save is
// new it asks `makeChoice` (the 3D character maker, charMaker/) until createPlayer accepts, or makes the default player
// (tests, no maker). Then it enters the tavern. The clock is started by main.ts.
import { behindPoint, defaultShape, getFurnitureType, saveSummary, summaryLines, START_LOOK, type NewPlayerChoice, type RoomState, type Rng, type StartVariant } from '@pixel-hotel/shared';
import { prepareInn } from '../../api/roomsApi.ts';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { hasNewerSave } from '../../api/safeLoad.ts';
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
  /** Set when THIS start made a new game: the start it got (main.ts begins the bar-start trial from it). */
  fresh: StartVariant | null;
}

/** This page is older than the save on this device: nothing is opened or written, main.ts shows the Reload card. */
export class NewerSaveError extends Error {}
export class StorageFullError extends Error {}
export function refuseNewerSave(storage: SaveStorage): void {
  if (hasNewerSave(storage)) throw new NewerSaveError('The save on this device is from a newer version of the game');
}

export async function openGame3d(
  storage: SaveStorage,
  now: () => number = Date.now,
  rng: Rng = Math.random,
  makeChoice: (() => Promise<NewPlayerChoice>) | null = null,
  /** Hears of the game as soon as it is open, so a start that fails later can halt it. */
  onOpen: (api: LocalGameAPI) => void = () => {},
  /** TRIAL (owner Q85): the start a NEW game gets; 'bar' = behind your own shabby bar (shared/src/startBar.ts). */
  start: StartVariant = 'classic',
): Promise<Game3d> {
  // The connected avatar body (people/body3d.ts) is in before any figure is built (no box-body flash).
  // The blocky figures need no file, so the game does not wait for body.glb (it loads lazily only if the smooth body is switched on).
  if (!BLOCKY_CHARACTERS) await loadBody();
  refuseNewerSave(storage);
  const { api, notice } = LocalGameAPI.open(storage, now, rng, (usual, later, partial) => {
    const side = (text: string) => summaryLines(saveSummary(text), now()).join(', ');
    const warning = partial ? ' Some items in that save cannot be loaded. The original will be kept.' : '';
    return window.confirm(`Open the game saved later in an older version?${warning}\n\nOK — ${side(later)}\n\nCancel — ${side(usual)}`);
  });
  onOpen(api);
  if (api.savePending) throw new StorageFullError('This device could not save your game. Free up space or allow storage, then try again. Your previous save has been kept.');
  let fresh: StartVariant | null = null;
  if (await api.needsNewPlayer()) {
    if (!makeChoice) await api.createPlayer({ ...DEFAULT_CHOICE_3D, start });
    else while (!(await api.createPlayer({ ...(await makeChoice()), start })));
    fresh = start;
  }
  prepareInn(api);
  const p = await api.getPlayer();
  const room = await api.enterRoom(p.shopRoomId);
  // A bar start begins BEHIND the bar, at the tap stand, facing the room (stopWalk puts the standing avatar there).
  const stand = fresh === 'bar' ? room.items.find((i) => i.typeId === 'tap_stand') : undefined;
  const piece = stand ? room.items.find((i) => i.uid === stand.onItemUid) : undefined;
  const me = room.avatars[0];
  if (piece && me) {
    const at = behindPoint(piece, getFurnitureType(piece.typeId));
    await api.stopWalk(at);
    Object.assign(me, { x: at.x, y: at.y, facing: 'down' });
  }
  return { api, notice, room, fresh };
}
