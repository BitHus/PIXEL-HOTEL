import { CROP_TYPES, type RealmDrop } from '@pixel-hotel/shared';
import { cropSupper } from '../../ui/fishSupper.ts';

type Pickup = Pick<RealmDrop, 'from' | 'item' | 'qty'>;

/** Only an actual harvest from the ground, with a matching recipe at the stove. */
export function gardenSupper(picked: readonly Pickup[]) {
  for (const drop of picked) {
    if (drop.from !== 'harvest' || drop.qty < 1) continue;
    const crop = CROP_TYPES.find(c => c.id === drop.item);
    if (crop && cropSupper(crop.id, id => id === crop.id ? drop.qty : 0)) return crop;
  }
  return null;
}
