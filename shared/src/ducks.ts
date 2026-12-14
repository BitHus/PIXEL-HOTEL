// JOYS D5 (IDEAS-14DEC G1): feed the park ducks a handful of grain from the bag. Pure. No reward of any kind: one item goes, through the
// ledger, and the client shows the ducks swimming up and following (client three/outdoors/duckFeed3d.ts).
import { DUCK_FOOD } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import type { MaterialId } from './types.ts';

/** What the next handful would be (the first of DUCK_FOOD in the bag), or null. */
export function duckFood(materials: Readonly<Partial<Record<MaterialId, number>>>): MaterialId | null {
  return DUCK_FOOD.find((id) => (materials[id] ?? 0) > 0) ?? null;
}

/** Throws one handful: one grain leaves the bag. Null = no grain (nothing changes). */
export function feedDucks(state: GameState, at: number): { state: GameState; food: MaterialId } | null {
  const food = duckFood(state.player.materials);
  if (!food) return null;
  const next = applyChange(state, { reason: 'feed', materials: { [food]: -1 } }, at);
  return next ? { state: next, food } : null;
}
