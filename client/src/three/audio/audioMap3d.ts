// PURE: what the 3D game plays for a place and for a game event. No Web Audio here (tested in audioMap3d.test.ts); the player is audio3d.ts.
// Sounds and tracks are the 2D audio module's (client/src/audio): sound.ts SoundName, musicData.ts TrackId.
import { CARNIVAL_ROOM_ID, HOTEL_LOBBY_ID, SOUTH_BEACH_ROOM_ID, type BlockResult, type Rank, type TavernClientEvent } from '@pixel-hotel/shared';
import type { TrackId } from '../../audio/musicData.ts';
import { trackFor } from '../../audio/sequencer.ts';
import type { SoundName } from '../../audio/sound.ts';

/** Events with a cue of their own (cues3d.ts, played by audio3d.sfx): one sound per meaning, so not in the table below. */
export const CUE_SFX = ['order', 'place', 'break', 'purr', 'woof', 'squish', 'squishSplit', 'plant', 'unripe'] as const;
export type CueSfx = (typeof CUE_SFX)[number];

/** Every 3D sound event. */
export type Sfx3d = CueSfx | TableSfx;
type TableSfx =
  | 'step' | 'pourStart' | 'pourTick' | 'perfect' | 'poured' | 'coins' | 'serve' | 'arrive' | 'ready' | 'collect'
  | 'punch' | 'harvest' | 'splice' | 'rustle' | 'stairs'
  | 'chop' | 'treeFall' | 'cast' | 'splash' | 'scoop' | 'pourWater' | 'bite' | 'escaped' | 'reel' | 'catch'
  | 'findRare' | 'findUltra' | 'click' | 'confirm' | 'uiOpen' | 'uiClose' | 'door' | 'titleCoins' | 'hurt' | 'chestOpen';

/** A sound of the 2D module, its rank (only 'found' uses it) and a fixed pitch (0 to 1; only some sounds use it). */
export interface SfxSpec {
  sound: SoundName;
  rank?: Rank;
  pitch?: number;
}

export const SFX3D: Record<TableSfx, SfxSpec> = {
  step: { sound: 'step' },
  pourStart: { sound: 'pour' },
  pourTick: { sound: 'pourTick' },
  perfect: { sound: 'found', rank: 'rare' },
  poured: { sound: 'clink' },
  coins: { sound: 'coin' },
  serve: { sound: 'serve' },
  arrive: { sound: 'arrive' },
  ready: { sound: 'ready' },
  collect: { sound: 'collect' },
  punch: { sound: 'hit' },
  harvest: { sound: 'collect' },
  splice: { sound: 'found', rank: 'ultra_rare' },
  rustle: { sound: 'rustle' }, // cloth: a curtain, the plush slime
  chop: { sound: 'hit' },
  treeFall: { sound: 'rustle' },
  cast: { sound: 'cast' },
  splash: { sound: 'splash' },
  scoop: { sound: 'scoop' },
  pourWater: { sound: 'pourWater' },
  bite: { sound: 'bite' },
  escaped: { sound: 'splash' },
  reel: { sound: 'reelTick' },
  catch: { sound: 'found', rank: 'rare' },
  findRare: { sound: 'found', rank: 'rare' },
  findUltra: { sound: 'found', rank: 'ultra_rare' },
  click: { sound: 'click' },
  confirm: { sound: 'confirm' },
  uiOpen: { sound: 'uiOpen' },
  uiClose: { sound: 'uiClose' },
  door: { sound: 'door' },
  stairs: { sound: 'stairs' },
  titleCoins: { sound: 'coin' },
  hurt: { sound: 'hurt', pitch: 0.5 },
  chestOpen: { sound: 'chestOpen' },
};

/** Several public places share the hotel kind. Keep the distant lift in the lobby. */
export function roomSound(room: { id: number; kind: string; shape?: string }): string {
  if (room.id === HOTEL_LOBBY_ID) return 'hotelLobby';
  if (room.kind === 'hotel' && (room.id > 0 || room.shape === 'grand_landing' || room.shape?.startsWith('grand_room_'))) return 'hotelRoom';
  return room.id === SOUTH_BEACH_ROOM_ID ? 'beach' : room.id === CARNIVAL_ROOM_ID ? 'carnival' : room.kind;
}

/** The music of a 3D place: a roomSound or 'title' / 'mine' / 'dungeon' / 'crypt'. The carnival has none: its barrel organ plays (audio3d carnival). */
export function musicFor3d(place: string | null): TrackId | null {
  if (place === 'hotelLobby' || place === 'hotelRoom') return 'hotel';
  return place === 'crypt' ? 'dungeon' : place === 'beach' ? 'lakeside' : trackFor(place);
}

/** The block or plant result of a punch, place or plant. */
export function blockSfx(kind: BlockResult['kind']): Sfx3d | null {
  switch (kind) {
    case 'placed':
      return 'place';
    case 'cracked':
      return 'punch';
    case 'broken':
      return 'break';
    case 'planted':
      return 'plant';
    case 'harvested':
      return 'harvest';
    case 'spliced':
      return 'splice';
    case 'unripe':
      return 'unripe';
    default:
      return null;
  }
}

/** A fishing session event (shared fishing.ts). */
export function fishSfx(t: string): Sfx3d | null {
  return t === 'bite' ? 'bite' : t === 'escaped' ? 'escaped' : null;
}

/** A tavern event. `knownGuests` = the guest ids seen before, null before the first guest list (a new id = someone arrived). */
export function tavernSfx(e: TavernClientEvent, knownGuests: ReadonlySet<number> | null): Sfx3d | null {
  switch (e.t) {
    case 'guests':
      return knownGuests !== null && e.guests.some((g) => !knownGuests.has(g.id)) ? 'arrive' : null;
    case 'order':
      return 'order';
    case 'poured':
      return e.grade === 'perfect' ? 'perfect' : 'poured';
    case 'served':
      return 'serve';
    case 'collected':
      return 'coins';
    default:
      return null;
  }
}

/** Seconds between footsteps while walking (128 px/s: about two steps per cell). */
export const STEP_EVERY_S = 0.27;
