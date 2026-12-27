// THE CHOPPING GAME (27 Dec, vault 'Level-beloningen' B3) and the skip of the three short games (B2). Pure.
// It is played BEFORE the batch starts, so nothing about it is saved: startCook gets the taps and the batch is simply ready sooner. The numbers: config/farm.ts.
import { CHOP_CUTS, CHOP_NEAT, CHOP_NEED, CHOP_SAVES, CHOP_SWEEP_MS, SKIP_GAMES_LEVEL } from './config.ts';
import { cookMs } from './cooking.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { getFoodType, isFoodId, materialGroup } from './materials.ts';
import { bonusesOf } from './skillRules.ts';
import { workOf, type Work } from './stations.ts';
import type { FurnitureItem, MaterialId } from './types.ts';
import { inRooms, kitchenRoomIds } from './workRooms.ts';

/** SKIP: may this player skip the pour, the stir and the chopping? */
export const canSkipGames = (player: { level: number }): boolean => player.level >= SKIP_GAMES_LEVEL;

/** Grain and berries go into the pot whole. */
const WHOLE: ReadonlySet<string> = new Set(['barley', 'wheat', 'berry', 'hedge_plum']);
/** Is this cut on the board: a vegetable, a mushroom or a fish. */
export function isChopped(id: string): boolean {
  const g = materialGroup(id);
  return (g === 'crop' && !WHOLE.has(id)) || g === 'fish';
}
/** What you cut for this dish (its first ingredient that is cut), or null: it goes on the stove as it is. */
export function chopItem(food: string): MaterialId | null {
  if (!isFoodId(food)) return null;
  const type = getFoodType(food);
  return type.at === 'oven' ? null : ((Object.keys(type.inputs) as MaterialId[]).find(isChopped) ?? null);
}

/** The prep table you cut on for this stove: the nearest in its room with no batch of its own on it, or null. */
export function chopTable(state: Pick<GameState, 'items' | 'rooms' | 'tavern' | 'player' | 'currentRoomId'>, stoveUid: number): FurnitureItem | null {
  const stove = state.items.find((i) => i.uid === stoveUid);
  if (!stove || !inRooms(stove.roomId, kitchenRoomIds(state as GameState))) return null;
  return chopTableIn(state.items, state.tavern.works, stoveUid);
}
/** The same for who has only the items and the batches (the client's view). */
export function chopTableIn(items: readonly FurnitureItem[], works: readonly Work[], stoveUid: number): FurnitureItem | null {
  const stove = items.find((i) => i.uid === stoveUid);
  if (!stove) return null;
  const far = (i: FurnitureItem): number => Math.hypot(i.x - stove.x, i.y - stove.y);
  return items
    .filter((i) => i.roomId === stove.roomId && i.onItemUid === null && getFurnitureType(i.typeId).preps === true && !workOf(works, i.uid))
    .sort((a, b) => far(a) - far(b) || a.uid - b.uid)[0] ?? null;
}

/** Where the cleaver hangs `ms` after its sweep began: 1 = the side it came from, 0 = right over the cut, -1 = the far side; there and back. */
export function chopOffset(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 1;
  const t = (ms / CHOP_SWEEP_MS) % 2;
  return t <= 1 ? 1 - 2 * t : 2 * t - 3;
}
export const chopNeat = (ms: number): boolean => Math.abs(chopOffset(ms)) <= CHOP_NEAT;

export type ChopGrade = 'neat' | 'rough';
/** `cuts` = for every tap how long that sweep had run (ms). */
export function chopGrade(cuts: readonly number[]): ChopGrade {
  return cuts.length === CHOP_CUTS && cuts.filter(chopNeat).length >= CHOP_NEED ? 'neat' : 'rough';
}

/** How much sooner this batch is ready (ms): 0 without a table, without something to cut, or with a rough hand. */
export function chopSavedMs(state: GameState, stoveUid: number, food: string, cuts: readonly number[] | undefined): number {
  if (!cuts || chopGrade(cuts) !== 'neat' || !isFoodId(food) || !chopItem(food) || !chopTable(state, stoveUid)) return 0;
  return Math.round(cookMs(getFoodType(food), bonusesOf(state.player)) * CHOP_SAVES);
}
