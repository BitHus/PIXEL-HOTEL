import { recipeViewer } from '../api/recipeViewer.ts';
import { brewCards, type MaterialId, type Player } from '@pixel-hotel/shared';

/** The barrel would take the last of this crop. Keep the starter ale out of the way. */
export function lastHarvest(crop: MaterialId, bag: Player['materials']) {
  return brewCards(bag, false, recipeViewer()).find(c => c.id !== 'root_ale' && c.can && c.inputs.some(i => i.id === crop && i.have === i.need))?.id;
}
