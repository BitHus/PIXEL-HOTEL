// JOB 6 LATE LINKS: the places (Grand Hotel notice board, square Today board) are set up long before online exists (main.ts order), so
// online leaves its few entry points here once it is made; absent (a solo build, no online) = the places behave as before.
import type { OpenDoor, TodayExtras } from '@pixel-hotel/shared';
import type { RoomDoors } from './openDoorsModel.ts';

export interface OnlineLinks {
  /** Opens Grand Hotel Rooms, including the offline residents. */
  openDoors(): boolean;
  roomDoors(): RoomDoors;
  goOnline(): void;
  /** The square Today board's live numbers. */
  todayExtras(): TodayExtras;
  /** The open doors known now (empty while off). */
  doorRows(): OpenDoor[];
  /** Visit a listed room by its public name (house rules first). */
  visitDoor(name: string, error?: (text: string) => void): Promise<boolean>;
  /** Gifts waiting in the gift box (null = no gifts here: off, not signed in) and the box itself. */
  giftsWaiting(): Promise<number | null>;
  openGifts(): void;
  /** L2e S2: the park bench seats (indexes) other players hold now (empty outside the live park). */
  parkSeatsHeld(): ReadonlySet<number>;
}

let links: OnlineLinks | null = null;

export function setOnlineLinks(l: OnlineLinks | null): void {
  links = l;
}

export const onlineLinks = (): OnlineLinks | null => links;

export const ROOMS_REFRESH_EVENT = 'rooms-refresh';
