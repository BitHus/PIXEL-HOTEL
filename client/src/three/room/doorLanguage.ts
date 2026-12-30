// DOORS D1 (docs/PLAN-DOORS-14DEC.md section 5, rule R2 ONE LANGUAGE): every doorway of a room shows the same signs, so a player who knows
// one knows them all: a soft LIGHT MAT on the floor in front of it in the colour of the place behind (warm gold indoors, sun outdoors, amber
// down to the cellar) with three chevrons that light one after another TOWARD the door (a calm 1.2 s wave). The sign is the shape (chevrons +
// glow), not the colour (colour blind safe). Look only: no rule, no tap target (door intent stays doorIntent.ts / places3d.ts).
// Pure parts here (which place a door leads to, its colour, the wave); doorMats3d.ts draws them.
import { CASTLE_ROOM_ID, isPublicRoomId, VISIT_ROOM_ID, type InnDoorId, type PaletteName, type Room } from '@pixel-hotel/shared';

/** Where a doorway leads, as the player reads it. */
/** DOORS D5 (18 Dec): 'hall' = the square's castle gate into the great hall, 'mine' / 'crypt' = their doors in the park's wood. */
export type DoorPlace = 'tavern' | 'suite' | 'garden' | 'cellar' | 'square' | 'landing' | 'hall' | 'mine' | 'crypt';

/** The front door (the room's door zone at the bottom edge) or one of the Inn doors in a wall. */
export type DoorKey = InnDoorId | 'front';

/** The place behind a doorway of a room of this kind. */
export function doorPlace(key: DoorKey, kind: Room['kind']): DoorPlace {
  if (key === 'front') return kind === 'hotel' ? 'landing' : 'square';
  if (key.endsWith('_to_tavern')) return 'tavern';
  if (key === 'tavern_to_suite') return 'suite';
  if (key === 'tavern_to_garden') return 'garden';
  return 'cellar';
}

/** The light that falls out of a doorway: warm gold indoors, sun outdoors, amber down the cellar stair. */
export const DOOR_GLOW: Record<DoorPlace, PaletteName> = {
  tavern: 'gold',
  suite: 'gold',
  landing: 'gold',
  garden: 'butter',
  square: 'butter',
  cellar: 'orange',
  hall: 'gold',
  mine: 'orange',
  // PLAN-DOORS-14DEC 5: ice blue out of the crypt.
  crypt: 'cyan',
};

/**
 * Where a room's FRONT door (the door zone) leads, or null when it leads nowhere you can walk: the tavern (out to the square), your own
 * suite (the landing), the great hall (DOORS D5: back out onto the square) and the town park's south gate (only while the park is on).
 */
export function frontPlace(room: Pick<Room, 'id' | 'kind'>, park = false): DoorPlace | null {
  if (room.id === CASTLE_ROOM_ID) return 'square';
  if (room.kind === 'lakeside') return park ? 'square' : null;
  if (room.id === VISIT_ROOM_ID && room.kind === 'hotel') return 'suite';
  if (isPublicRoomId(room.id)) return null;
  return room.kind === 'shop' ? 'square' : room.kind === 'hotel' ? 'landing' : null;
}

/** Rooms whose front door leads somewhere you can go (frontPlace). */
export function frontMatOn(room: Pick<Room, 'id' | 'kind'>, park = false): boolean {
  return frontPlace(room, park) !== null;
}

/** One wave of the chevrons (s). */
export const MAT_WAVE_S = 1.2;
/** Chevrons per mat. */
export const MAT_CHEVRONS = 3;
/** Dimmest and brightest share of a chevron. */
export const MAT_DIM = 0.3;
export const MAT_STILL = 0.75;

/**
 * Pure: the brightness (MAT_DIM..1) of chevron i at time t s. i = 0 is the one next to the door, MAT_CHEVRONS - 1 the farthest: the farthest
 * lights first, so the light runs TOWARD the door, then each fades over a third of the wave. Reduced motion: all steady at MAT_STILL.
 */
export function chevronGlow(i: number, t: number, reduced: boolean): number {
  if (reduced) return MAT_STILL;
  const n = MAT_CHEVRONS;
  const turn = (n - 1 - i) / n;
  const k = (((t / MAT_WAVE_S - turn) % 1) + 1) % 1;
  return MAT_DIM + (1 - MAT_DIM) * Math.max(0, 1 - k * n);
}
