// TOOLS 21 DEC (vault 03 Ontwerp 'Toolsysteem, spec' R1-R4): fishing, chopping a tree and starting a mine visit need the tool in its slot.
// The first tier of each (basic_rod, basic_axe, basic_pickaxe; forge.json, no bars) is taken once with one tap through the forge
// (forge.ts forgePiece). Blocks still break by fist (R3). Older saves got the basic tiers in the 71 -> 72 migration (migrateEquipped).
// SAVE 72: the crypt has its own free first tier (basic_sword), and with HAND_REQUIRED on the tool must also be IN THE HAND (toolProblem).
// Pure: no clock, no rng.

import { HAND_REQUIRED, TOOLS_REQUIRED } from './config/tools.ts';
import { cleanEquipped, handOf, newEquipped } from './equipped.ts';
import type { GameState } from './gameState.ts';
import { ownedPiece } from './gear.ts';
import type { GearId, HandSlot, Player } from './types.ts';

/** The slots an action needs a tool in. */
export type NeededTool = 'rod' | 'axe' | 'pickaxe' | 'weapon' | 'net';

/** The slots an old save got filled (not the insect net: that is taken in the mine, at the first insect). */
export const NEEDED_TOOLS: readonly NeededTool[] = ['rod', 'axe', 'pickaxe', 'weapon'];

/** The free first tier of each needed slot. */
export const BASIC_TOOL: Readonly<Record<NeededTool, GearId>> = { rod: 'basic_rod', axe: 'basic_axe', pickaxe: 'basic_pickaxe', weapon: 'basic_sword', net: 'basic_net' };

/** True for a basic tier id (it proves nothing about the workshop: staging.ts). */
export function isBasicTool(id: string): boolean {
  return (Object.values(BASIC_TOOL) as string[]).includes(id);
}

/** True when the action that needs `slot` may run: a piece in that slot, or the kill switch off. */
export function hasTool(gear: readonly string[] | undefined, slot: NeededTool, enabled: boolean = TOOLS_REQUIRED): boolean {
  if (!enabled) return true;
  return ownedPiece((gear ?? []) as GearId[], slot) !== null;
}

/** The slot an action is missing, or null when it may run (the client asks this before it calls, the rule refuses the same way). */
export function toolNeed(gear: readonly string[] | undefined, slot: NeededTool, enabled: boolean = TOOLS_REQUIRED): NeededTool | null {
  return hasTool(gear, slot, enabled) ? null : slot;
}

/**
 * Why an action that needs the tool of `slot` may not run, or null when it may. 'missing' = the player has none (offer the free one),
 * 'not_held' = it is in the bag (offer 'Hold rod'). With the hand rule off only owning counts, and the crypt asks for nothing (a fist
 * and the starting sword hit the same 4 to 6). Every rule and the client ask THIS, so they never disagree.
 */
export function toolProblem(p: Pick<Player, 'gear' | 'equipped'>, slot: NeededTool, hand: boolean = HAND_REQUIRED, tools: boolean = TOOLS_REQUIRED): 'missing' | 'not_held' | null {
  if (!hand && slot === 'weapon') return null;
  if (!hasTool(p.gear, slot, tools)) return 'missing';
  return hand && tools && handOf(p) !== slot ? 'not_held' : null;
}

/** The gear with every empty needed slot filled by its basic tier (the same array when nothing is missing). */
export function withBasicTools(gear: readonly GearId[]): GearId[] {
  const missing = NEEDED_TOOLS.filter((s) => ownedPiece(gear, s) === null).map((s) => BASIC_TOOL[s]);
  return missing.length === 0 ? (gear as GearId[]) : [...gear, ...missing];
}

/**
 * MIGRATION 71 -> 72: Player.equipped, and nobody is ever locked out. A made character always has a sword; a character from before the
 * tools (no Player.toolsInPlay) also gets every empty rod, axe and pickaxe slot filled. A character that started with the tools takes those
 * on the spot, as before. Owned armor stays on (the same protection) and is not drawn, so no outfit changes. Nothing is taken away, a
 * better piece stays, and running it twice changes nothing.
 */
export function migrateEquipped(state: GameState): GameState {
  const p = state.player;
  const had = (p as Partial<Player>).equipped;
  const equipped = had === undefined ? newEquipped(false) : cleanEquipped(had);
  let gear: GearId[] = Array.isArray(p.gear) ? p.gear : [];
  if (state.playerCreated) {
    if (!p.toolsInPlay) gear = withBasicTools(gear);
    else if (ownedPiece(gear, 'weapon') === null) gear = [...gear, BASIC_TOOL.weapon];
  }
  return { ...state, player: { ...p, gear, equipped } };
}

/** MIGRATION 85 -> 86 (THE CALM MINE): whoever already dug in the mine has the insect net at once (it is free anyway); nothing else changes. */
export function migrateNet(state: GameState): GameState {
  const p = state.player;
  if (!Array.isArray(p.gear) || p.gear.includes('basic_net') || !(p.mineVisits > 0)) return state;
  return { ...state, player: { ...p, gear: [...p.gear, 'basic_net'] } };
}

/** The state with every empty needed slot filled by its basic tier, and `hand` in the hand (tests, bots and simulations). */
export function giveBasicTools(state: GameState, hand?: HandSlot | null): GameState {
  const gear = state.player.gear ?? [];
  const next = withBasicTools(gear);
  if (next === gear && hand === undefined) return state;
  const equipped = hand === undefined ? state.player.equipped : { ...cleanEquipped(state.player.equipped), hand };
  return { ...state, player: { ...state.player, gear: next, equipped } };
}
