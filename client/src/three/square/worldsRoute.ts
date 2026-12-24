// TOWN MAP slice 1 (docs/PLAN-TOWN-MAP.md): which panel the Worlds button opens. On the castle square it is the TOWN MAP (square/townMap3d.ts);
// anywhere else (a room, a house, the tavern, the realm) the Travel map. square3d.ts sets who is on the square; the HUD asks here. No rules.
import { recipeViewer } from '../../api/recipeViewer.ts';
import type { PanelName } from '../../ui/panels.ts';
import { CROP_TYPES, supplyGoal, type Player } from '@pixel-hotel/shared';

let onSquare: () => boolean = () => false;
let visitBarrow: ((seed: string) => void) | undefined;

/** square3d.ts: tells the router whether the player stands on the square now. */
export function setWorldsRoute(fn: () => boolean, walk?: (seed: string) => void): void {
  onSquare = fn;
  visitBarrow = walk;
}

/** Reopening Try next on the square after cancelling should point back to the missing seed. */
export function seedBarrowRoute(bag: Player['materials']) {
  const walk = visitBarrow;
  if (!walk || !onSquare()) return;
  // Never send the player to buy seeds they already hold, even when land is locked.
  const supply = supplyGoal(bag, true, recipeViewer());
  if (supply?.go !== 'square') return;
  const crop = CROP_TYPES.find(c => c.id === supply.crop);
  if (crop) return () => { if (onSquare() && visitBarrow === walk) walk(crop.seed); };
}

/** The panel the Worlds button (and the Menu's Worlds tile) toggles. */
export function worldsPanel(): PanelName {
  return onSquare() ? 'townMap' : 'travel';
}
