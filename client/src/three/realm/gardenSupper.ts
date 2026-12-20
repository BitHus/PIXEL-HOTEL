import { CROP_TYPES, type RealmDrop } from '@pixel-hotel/shared';
import { cropSupper } from '../../ui/fishSupper.ts';

type Pickup = Pick<RealmDrop, 'from' | 'item' | 'qty'>;

/** bagFull reports a new refusal. Name a crop only when the remaining full drops agree. */
export function fullBagHint(drops: readonly Pick<RealmDrop, 'from' | 'item' | 'full'>[]): string {
  const left = drops.filter(d => d.full);
  const crop = CROP_TYPES.find(c => c.id === left[0]?.item);
  if (crop && left.every(d => d.from === 'harvest' && d.item === crop.id)) {
    return `Bag full. Make room, then walk over the ${crop.name.toLowerCase()}.`;
  }
  return 'Bag full: make room, then walk over it.';
}

/** Only an actual harvest from the ground, with a matching recipe at the stove. */
export function gardenSupper(picked: readonly Pickup[]) {
  for (const drop of picked) {
    if (drop.from !== 'harvest' || drop.qty < 1) continue;
    const crop = CROP_TYPES.find(c => c.id === drop.item);
    if (crop && cropSupper(crop.id, id => id === crop.id ? drop.qty : 0)) return crop;
  }
  return null;
}
