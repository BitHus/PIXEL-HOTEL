// A run in the player's game (brief sections 9 and 10): startRun pays the dungeon key (free when
// the player has less than DUNGEON_KEY_COST gold) and takes the potions along; finishRun banks what
// the run kept (gold, materials and furniture through the ledger, reason 'dungeon_bank'), adds the
// xp (kept even after death) and gives back the potions not drunk.
// Step 9b: the lunch box. startRun takes up to LUNCH_BOX_MAX food items out of the bag (ledger
// 'lunch_box'); finishRun gives back the food not eaten (after death the box is lost: step.ts empties it).

import { addSeen, elderKey, enemyKey } from '../seen.ts';
import { CRYPT_LIFE_ENABLED, CRYPT_VARIETY_ENABLED, DUOS_ENABLED, ELDER_ENABLED, FIGHT2_ENABLED, FOE_MOVES_ENABLED, FLOOR_MOOD_RULES_ENABLED, RUNE_GATE_ENABLED, RUNE_GATE_ONE_FLOOR, DIG_DEPTH_MAX, DUNGEON_KEY_COST, MINE_CAVES_ENABLED, MINE_LIFT_DEPTHS, MINE_UNLOCK_LEVEL, MORE_MOBS_CRYPT_ENABLED, LIBRARY_FOES_ENABLED, MINE_CALM_ENABLED, MORE_MOBS_MINE_ENABLED, WATCHER_ENABLED } from '../config.ts';
import { isFoodId } from '../materials.ts';
import type { GameState } from '../gameState.ts';
import { addXp } from '../levels.ts';
import { hasFindsToOpen } from '../closedFinds.ts';
import { isCryptFloorChest } from '../plainChests.ts';
import { applyChange } from '../ledger.ts';
import { grantEarnedHats } from '../hats.ts';
import type { FoodId, MaterialId } from '../types.ts';
import { bonusesOf, lunchBoxMaxOf } from '../skillRules.ts';
import { newCaveRun, newDigRun, newRun, type DungeonRoundId, type DungeonRun } from './run.ts';
import { leaveNow } from './step.ts';
import { seamAt } from './mineSeam.ts';
import { cryptTierOpen, payCryptTier } from './cryptTiers.ts';
import { toolProblem } from '../toolNeed.ts';
import { activeGear, workingClothing } from '../equipped.ts';
import { surpriseOn } from '../surprise.ts';
import { firstSurprisePending } from '../surpriseGrant.ts';

/**
 * The crypt key: 'pay', 'free' for a player who cannot pay it, or 'open_first': too few gems, but with closed finds in the bag that can hold the
 * gems. Leaving those shut must not keep the crypt free; once they are open the answer is 'pay' or 'free', so nobody is ever locked out.
 */
export function cryptKey(state: Pick<GameState, 'player' | 'run'>): 'pay' | 'free' | 'open_first' {
  if (state.player.wallet.gems >= DUNGEON_KEY_COST) return 'pay';
  return hasFindsToOpen(state) ? 'open_first' : 'free';
}

