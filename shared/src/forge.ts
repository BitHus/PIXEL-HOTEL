// The forge (brief section 10c, step 9c; the Workshop's Forge tab). Data in shared/data/forge.json.
// - Smelting: FORGE.orePerBar ore of a kind + a small gold fee -> 1 bar (ledger reason 'smelt').
// - Upgrades: a weapon, armor or pickaxe piece made from bars. Each needs the piece before it in its
//   slot (the first tier needs an empty slot) and replaces it; gear stays forever (ledger 'forge').
// Pure: the time is passed in.

import forgeData from '../data/forge.json';
import { HOE_ENABLED } from './config/sweep.ts';
import { WATERING_ENABLED } from './config/farmCare.ts';
import type { GameState } from './gameState.ts';
import { GEAR_PIECES, ownedPiece, type GearPiece, type ToolSlot } from './gear.ts';
import { applyChange } from './ledger.ts';
import type { BarId, GearId, MaterialId, OreId } from './types.ts';

export interface SmeltRecipe {
  bar: BarId;
  ore: OreId;
  fee: number;
}

export const FORGE = forgeData as { orePerBar: number; smelting: SmeltRecipe[] };

export function smeltRecipe(bar: BarId): SmeltRecipe {
  const r = FORGE.smelting.find((x) => x.bar === bar);
  if (!r) throw new Error(`unknown bar ${bar}`);
  return r;
}

/** Smelts one bar: ore and the fee go, the bar comes. Null without the ore or the gold. */
export function smelt(state: GameState, bar: BarId, at: number): GameState | null {
  const r = FORGE.smelting.find((x) => x.bar === bar);
  if (!r) return null;
  return applyChange(state, { reason: 'smelt', gems: -r.fee, materials: { [r.ore]: -FORGE.orePerBar, [r.bar]: 1 }, note: `smelted ${bar}` }, at);
}

/** The next piece the player can make in a slot of this piece's kind: needs = what they have now. */
export function nextPiece(gear: readonly GearId[], slot: ToolSlot): GearPiece | null {
  const have = ownedPiece(gear, slot)?.id ?? null;
  return GEAR_PIECES.find((g) => g.slot === slot && g.needs === have && !g.trade) ?? null;
}

/** The next piece in a slot that costs bars: a free first tier (taken with one tap) is stepped over, so a goal or hint never aims at it. */
export function nextPaidPiece(gear: readonly GearId[], slot: ToolSlot): GearPiece | null {
  const next = nextPiece(gear, slot);
  if (!next || Object.keys(next.bars).length > 0) return next;
  return GEAR_PIECES.find((g) => g.needs === next.id && !g.trade) ?? null;
}

/** True if the piece is the next one in its slot and the player has the bars (FV7: the can only while `watering` is on). */
export function canForge(state: GameState, id: GearId, watering: boolean = WATERING_ENABLED): boolean {
  const piece = nextPiece(state.player.gear, GEAR_PIECES.find((g) => g.id === id)?.slot ?? 'weapon');
  if (!piece || piece.id !== id) return false;
  if (!forgeSlotOpen(piece.slot, watering)) return false; // owner 3 Dec: no multi-cell tools; the wide hoe is not made while off
  return Object.entries(piece.bars).every(([b, n]) => (state.player.materials[b as MaterialId] ?? 0) >= (n ?? 0));
}

/** GP3-5: a forge slot is offered (the wide hoe slot only while HOE_ENABLED; FV7 the watering can slot only while watering is on). */
export function forgeSlotOpen(slot: ToolSlot, watering: boolean = WATERING_ENABLED): boolean {
  if (slot === 'can') return watering;
  return slot !== 'hoe' || HOE_ENABLED;
}

/** Makes a piece at the forge: the bars go, the piece replaces the one before it. Null if it cannot. */
export function forgePiece(state: GameState, id: GearId, at: number, watering: boolean = WATERING_ENABLED): GameState | null {
  if (!canForge(state, id, watering)) return null;
  const piece = GEAR_PIECES.find((g) => g.id === id)!;
  const used = Object.fromEntries(Object.entries(piece.bars).map(([b, n]) => [b, -(n ?? 0)]));
  const paid = applyChange(state, { reason: 'forge', materials: used, note: `forged ${id}` }, at);
  if (!paid) return null;
  const gear = [...paid.player.gear.filter((g) => g !== piece.needs), id];
  return { ...paid, player: { ...paid.player, gear } };
}
