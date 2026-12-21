// TOOLS 21 DEC (vault 03 Ontwerp 'Toolsysteem, spec' R1-R4): fishing, chopping a tree and starting a mine visit need the tool in its slot.
// The first tier of each (basic_rod, basic_axe, basic_pickaxe; forge.json, no bars) is taken once with one tap through the forge
// (forge.ts forgePiece). Blocks still break by fist (R3). Saves from before the release get the basic tiers on load (grantLegacyTools).
// Pure: no clock, no rng.

import { TOOLS_RELEASE_AT, TOOLS_REQUIRED } from './config/tools.ts';
import type { GameState } from './gameState.ts';
import { ownedPiece } from './gear.ts';
import type { GearId } from './types.ts';

/** The slots an action needs a tool in. */
export type NeededTool = 'rod' | 'axe' | 'pickaxe';

export const NEEDED_TOOLS: readonly NeededTool[] = ['rod', 'axe', 'pickaxe'];

/** The free first tier of each needed slot. */
export const BASIC_TOOL: Readonly<Record<NeededTool, GearId>> = { rod: 'basic_rod', axe: 'basic_axe', pickaxe: 'basic_pickaxe' };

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

/** The gear with every empty needed slot filled by its basic tier (the same array when nothing is missing). */
export function withBasicTools(gear: readonly GearId[]): GearId[] {
  const missing = NEEDED_TOOLS.filter((s) => ownedPiece(gear, s) === null).map((s) => BASIC_TOOL[s]);
  return missing.length === 0 ? (gear as GearId[]) : [...gear, ...missing];
}

/**
 * A save from before the tools release (`savedAt` before TOOLS_RELEASE_AT, or unknown) keeps fishing, chopping and mining: every empty
 * rod, axe and pickaxe slot gets its basic tier. A made character only; a better piece already owned stays. Running it twice changes
 * nothing. A save written after the release is returned as it is, and so is a save STARTED with the tools (Player.toolsInPlay, set by
 * createNewPlayer; tester 21 Dec: a brand-new player got all three after a reload): that player takes the tools in play.
 */
export function grantLegacyTools(state: GameState, savedAt: number | undefined, releaseAt: number = TOOLS_RELEASE_AT): GameState {
  if (!state.playerCreated || state.player.toolsInPlay) return state;
  if (typeof savedAt === 'number' && savedAt >= releaseAt) return state;
  const gear = state.player.gear ?? [];
  const next = withBasicTools(gear);
  return next === gear ? state : { ...state, player: { ...state.player, gear: next } };
}

/** The state with every empty needed slot filled by its basic tier (tests, simulations and the legacy grant). */
export function giveBasicTools(state: GameState): GameState {
  const gear = state.player.gear ?? [];
  const next = withBasicTools(gear);
  return next === gear ? state : { ...state, player: { ...state.player, gear: next } };
}
