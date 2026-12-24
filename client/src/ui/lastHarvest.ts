import { recipeViewer } from '../api/recipeViewer.ts';
import { CROP_TYPES, brewCards, type MaterialId, type Player } from '@pixel-hotel/shared';

/** When the barrel would take the last of a splice crop, cooking first cannot lead to this brew. */
export function lastHarvest(crop: MaterialId, bag: Player['materials']) {
  if (!CROP_TYPES.some(c => c.id === crop && c.spliceOnly)) return;
  return brewCards(bag, false, recipeViewer()).find(c => c.can && c.inputs.some(i => i.id === crop && i.have === i.need))?.id;
}
