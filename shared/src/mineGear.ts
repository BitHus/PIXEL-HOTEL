// M-E MINE GEAR: CRAFTED CLOTHES THAT CHANGE MINE PLAY (config/mineGear.ts, data shared/data/mineGear.json, NOTES M-E MINE GEAR).
// Three clothing pieces made at the Forge: a bar plus 3 to 10 mine finds go through the ledger (reason 'forge') and ONE wardrobe copy
// comes in (addClothing, EI-R1: a counted item like every piece; a second craft is a spare). WORN on a mine visit each has ONE small
// effect: the Glowcap helm lets rare blocks glint one block farther, the Padded mine coat takes 1 off a cave-in or gas burst (never
// below 1), the Surefoot boots keep a cracking floor up a little longer. Crafted only (pack false, no tailor), never a gem or gold,
// no multiplier on any amount. Pure: time passed in.

import data from '../data/mineGear.json';
import { getClothing } from './clothing.ts';
import { MINE_GEAR_ENABLED } from './config/mineGear.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import type { BarId, MaterialId } from './types.ts';

export type MineGearId = 'glowcap_helm' | 'padded_mine_coat' | 'surefoot_boots';

export interface MineGearEffect {
  /** Blocks added to the rare-block glint radius (the 'glintBlocks' sight). */
  glintPlus?: number;
  /** Damage taken off a cave-in or a gas burst (the hit never goes below 1). */
  hazardLess?: number;
  /** ms added to a cave-in crack's tell before it falls. */
  tellMs?: number;
}

export interface MineGear {
  /** A clothing id (clothing.json, source 'forge'). */
  id: MineGearId;
  bars: Partial<Record<BarId, number>>;
  /** Mine finds it uses up: 3 to 10 in all. */
  finds: Partial<Record<MaterialId, number>>;
  effect: MineGearEffect;
}

export const MINE_GEAR = data as MineGear[];

/** The run's copy of the worn effects (RunPlayer.mineWear). */
export type MineWear = Required<MineGearEffect>;

export function isMineGearId(id: string): id is MineGearId {
  return MINE_GEAR.some((g) => g.id === id);
}

export function getMineGear(id: string): MineGear | null {
  return MINE_GEAR.find((g) => g.id === id) ?? null;
}

/** The piece's display name (its clothing row). */
export function mineGearName(g: MineGear): string {
  return getClothing(g.id)?.name ?? g.id;
}

/** Everything one piece uses up, as one materials list (each count positive). */
export function mineGearCost(g: MineGear): Partial<Record<MaterialId, number>> {
  const out: Partial<Record<MaterialId, number>> = {};
  for (const [id, n] of [...Object.entries(g.bars), ...Object.entries(g.finds)]) out[id as MaterialId] = (out[id as MaterialId] ?? 0) + (n ?? 0);
  return out;
}

/** The summed effect of the pieces WORN (clothing ids from wardrobe.ts wornClothing), or undefined when none is worn or the switch is off. */
export function mineWearOf(worn: readonly string[], enabled: boolean = MINE_GEAR_ENABLED): MineWear | undefined {
  if (!enabled) return undefined;
  const out: MineWear = { glintPlus: 0, hazardLess: 0, tellMs: 0 };
  let any = false;
  for (const g of MINE_GEAR) {
    if (!worn.includes(g.id)) continue;
    any = true;
    out.glintPlus += g.effect.glintPlus ?? 0;
    out.hazardLess += g.effect.hazardLess ?? 0;
    out.tellMs += g.effect.tellMs ?? 0;
  }
  return any ? out : undefined;
}

/** A cave-in or gas hit after the worn coat (never below 1; a 0 stays 0). */
export function wornHazardDamage(damage: number, wear?: MineWear): number {
  if (damage <= 0 || !wear?.hazardLess) return damage;
  return Math.max(1, damage - wear.hazardLess);
}

/** Why a piece cannot be made now, or null when it can. */
export type MineGearProblem = 'off' | 'unknown' | 'missing';

export function mineGearProblem(state: GameState, id: string, enabled: boolean = MINE_GEAR_ENABLED): MineGearProblem | null {
  if (!enabled) return 'off';
  const g = getMineGear(id);
  if (!g) return 'unknown';
  const m = state.player.materials;
  return Object.entries(mineGearCost(g)).every(([k, n]) => (m[k as MaterialId] ?? 0) >= (n ?? 0)) ? null : 'missing';
}

/** Makes one piece: the bar and finds go through the ledger (reason 'forge') together with ONE wardrobe copy. Null if it cannot. */
export function applyMineGear(state: GameState, id: string, at: number, enabled: boolean = MINE_GEAR_ENABLED): GameState | null {
  if (mineGearProblem(state, id, enabled) !== null) return null;
  const g = getMineGear(id)!;
  const used = Object.fromEntries(Object.entries(mineGearCost(g)).map(([k, n]) => [k, -(n ?? 0)]));
  return applyChange(state, { reason: 'forge', materials: used, addClothing: [g.id], note: `mine gear ${g.id}` }, at);
}
