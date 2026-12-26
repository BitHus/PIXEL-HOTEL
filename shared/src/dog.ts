// THE DOG (owner 26 Dec: 'unlock it like in Travellers Rest'): the spaniel that roams the town. From the staged step 'dog' on it sits with Maud
// at the castle square; you adopt it for gems, name it, and it lives with you. Outdoors (the park's wood, your land, South Beach) it now and then
// digs up ONE common material, a few a day: never gems, gold or anything rare. Pure: the time and the rng are passed in; gems and items only
// through applyChange (ledger 'dog'). Saved: Player.dog (SAVE 79). Where it walks is not saved (client three/dog/).
import { BUILD_CELL, DOG_DEFAULT_NAMES, DOG_DIG_GAP_MS, DOG_DIGS_PER_DAY, DOG_PRICE } from './config.ts';
import { poseAtCell } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { cleanPetName } from './itemUse.ts';
import { applyChange } from './ledger.ts';
import { rngPick } from './rng.ts';
import { propTypeId, squareLookup, type SquareScene } from './square.ts';
import { unlocked } from './staging.ts';
import type { FurnitureItem, MaterialId, Player, PlayerDog, Point, Rng } from './types.ts';

export type DogPlace = 'woods' | 'land' | 'beach';
/** What it digs up where (one of it): common things only (dog.test.ts). */
export const DOG_FINDS: Readonly<Record<DogPlace, readonly MaterialId[]>> = {
  woods: ['bone', 'wood', 'stone', 'pine_bough'],
  land: ['bone', 'clay', 'stone', 'turnip_seed'],
  beach: ['bone', 'driftwood', 'driftwood', 'clay'],
};

const DAY_MS = 86_400_000;

/** The dog of a save, read with care: a damaged record keeps the dog and forgets only its finds. */
export function dogOf(player: Pick<Player, 'dog'>): PlayerDog | null {
  const d = player.dog as Partial<PlayerDog> | null | undefined;
  if (!d || typeof d !== 'object') return null;
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
  return { name: (typeof d.name === 'string' && cleanPetName(d.name)) || DOG_DEFAULT_NAMES[0]!, day: num(d.day), digs: num(d.digs), at: num(d.at) };
}

/** Finds left today, and whether it may dig now. A clock that ran back never locks it for longer than one gap. */
export function dogDigs(dog: PlayerDog, now: number): { left: number; ready: boolean } {
  const left = Math.max(0, DOG_DIGS_PER_DAY - (dog.day === Math.floor(now / DAY_MS) ? dog.digs : 0));
  const since = now - dog.at;
  return { left, ready: left > 0 && (since < 0 || since >= DOG_DIG_GAP_MS) };
}

export interface DogView {
  /** Maud's corner stands on the square (the staged step is open, or the dog is already yours). */
  corner: boolean;
  /** Its name once adopted. */
  name: string | null;
  price: number;
  /** It may dig something up now (outdoors). */
  canDig: boolean;
}
export function dogView(state: GameState, now: number, enabled?: boolean): DogView {
  const dog = dogOf(state.player);
  return { corner: dog !== null || unlocked(state, enabled).includes('dog'), name: dog?.name ?? null, price: DOG_PRICE, canDig: dog !== null && dogDigs(dog, now).ready };
}

export type DogProblem = 'locked' | 'have' | 'name' | 'gems';
/** Takes the dog home for DOG_PRICE gems under `rawName` (the cat's name rules). */
export function adoptDog(state: GameState, rawName: string, now: number, enabled?: boolean): { state: GameState; name: string } | { problem: DogProblem } {
  const v = dogView(state, now, enabled);
  if (v.name !== null) return { problem: 'have' };
  if (!v.corner) return { problem: 'locked' };
  const name = cleanPetName(rawName);
  if (!name) return { problem: 'name' };
  const paid = applyChange(state, { reason: 'dog', gems: -DOG_PRICE, note: 'adopted the dog' }, now);
  return paid ? { state: { ...paid, player: { ...paid.player, dog: { name, day: 0, digs: 0, at: 0 } } }, name } : { problem: 'gems' };
}

/** Null = no dog, or a bad name. */
export function renameDog(state: GameState, raw: string): GameState | null {
  const dog = dogOf(state.player);
  const name = cleanPetName(raw);
  return dog && name ? { ...state, player: { ...state.player, dog: { ...dog, name } } } : null;
}

/** The dog digs at `place`: one common thing into the bag. Null = no dog, nothing left today, or too soon. */
export function dogDig(state: GameState, place: DogPlace, now: number, rng: Rng): { state: GameState; item: MaterialId } | null {
  const dog = dogOf(state.player);
  const finds = DOG_FINDS[place] as readonly MaterialId[] | undefined;
  if (!dog || !finds || !dogDigs(dog, now).ready) return null;
  const item = rngPick(rng, finds);
  const got = applyChange(state, { reason: 'dog', materials: { [item]: 1 }, note: `dug up in the ${place}` }, now);
  if (!got) return null;
  const day = Math.floor(now / DAY_MS);
  return { state: { ...got, player: { ...got.player, dog: { ...dog, day, digs: (dog.day === day ? dog.digs : 0) + 1, at: now } } }, item };
}

// ---------- Maud's corner at the castle square ----------
/** Its footprint (cells): the open paving between the fountain and the barrel stall, in view when you step out of your tavern
 * (26 Dec: at the tavern door the stall's roof hid it on a phone and took the taps). The kennel stands at the back, the dog and Maud in front of it. */
export const DOG_CORNER = { col: 28, row: 11, w: 3, d: 2 } as const;
export const DOG_CORNER_UID = -3991;
/** Where you stand to meet the dog (px): on its left, so nothing hides the two of you. */
export const dogCornerFront = (): Point => ({ x: (DOG_CORNER.col - 0.5) * BUILD_CELL, y: (DOG_CORNER.row + 1.5) * BUILD_CELL });

/** The square scene with the corner as one more blocking piece (like the festival's booth). Pure: a new scene. */
export function withDogCorner(scene: SquareScene, on: boolean): SquareScene {
  if (!on) return scene;
  const typeId = propTypeId(DOG_CORNER.w, DOG_CORNER.d);
  const p = poseAtCell(squareLookup(typeId), 'down', DOG_CORNER.col, DOG_CORNER.row);
  const item: FurnitureItem = { uid: DOG_CORNER_UID, typeId, ownerId: 0, roomId: scene.room.id, x: p.x, y: p.y, facing: 'down', onItemUid: null };
  return { ...scene, items: [...scene.items.filter((i) => i.uid !== DOG_CORNER_UID), item] };
}
