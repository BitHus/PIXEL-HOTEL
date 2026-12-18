// F5-10 OLD-HAND START (ROADMAP FH-S; TR's top start complaint): a NEW save on a device that already played may skip the staged
// first hour: every place and side feature opens at once (Player.staged false) and Player.oldHand remembers that it was this choice,
// so the Settings undo can stage the save again. A real older save (no staged field, no oldHand) is never staged by the undo.
// Pure, nothing in the wallet, bag or ledger moves. Optional field, no SAVE bump. The guide skip is device storage (client).
import type { GameState } from './gameState.ts';

/** True while the old-hand start can still be offered: a staged save (the staged first hour is running). */
export function oldHandOffer(state: GameState): boolean {
  return state.player.staged === true && state.player.oldHand !== true;
}

/** Opens everything (staged off) and marks the save as an old hand; null when the save is not staged. */
export function startOldHand(state: GameState): GameState | null {
  if (!oldHandOffer(state)) return null;
  return { ...state, player: { ...state.player, staged: false, oldHand: true } };
}

/** The Settings undo: stages the save again (only one that chose the old-hand start); null otherwise. */
export function undoOldHand(state: GameState): GameState | null {
  if (state.player.oldHand !== true) return null;
  const { oldHand: _gone, ...player } = state.player;
  return { ...state, player: { ...player, staged: true } };
}
