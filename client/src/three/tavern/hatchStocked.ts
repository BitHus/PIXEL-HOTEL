import { audio3d } from '../audio/audio3d.ts';
import { catchSupper } from '../game/catchSupper.ts';
import { guideEvent } from '../game/guideEvents3d.ts';

/** Call once after a successful load. Bulk refills verify the specific dish from the bag separately. */
export function hatchStocked(dish?: string): void {
  if (dish) catchSupper.stocked(dish);
  guideEvent('dish_stocked');
  audio3d.kitchenCue('passBell');
}
