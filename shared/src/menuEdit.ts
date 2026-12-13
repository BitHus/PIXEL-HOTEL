// The Menu panel's rules (step 9t part C), pure: the On/Off switch and the line that says how to fill an empty menu. The panel only
// shows what these return. NO PRICE SETTING (owner 13 Dec): the price stepper and its hint are gone; every sale is at the default price.

import type { GameState } from './gameState.ts';
import { menuEntry, menuRows, setMenu } from './tavern.ts';
import type { MaterialId } from './types.ts';

/** Flips a drink or dish on or off the menu. Null if it is not servable. */
export function toggleMenu(state: GameState, id: string): GameState | null {
  const on = menuRows(state).find((r) => r.id === id)?.on ?? menuEntry(state.tavern, id as MaterialId).on;
  return setMenu(state, id, { on: !on });
}

/** True when no drink or dish can be ordered now (nothing on the menu in stock). */
export function menuIsEmpty(state: GameState): boolean {
  return !menuRows(state).some((r) => r.on && r.stock > 0);
}

/** The line the Menu panel shows when the menu is empty: how to fill it. */
export const EMPTY_MENU_HELP = 'Guests ask "Nothing to drink?". Brew a drink at a barrel and load it on a tap (tap the tap stand), or cook a dish at a stove and put it in the serving hatch (the food stash), then switch it on here.';
