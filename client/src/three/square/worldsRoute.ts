// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): which panel the Worlds button opens. On the castle square it is the TOWN MAP (square/townMap3d.ts);
// anywhere else (a room, a house, the tavern, the realm) the Travel map. square3d.ts sets who is on the square; the HUD asks here. No rules.
import type { PanelName } from '../../ui/panels.ts';

let onSquare: () => boolean = () => false;

/** square3d.ts: tells the router whether the player stands on the square now. */
export function setWorldsRoute(fn: () => boolean): void {
  onSquare = fn;
}

/** The panel the Worlds button (and the Menu's Worlds tile) toggles. */
export function worldsPanel(): PanelName {
  return onSquare() ? 'townMap' : 'travel';
}
