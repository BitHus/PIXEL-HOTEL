// M-C PICK FITTINGS: THE TOOL LADDER FED BY THE MINE (config/pickUpgrades.ts, data shared/data/pickUpgrades.json, NOTES M-C PICK FITTINGS).
// A forged pickaxe takes FITTINGS at the Forge: bars + 3 to 10 mine finds (fossil bone, crystal, the deep band blocks) go through the
// ledger (reason 'forge'), the fitting's id joins Player.gear (no new field, no SAVE bump). Unlike a rod fitting it is made for a
// pickaxe TIER and keeps working on every better pickaxe (the ladder goes up, a fitting is never lost). Each fitting has ONE effect on
// the cave's special rocks: crates and cracked walls need fewer hits (findHitsLess), a geode fewer timed taps (geodeTapsLess), or the
// beat stays open longer after the pickaxe is ready (rhythmLateMs). Still one block per hit, never a gem. Pure: time passed in.

import data from '../data/pickUpgrades.json';
import { PICK_UPGRADES_ENABLED } from './config/pickUpgrades.ts';
import type { GameState } from './gameState.ts';
import { GEAR_PIECES, ownedPickaxe } from './gear.ts';
import { applyChange } from './ledger.ts';
import type { BarId, GearId, MaterialId, PickUpgradeId } from './types.ts';

export interface PickUpgradeEffect {
  /** Hits taken off a buried crate and a cracked vault wall (never below their rock's own hits). */
  findHitsLess?: number;
  /** Timed taps taken off a geode (never below 1). */
  geodeTapsLess?: number;
  /** ms added to the late end of the pick-rhythm beat. */
  rhythmLateMs?: number;
}

export interface PickUpgrade {
  id: PickUpgradeId;
  name: string;
  /** The least pickaxe it fits (it works on this one and every better one). */
  pick: GearId;
  bars: Partial<Record<BarId, number>>;
  /** Mine finds it uses up: 3 to 10 in all. */
  finds: Partial<Record<MaterialId, number>>;
  effect: PickUpgradeEffect;
}

export const PICK_UPGRADES = data as PickUpgrade[];

/** The pickaxes in ladder order (copper, iron, steel). */
const PICK_LADDER: readonly GearId[] = GEAR_PIECES.filter((g) => g.slot === 'pickaxe').map((g) => g.id);

export function isPickUpgradeId(id: string): id is PickUpgradeId {
  return PICK_UPGRADES.some((u) => u.id === id);
}

export function getPickUpgrade(id: string): PickUpgrade | null {
  return PICK_UPGRADES.find((u) => u.id === id) ?? null;
}

/** True when the owned pickaxe is `pick` or better. */
export function pickFits(gear: readonly string[], pick: GearId): boolean {
  const own = ownedPickaxe(gear as GearId[]);
  if (!own) return false;
  return PICK_LADDER.indexOf(own.id) >= PICK_LADDER.indexOf(pick);
}

/** The fittings the owned pickaxe can take (its tier and below), in data order. */
export function pickUpgradesFor(gear: readonly string[]): PickUpgrade[] {
  return PICK_UPGRADES.filter((u) => pickFits(gear, u.pick));
}

/** Everything one fitting uses up, as one materials list (each count positive). */
export function pickUpgradeCost(u: PickUpgrade): Partial<Record<MaterialId, number>> {
  const out: Partial<Record<MaterialId, number>> = {};
  for (const [id, n] of [...Object.entries(u.bars), ...Object.entries(u.finds)]) out[id as MaterialId] = (out[id as MaterialId] ?? 0) + (n ?? 0);
  return out;
}

/** The fittings that work now: owned AND the owned pickaxe is their tier or better (none while PICK_UPGRADES_ENABLED is off). */
export function activePickUpgrades(gear: readonly string[], enabled: boolean = PICK_UPGRADES_ENABLED): PickUpgrade[] {
  if (!enabled) return [];
  return PICK_UPGRADES.filter((u) => gear.includes(u.id) && pickFits(gear, u.pick));
}

/** The summed effect of the working fittings (no fitting = all 0). */
export function pickBoost(gear: readonly string[], enabled: boolean = PICK_UPGRADES_ENABLED): Required<PickUpgradeEffect> {
  const out = { findHitsLess: 0, geodeTapsLess: 0, rhythmLateMs: 0 };
  for (const u of activePickUpgrades(gear, enabled)) {
    out.findHitsLess += u.effect.findHitsLess ?? 0;
    out.geodeTapsLess += u.effect.geodeTapsLess ?? 0;
    out.rhythmLateMs += u.effect.rhythmLateMs ?? 0;
  }
  return out;
}

/** The run's copy of the boost (RunPlayer.pickFit), or undefined when nothing is fitted (old runs and bare pickaxes stay as they were). */
export function pickFitOf(gear: readonly string[], enabled: boolean = PICK_UPGRADES_ENABLED): Required<PickUpgradeEffect> | undefined {
  const b = pickBoost(gear, enabled);
  return b.findHitsLess || b.geodeTapsLess || b.rhythmLateMs ? b : undefined;
}

/** Why a fitting cannot be made now, or null when it can. */
export type PickUpgradeProblem = 'off' | 'unknown' | 'no_pick' | 'owned' | 'missing';

export function pickUpgradeProblem(state: GameState, id: string, enabled: boolean = PICK_UPGRADES_ENABLED): PickUpgradeProblem | null {
  if (!enabled) return 'off';
  const u = getPickUpgrade(id);
  if (!u) return 'unknown';
  const gear = state.player.gear;
  if (gear.includes(u.id)) return 'owned';
  if (!pickFits(gear, u.pick)) return 'no_pick';
  const m = state.player.materials;
  return Object.entries(pickUpgradeCost(u)).every(([k, n]) => (m[k as MaterialId] ?? 0) >= (n ?? 0)) ? null : 'missing';
}

/** Fits a fitting to the owned pickaxe: the bars and finds go through the ledger, the id joins Player.gear. Null if it cannot. */
export function applyPickUpgrade(state: GameState, id: string, at: number, enabled: boolean = PICK_UPGRADES_ENABLED): GameState | null {
  if (pickUpgradeProblem(state, id, enabled) !== null) return null;
  const u = getPickUpgrade(id)!;
  const used = Object.fromEntries(Object.entries(pickUpgradeCost(u)).map(([k, n]) => [k, -(n ?? 0)]));
  const paid = applyChange(state, { reason: 'forge', materials: used, note: `pick upgrade ${u.id}` }, at);
  if (!paid) return null;
  return { ...paid, player: { ...paid.player, gear: [...paid.player.gear, u.id] } };
}
