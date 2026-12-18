// Hats (step 9g-1): buying a catalog hat. Other hats come from events (Book rewards today; the rest are wired by their own events).
// Pure: the clock is passed in; gold goes through the ledger (reason 'catalog').

import { applyChange } from './ledger.ts';
import { hatCatalogPrice, getClothing } from './clothing.ts';
import { FISH_TYPES } from './fish.ts';
import type { GameState } from './gameState.ts';
import { enemyKey, FELLED_KEY, isSeen, recordFelled, seenCount } from './seen.ts';
import clawPrizeData from '../data/clawPrizes.json';
import type { Player } from './types.ts';
import { clothingCount } from './wardrobe.ts';

/**
 * Buys ONE copy of a catalog hat for baseValue * 3 (AU-6, owner L18 EVERYTHING IS AN ITEM): hats are counted wardrobe copies like
 * the tailor's clothes (EI-R1), so a second buy adds a spare to trade later. Null = not sold or not enough coins.
 */
export function buyHat(state: GameState, id: string, at: number): GameState | null {
  const price = hatCatalogPrice(id);
  if (price === null || !getClothing(id)) return null;
  return applyChange(state, { reason: 'catalog', gems: -price, addClothing: [id], note: `hat ${id}` }, at);
}

/** Skeleton kills that earn the skull cap (the loot-table style drop, made certain so no luck is needed). */
export const SKULL_CAP_KILLS = 5;
/** Mine visits that earn the miner lamp cap. */
export const MINER_CAP_VISITS = 10;
/** MI-3: different kinds of fish caught (Book) that earn the landing net (OWNER OPEN). */
export const LANDING_NET_KINDS = 8;
/** MI-3: Bone King kills that earn the ember torch (the first one gives the knight helm; OWNER OPEN). */
export const EMBER_TORCH_KINGS = 3;
/** MI-6: fish caught in all (every catch of a fish kind in the Book counts) that earn the fish basket (OWNER OPEN). */
export const FISH_BASKET_CATCHES = 15;
/** MI-6: mine visits that earn the ore hod (the miner lamp cap comes at MINER_CAP_VISITS; OWNER OPEN). */
export const ORE_HOD_VISITS = 25;
/** MI-6: mimics (the golden chests that bite) killed that earn the buckler (OWNER OPEN). */
export const BUCKLER_MIMICS = 3;
/** MI-6: Bone King kills that earn the dusk wings (1 = knight helm, 3 = ember torch; OWNER OPEN). */
export const DUSK_WINGS_KINGS = 5;
/** MI-10 Woodsman: trees felled (lakeside + land, Player.seen FELLED_KEY) that earn the woodsman's cap and the hatchet (OWNER OPEN). */
export const WOODSMAN_CAP_TREES = 15;
export const HATCHET_TREES = 50;
/** MI-10 Greenfinger: different splice recipes found (Player.splicesFound) that earn the leaf jerkin and the vine wrap (OWNER OPEN). */
export const LEAF_JERKIN_SPLICES = 10;
export const VINE_WRAP_SPLICES = 25;
/** EI-A3 piece 20: Bone King kills that earn the knight pauldrons (1 helm, 2 pauldrons, 3 torch, 5 wings; OWNER OPEN). */
export const PAULDRONS_KINGS = 2;
/** EI-A3 piece 24: different tavern claw prizes found (Book) that earn the jester cap (the special pile opens at 8; OWNER OPEN). */
export const JESTER_CAP_CLAW_FINDS = 12;
const CLAW_PRIZE_IDS: readonly string[] = (clawPrizeData as { prizes: { id: string }[] }).prizes.map((p) => p.id);

/**
 * The event hats the player has earned from what the game already remembers (Player.seen, mineVisits), owned or not:
 * fisher_hat (a rare or better fish caught), skull_cap (SKULL_CAP_KILLS skeletons killed), knight_helm (the Bone King killed),
 * sunken_crown_hat (the sunken crown caught), miner_lamp_cap (the MINER_CAP_VISITS-th mine visit). flower_crown comes from a splice
 * seed (farm.ts harvest) and the Book hats from claimBookReward.
 */
export function earnedHats(p: Pick<Player, 'seen' | 'mineVisits'> & { splicesFound?: readonly string[] }): string[] {
  const out: string[] = [];
  if (FISH_TYPES.some((f) => f.rank !== 'common' && isSeen(p.seen, f.id))) out.push('fisher_hat');
  if (seenCount(p.seen, enemyKey('skeleton')) >= SKULL_CAP_KILLS) out.push('skull_cap');
  if (seenCount(p.seen, enemyKey('bone_king')) >= 1) out.push('knight_helm');
  if (isSeen(p.seen, 'sunken_crown')) out.push('sunken_crown_hat');
  if (p.mineVisits >= MINER_CAP_VISITS) out.push('miner_lamp_cap');
  // MI-3: two hand pieces are deeds too (same once-per-account grant, reason 'deed')
  if (FISH_TYPES.filter((f) => isSeen(p.seen, f.id)).length >= LANDING_NET_KINDS) out.push('landing_net');
  if (seenCount(p.seen, enemyKey('bone_king')) >= EMBER_TORCH_KINGS) out.push('ember_torch');
  // MI-6: four back pieces are deeds too
  if (FISH_TYPES.reduce((n, f) => n + seenCount(p.seen, f.id), 0) >= FISH_BASKET_CATCHES) out.push('fish_basket');
  if (p.mineVisits >= ORE_HOD_VISITS) out.push('ore_hod');
  if (seenCount(p.seen, enemyKey('mimic')) >= BUCKLER_MIMICS) out.push('buckler');
  if (seenCount(p.seen, enemyKey('bone_king')) >= DUSK_WINGS_KINGS) out.push('dusk_wings');
  // MI-10 + EI-A3 (18 Dec): the woodsman, greenfinger, crypt knight and claw deeds
  const felled = seenCount(p.seen, FELLED_KEY);
  if (felled >= WOODSMAN_CAP_TREES) out.push('woodsman_cap');
  if (felled >= HATCHET_TREES) out.push('hatchet');
  const splices = p.splicesFound?.length ?? 0;
  if (splices >= LEAF_JERKIN_SPLICES) out.push('leaf_jerkin');
  if (splices >= VINE_WRAP_SPLICES) out.push('vine_wrap');
  if (seenCount(p.seen, enemyKey('bone_king')) >= PAULDRONS_KINGS) out.push('pauldrons');
  if (CLAW_PRIZE_IDS.filter((id) => isSeen(p.seen, id)).length >= JESTER_CAP_CLAW_FINDS) out.push('jester_cap');
  return out;
}

/**
 * Gives every earned hat the player holds no copy of (EI-R1: one copy each, through the ledger, reason 'deed'); the same state
 * when there is nothing new. A deed hat is earned ONCE per account: a hat that was ever given (any 'deed' ledger line, or it is in
 * the Book) is not given again after it was traded away.
 */
export function grantEarnedHats(state: GameState, at: number): GameState {
  const fresh = earnedHats(state.player).filter((id) => clothingCount(state.player, id) === 0 && !isSeen(state.player.seen, id));
  if (fresh.length === 0) return state;
  return applyChange(state, { reason: 'deed', addClothing: fresh, note: `deed ${fresh.join(',')}` }, at) ?? state;
}

/** MI-10 Woodsman: one tree felled (lakeside chop or the land's chopRealmTree): count it in Player.seen and hand out a deed it earned. */
export function recordTreeFelled(state: GameState, at: number): GameState {
  return grantEarnedHats({ ...state, player: { ...state.player, seen: recordFelled(state.player.seen, at) } }, at);
}
