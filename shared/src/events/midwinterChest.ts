// THE EVENT CHEST (owner 27 Dec 2026: pouches and chests belong to the mine, fishing, the crypt and EVENTS). Once your three Midwinter tasks
// are done ONE gold chest of the surprise ladder stands beside the Midwinter stall on the castle square: once an event, no luck in getting it.
// It waits until you open it, also after the event and into the next year's. Pays through the ledger (surpriseGrant.ts). Pure: rng and time come in.
import type { GameState } from '../gameState.ts';
import { getSurpriseSource } from '../surprise.ts';
import { grantSurprise, type GrantedSurprise } from '../surpriseGrant.ts';
import type { Rng } from '../types.ts';
import { midwinterOf, midwinterView, withMidwinter } from './midwinter.ts';

/** Opens the chest: null = the tasks are not done, it was opened already, or it is switched off. */
export function openMidwinterChest(state: GameState, rng: Rng, at: number): { state: GameState; opened: GrantedSurprise } | null {
  if (midwinterView(state, at).chest !== 'waits') return null;
  const p = midwinterOf(state, at);
  // An earlier year's unopened chest goes first.
  const marked = withMidwinter(state, p.owed?.chests.length ? { ...p, owed: { ...p.owed, chests: p.owed.chests.slice(1) } } : { ...p, chest: true });
  return grantSurprise(marked, { source: 'event_chest', tier: getSurpriseSource('event_chest').fixedTier! }, rng, at);
}
