import { recipeViewer } from '../../api/recipeViewer.ts';
import { onMainDoor, supplyGoal, type Player, type Point, type Room, type TavernView } from '@pixel-hotel/shared';
import { matMiddle } from './doorIntent.ts';

/** Match the supply goal with this bag even on a staged save where land is still locked.
 * The existing mat offer owns the separate choice to go outside. */
export function seedDoor(room: Room, pos: Point, view: Pick<TavernView,'roomId'|'tray'|'serveQueue'|'toTap'>,
  materials: Player['materials'], title: string) {
  if (room.kind !== 'shop' || view.roomId !== room.id || onMainDoor(room, pos)
    || view.tray.length || view.serveQueue.length || view.toTap) return;
  const need = supplyGoal(materials, true, recipeViewer());
  if (need?.go === 'square' && need.title === title) return matMiddle(room);
}
