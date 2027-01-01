import { CROP_TYPES, type CropType, type MaterialId, type RealmDrop } from '@pixel-hotel/shared';
import { stoveRecipes } from '../../ui/fishSupper.ts';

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

/** The bag already includes these drops. Prefer a ready meal across the whole pickup. */
export function gardenSupper(picked: readonly Pickup[], bag: Partial<Record<MaterialId, number>>) {
  const { ready, missing } = stoveRecipes(bag);
  let firstShort: CropType | undefined;
  const pickup = (crop: CropType) => {
    const qty = picked.reduce((sum, d) => d.from === 'harvest' && d.item === crop.id ? sum + d.qty : sum, 0);
    return { crop, line: `+${qty} ${crop.name}` };
  };
  for (const drop of picked) {
    if (drop.from !== 'harvest' || drop.qty < 1) continue;
    const crop = CROP_TYPES.find(c => c.id === drop.item);
    if (!crop || !(bag[crop.id] ?? 0)) continue;
    const dish = ready.find(food => Object.hasOwn(food.inputs, crop.id));
    if (dish) return pickup(crop);
    if (!firstShort && missing.some(food => Object.hasOwn(food.inputs, crop.id))) firstShort = crop;
  }
  return firstShort ? pickup(firstShort) : null;
}