/** True if the next run is free (the player cannot pay the key, and has nothing closed that could). */
export function runIsFree(state: GameState): boolean {
  return cryptKey(state) === 'free';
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

/** Starts a crypt run. Ask cryptKey first: at 'open_first' the door is shut (LocalGameAPI.dungeonStart refuses). */
export function startRun(
  state: GameState,
  seed: number,
  at: number,
  round?: DungeonRoundId,
  lunch: readonly string[] = [],
  /** L7 DODGE ENEMIES: the page's flag (and the 'slower telegraphs' option); missing or false = a run as always. */
  dodge?: boolean | { slow?: boolean },
  /** RT2 TODAY'S CRYPT: the daily run's day and twist (dailyRun.ts startDailyRun passes that day's seed); missing = a random run. */
  daily?: { day: number; twist: string },
  /** 3.2b NEW MONSTERS: the page's ?mobs=1 trial flag; missing or false = a run as always. */
  mobs?: boolean,
  /** CRYPT TIERS: the harder crypt asked for (1 to 5); honoured only while it is open (cryptTiers.ts cryptTierOpen). */
  tier?: number,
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
  const run = newRun({ seed, ...(round ? { round } : {}), xp: p.xp, gear: activeGear(p), potions: p.potions, food, skills: bonusesOf(p), ...(dodge ? { dodge } : {}), ...(daily ? { daily } : {}), ...(mobs ? { mobs } : {}), ...(FIGHT2_ENABLED ? { fight2: true, ...(MORE_MOBS_CRYPT_ENABLED ? { mobs2: true } : {}), ...(DUOS_ENABLED ? { duos: true } : {}), ...(FOE_MOVES_ENABLED ? { foeMoves: true, ...(LIBRARY_FOES_ENABLED ? { library: true } : {}) } : {}), ...(WATCHER_ENABLED ? { watcher: true } : {}) } : {}), ...(CRYPT_VARIETY_ENABLED ? { varied: true } : {}), ...(CRYPT_LIFE_ENABLED ? { life: true, ...(RUNE_GATE_ENABLED ? { runes: true, ...(RUNE_GATE_ONE_FLOOR ? { runeOneFloor: true } : {}) } : {}), ...(FLOOR_MOOD_RULES_ENABLED ? { moodRules: true } : {}), ...(ELDER_ENABLED ? { elders: true, ...(tier !== undefined && cryptTierOpen(p.seen, tier) ? { elderTier: true, tier } : {}) } : {}) } : {}) }); // D2 CRYPT LIFE, C5 RUNE GATE, BIG-CRYPT-1, C-C ELDERS
  return { state: { ...s, player: { ...p, potions: 0 } }, run };
}

/**
 * Starts a mine visit (section 10c; MINE CAVES slice 3: a cave-floor run, the old dig mine only while MINE_CAVES_ENABLED is off): free, the potions go along, the visit counter goes up.
 * Null below MINE_UNLOCK_LEVEL.
 */
/** MINE LIFT (slice 4): the start depths open to this player (1 always; 4 and 7 once reached). The lift is free. */
export function liftDepths(p: { mineDeepest?: number }): number[] {
  const deepest = p.mineDeepest ?? 1;
  return MINE_LIFT_DEPTHS.filter((d) => d === 1 || (MINE_CAVES_ENABLED && d <= deepest));
}

/** MINE LIFT: arriving at a mine depth raises Player.mineDeepest (never lowers it, capped at DIG_DEPTH_MAX). Same state when nothing changes. */
export function noteMineDepth(state: GameState, depth: number): GameState {
  const d = Math.min(DIG_DEPTH_MAX, Math.floor(depth));
  if (!(d > (state.player.mineDeepest ?? 1))) return state;
  return { ...state, player: { ...state.player, mineDeepest: d } };
}

/** Starts a mine visit (free) at `depth` (1, or a lift depth already reached: liftDepths). Null when locked or the depth is not open.
 *  `at` (RT3): the start time; the cave run carries that UTC day's seam (seamAt). Missing = no seam. */
export function startMine(state: GameState, seed: number, depth = 1, at?: number): { state: GameState; run: DungeonRun } | null {
  const p = state.player;
  if (p.level < MINE_UNLOCK_LEVEL) return null;
  if (toolProblem(p, 'pickaxe')) return null; // TOOLS 21 DEC: no pickaxe, no mine visit (toolNeed.ts; the client offers the free one)
  if (!liftDepths(p).includes(depth)) return null;
  const visit = p.mineVisits + 1;
  const opts = { seed, xp: p.xp, gear: activeGear(p), potions: p.potions, skills: bonusesOf(p), worn: workingClothing(p, state.look) }; // M-E: worn mine gear
  const seam = at === undefined ? null : seamAt(at);
  const run = MINE_CAVES_ENABLED ? newCaveRun({ ...opts, depth, seam, critters: MORE_MOBS_MINE_ENABLED, calm: MINE_CALM_ENABLED, ...(surpriseOn('mine_pouch') || surpriseOn('mine_chest') ? { pouches: { first: firstSurprisePending(p, 'mine') } } : {}) }) : newDigRun(opts); // MINE CAVES: on since slice 3 (kill switch)
  return { state: grantEarnedHats({ ...state, player: { ...p, potions: 0, mineVisits: visit } }, at ?? 0), run };
}

/** Banks a finished run ('left' or 'dead'). Null while the run is still going, or when the ledger refuses the loot: keep the run then. */
export function finishRun(state: GameState, run: DungeonRun, at: number): GameState | null {
  if (run.status !== 'left' && run.status !== 'dead') return null;
  const materials: Partial<Record<MaterialId, number>> = {};
  const furniture: string[] = [];
  for (const s of run.banked.slots) {
    if (s.kind === 'material') materials[s.id] = (materials[s.id] ?? 0) + s.qty;
    else furniture.push(s.typeId);
  }
  // The food not eaten comes home (empty after death): not a new find for the Book.
  // THE CALM MINE: every insect netted comes home, also when you were carried out.
  for (const [id, n] of Object.entries(run.bugs ?? {})) materials[id as MaterialId] = (materials[id as MaterialId] ?? 0) + (n ?? 0);
  const broughtBack: Partial<Record<MaterialId, number>> = {};
  for (const id of run.player.food) {
    materials[id] = (materials[id] ?? 0) + 1;
    broughtBack[id] = (broughtBack[id] ?? 0) + 1;
  }
  // A given up run leaves the chests it picked up behind; any other end keeps them (they are in the bag at home already).
  const left: number[] = [];
  if (run.abandoned && run.place === 'crypt' && Array.isArray(run.heldFinds)) {
    const held = new Set(run.heldFinds);
    for (const f of state.player.closedFinds ?? []) {
      if (isCryptFloorChest(f.source) && held.delete(f.id)) left.push(f.id);
    }
  }
  const banked0 =
    applyChange(
      state,
      { reason: run.place === 'mine' ? 'mine_bank' : 'dungeon_bank', gems: run.banked.gold + run.banked.gems, materials, notFound: broughtBack, addFurniture: furniture, ...(left.length > 0 ? { removeFinds: left } : {}), note: `${run.place === 'mine' ? 'mine visit' : 'dungeon run'} ${run.status}` },
      at,
    );
  if (!banked0) return null;
  // MINE LIFT: the depth the visit ended on was reached (also after death).
  const banked = run.place === 'mine' ? noteMineDepth(banked0, run.floor) : banked0;
  const player = addXp(banked.player, run.xpGained);
  // The Book (step 9e): the enemies met and killed count even after death, like xp.
  let seen = player.seen;
  for (const type of run.met) seen = addSeen(seen, enemyKey(type), 0, at);
  for (const [type, n] of Object.entries(run.kills)) seen = addSeen(seen, enemyKey(type), n ?? 0, at);
  // BOOK ELDERS (19 Dec): elders met and felled, by kind (also after death).
  for (const kind of run.elderMet ?? []) seen = addSeen(seen, elderKey(kind), 0, at);
  for (const [kind, n] of Object.entries(run.elderKills ?? {})) seen = addSeen(seen, elderKey(kind), n ?? 0, at);
  return payCryptTier(grantEarnedHats({ ...banked, player: { ...player, seen, potions: player.potions + run.player.potions } }, at), run, at);
}

/** The toast text when an old dig-mine visit was ended on load (retireDigRun). */
export const DIG_RUN_RETIRED_NOTICE = 'Your mine visit was ended; everything you carried is kept.';

/** True for a saved OLD mine run still going: a dig mine (no cave flag) or the rock mine before it (no `dig` at all). The mine is cave
 *  floors now (MINE CAVES slice 3); no screen can show the old ones, and a run left in the save would refuse every new one. */
export function isOldDigRun(run: DungeonRun | null): boolean {
  return run !== null && run.place === 'mine' && run.dig?.cave !== true && (run.status === 'active' || run.status === 'exit_choice');
}

/**
 * MINE CAVES slice 3 (docs/PLAN-MINE-CAVES.md R2): an OLD dig-mine visit in progress in a save ends SAFELY on load, like Rope up: the
 * drops on the floor are swept into the bag, the bag is banked (nothing lost, no half-ore rule), the xp is kept, and the run is gone.
 * Returns the same state when there is nothing to retire. Pure; `at` stamps the ledger entry.
 */
export function retireDigRun(state: GameState, at: number): { state: GameState; retired: boolean } {
  if (!isOldDigRun(state.run)) return { state, retired: false };
  const done = leaveNow(state.run!);
  const banked = finishRun({ ...state, run: null }, done, at);
  return banked ? { state: { ...banked, run: null }, retired: true } : { state, retired: false };
}
