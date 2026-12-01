// A run in the player's game (brief sections 9 and 10): startRun pays the dungeon key (free when
// the player has less than DUNGEON_KEY_COST gold) and takes the potions along; finishRun banks what
// the run kept (gold, materials and furniture through the ledger, reason 'dungeon_bank'), adds the
// xp (kept even after death) and gives back the potions not drunk.
// Step 9b: the lunch box. startRun takes up to LUNCH_BOX_MAX food items out of the bag (ledger
// 'lunch_box'); finishRun gives back the food not eaten (after death the box is lost: step.ts empties it).

import { addSeen, enemyKey } from '../seen.ts';
import { DUNGEON_KEY_COST, MINE_CAVES_ENABLED, MINE_UNLOCK_LEVEL } from '../config.ts';
import { isFoodId } from '../materials.ts';
import type { GameState } from '../gameState.ts';
import { addXp } from '../levels.ts';
import { applyChange } from '../ledger.ts';
import { grantEarnedHats } from '../hats.ts';
import type { FoodId, MaterialId } from '../types.ts';
import { bonusesOf, lunchBoxMaxOf } from '../skillRules.ts';
import { newCaveRun, newDigRun, newRun, type DungeonRoundId, type DungeonRun } from './run.ts';

/** True if the next run is free (the player has less gold than the key costs). */
export function runIsFree(state: GameState): boolean {
  return state.player.wallet.gems < DUNGEON_KEY_COST;
}

/**
 * What actually goes in the lunch box: the asked food in order, at most LUNCH_BOX_MAX, only food
 * the player has (each unit once).
 */
export function packLunch(state: GameState, lunch: readonly string[]): FoodId[] {
  const left = { ...state.player.materials };
  const out: FoodId[] = [];
  for (const id of lunch) {
    if (out.length >= lunchBoxMaxOf(bonusesOf(state.player)) || !isFoodId(id) || (left[id] ?? 0) <= 0) continue;
    left[id] = (left[id] ?? 0) - 1;
    out.push(id);
  }
  return out;
}

export function startRun(
  state: GameState,
  seed: number,
  at: number,
  round?: DungeonRoundId,
  lunch: readonly string[] = [],
): { state: GameState; run: DungeonRun } {
  let s = state;
  if (!runIsFree(s)) s = applyChange(s, { reason: 'dungeon_key', gems: -DUNGEON_KEY_COST, note: 'dungeon key' }, at) ?? s;
  const food = packLunch(s, lunch);
  if (food.length > 0) {
    const used: Partial<Record<MaterialId, number>> = {};
    for (const id of food) used[id] = (used[id] ?? 0) - 1;
    s = applyChange(s, { reason: 'lunch_box', materials: used, note: 'lunch box' }, at) ?? s;
  }
  const p = s.player;
  const run = newRun({ seed, ...(round ? { round } : {}), xp: p.xp, gear: p.gear, potions: p.potions, food, skills: bonusesOf(p) });
  return { state: { ...s, player: { ...p, potions: 0 } }, run };
}

/**
 * Starts a mine visit (section 10c, MG-3: the DIG mine, no lantern): free, the potions go along, the visit counter goes up.
 * Null below MINE_UNLOCK_LEVEL.
 */
export function startMine(state: GameState, seed: number): { state: GameState; run: DungeonRun } | null {
  const p = state.player;
  if (p.level < MINE_UNLOCK_LEVEL) return null;
  const visit = p.mineVisits + 1;
  const opts = { seed, xp: p.xp, gear: p.gear, potions: p.potions, skills: bonusesOf(p) };
  const run = MINE_CAVES_ENABLED ? newCaveRun(opts) : newDigRun(opts); // MINE CAVES: off until slice 3
  return { state: grantEarnedHats({ ...state, player: { ...p, potions: 0, mineVisits: visit } }), run };
}

/** Banks a finished run ('left' or 'dead'). Null while the run is still going. */
export function finishRun(state: GameState, run: DungeonRun, at: number): GameState | null {
  if (run.status !== 'left' && run.status !== 'dead') return null;
  const materials: Partial<Record<MaterialId, number>> = {};
  const furniture: string[] = [];
  for (const s of run.banked.slots) {
    if (s.kind === 'material') materials[s.id] = (materials[s.id] ?? 0) + s.qty;
    else furniture.push(s.typeId);
  }
  // The food not eaten comes home (empty after death): not a new find for the Book.
  const broughtBack: Partial<Record<MaterialId, number>> = {};
  for (const id of run.player.food) {
    materials[id] = (materials[id] ?? 0) + 1;
    broughtBack[id] = (broughtBack[id] ?? 0) + 1;
  }
  const banked =
    applyChange(
      state,
      { reason: run.place === 'mine' ? 'mine_bank' : 'dungeon_bank', gems: run.banked.gold + run.banked.gems, materials, notFound: broughtBack, addFurniture: furniture, note: `${run.place === 'mine' ? 'mine visit' : 'dungeon run'} ${run.status}` },
      at,
    ) ?? state;
  const player = addXp(banked.player, run.xpGained);
  // The Book (step 9e): the enemies met and killed count even after death, like xp.
  let seen = player.seen;
  for (const type of run.met) seen = addSeen(seen, enemyKey(type), 0, at);
  for (const [type, n] of Object.entries(run.kills)) seen = addSeen(seen, enemyKey(type), n ?? 0, at);
  return grantEarnedHats({ ...banked, player: { ...player, seen, potions: player.potions + run.player.potions } });
}
