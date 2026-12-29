// ROD UPGRADES FROM YOUR CATCHES (F-A; config/rodUpgrades.ts, data shared/data/rodUpgrades.json, NOTES ROD UPGRADES).
// A forged rod (copper-reel, mithril) takes FITTINGS at the Forge: bars + 3 to 5 caught fish of one kind + one fished-up thing go
// (ledger reason 'forge'), the fitting's id joins Player.gear (no new field, no SAVE bump). A fitting works only while its rod is
// the rod you own (forging the mithril rod leaves the copper fittings inert). Each fitting has ONE effect the reel already reads:
// strikeMs (the bite window, FishSession.strikeBonusMs), boxBonus (the catch box) or gravityScale (the box falls slower). None
// touches the rank odds, so a catch pays the same gems as before. Fish are used up as materials, never sold. Pure: time passed in.

import data from '../data/rodUpgrades.json';
import { ROD_UPGRADES_ENABLED } from './config/rodUpgrades.ts';
import type { GameState } from './gameState.ts';
import { getPiece, ownedRod } from './gear.ts';
import { applyChange } from './ledger.ts';
import type { BarId, FishId, GearId, MaterialId, RodUpgradeId, ThingId } from './types.ts';

export interface RodUpgradeEffect {
  /** ms added to the bite window (the bobber stays under longer). */
  strikeMs?: number;
  /** Bar units added to the catch box. */
  boxBonus?: number;
  /** Multiplies how hard the box falls (below 1 = a steadier drag). */
  gravityScale?: number;
}

export interface RodUpgrade {
  id: RodUpgradeId;
  name: string;
  /** The rod it fits (it must be the rod you own). */
  rod: GearId;
  bars: Partial<Record<BarId, number>>;
  /** Caught fish it uses up: ONE kind, 3 to 5. */
  fish: Partial<Record<FishId, number>>;
  /** One fished-up thing it uses up. */
  thing: ThingId;
  effect: RodUpgradeEffect;
}

export const ROD_UPGRADES = data as RodUpgrade[];

export function isRodUpgradeId(id: string): id is RodUpgradeId {
  return ROD_UPGRADES.some((u) => u.id === id);
}

export function getRodUpgrade(id: string): RodUpgrade | null {
  return ROD_UPGRADES.find((u) => u.id === id) ?? null;
}

/** The fishmonger's rods take the mithril rod's fittings: what you fitted moves along to the better rod. */
const fittingRod = (rod: GearId): GearId => (getPiece(rod).trade ? 'mithril_rod' : rod);

/** The fittings made for a rod, in data order. */
export function rodUpgradesFor(rod: GearId): RodUpgrade[] {
  return ROD_UPGRADES.filter((u) => u.rod === fittingRod(rod));
}

/** Everything one fitting uses up, as one materials list (each count positive). */
export function rodUpgradeCost(u: RodUpgrade): Partial<Record<MaterialId, number>> {
  const out: Partial<Record<MaterialId, number>> = {};
  for (const [id, n] of [...Object.entries(u.bars), ...Object.entries(u.fish), [u.thing, 1] as const]) {
    out[id as MaterialId] = (out[id as MaterialId] ?? 0) + (n ?? 0);
  }
  return out;
}

/** The fittings that work now: owned AND made for the rod you own (none while ROD_UPGRADES_ENABLED is off). */
export function activeRodUpgrades(gear: readonly string[], enabled: boolean = ROD_UPGRADES_ENABLED): RodUpgrade[] {
  if (!enabled) return [];
  const rod = ownedRod(gear as GearId[]);
  if (!rod) return [];
  return ROD_UPGRADES.filter((u) => u.rod === fittingRod(rod.id) && gear.includes(u.id));
}

/** The summed effect of the working fittings (no fitting = strikeMs 0, boxBonus 0, gravityScale 1). */
export function rodBoost(gear: readonly string[], enabled: boolean = ROD_UPGRADES_ENABLED): Required<RodUpgradeEffect> {
  const out = { strikeMs: 0, boxBonus: 0, gravityScale: 1 };
  for (const u of activeRodUpgrades(gear, enabled)) {
    out.strikeMs += u.effect.strikeMs ?? 0;
    out.boxBonus += u.effect.boxBonus ?? 0;
    out.gravityScale *= u.effect.gravityScale ?? 1;
  }
  return out;
}

/** Why a fitting cannot be made now, or null when it can. */
export type RodUpgradeProblem = 'off' | 'unknown' | 'no_rod' | 'owned' | 'missing';

export function rodUpgradeProblem(state: GameState, id: string, enabled: boolean = ROD_UPGRADES_ENABLED): RodUpgradeProblem | null {
  if (!enabled) return 'off';
  const u = getRodUpgrade(id);
  if (!u) return 'unknown';
  const gear = state.player.gear;
  if (gear.includes(u.id)) return 'owned';
  if (ownedRod(gear)?.id !== u.rod) return 'no_rod';
  const m = state.player.materials;
  return Object.entries(rodUpgradeCost(u)).every(([k, n]) => (m[k as MaterialId] ?? 0) >= (n ?? 0)) ? null : 'missing';
}

/** Fits a fitting to the rod you own: the bars, fish and thing go through the ledger, the id joins Player.gear. Null if it cannot. */
export function applyRodUpgrade(state: GameState, id: string, at: number, enabled: boolean = ROD_UPGRADES_ENABLED): GameState | null {
  if (rodUpgradeProblem(state, id, enabled) !== null) return null;
  const u = getRodUpgrade(id)!;
  const used = Object.fromEntries(Object.entries(rodUpgradeCost(u)).map(([k, n]) => [k, -(n ?? 0)]));
  const paid = applyChange(state, { reason: 'forge', materials: used, note: `rod upgrade ${u.id}` }, at);
  if (!paid) return null;
  return { ...paid, player: { ...paid.player, gear: [...paid.player.gear, u.id] } };
}
