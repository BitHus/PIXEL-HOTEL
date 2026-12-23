// THE LARDER (R22-KITCHEN-2), the pure part: which plain kitchen pieces answer a tap, and what stands on the pantry's shelves.
import { kitchenZone, type FurnitureItem, type MaterialId, type Room } from '@pixel-hotel/shared';
import { CROP_MODEL_IDS } from '../blocks/cropModels3d.ts';

export type LarderUse = 'store' | 'wash';

/** Pantry and sink anywhere; a plain crate or barrel only as a kitchen or cellar piece (in the hall it stays decor). Null = no use. */
export function larderUse(item: Pick<FurnitureItem, 'typeId' | 'x' | 'y'>, room: Room): LarderUse | null {
  if (item.typeId === 'sink') return 'wash';
  if (item.typeId === 'pantry') return 'store';
  if (item.typeId !== 'crate' && item.typeId !== 'barrel') return null;
  if (room.kind === 'cellar') return 'store';
  const z = kitchenZone(room);
  return z && item.x >= z.x && item.x <= z.x + z.w && item.y > z.y && item.y <= z.y + z.h ? 'store' : null;
}

/** The crops in the bag, most first (ties in the crop list's order): the shelves show the first ones, each crate the next. */
export function shelfCrops(bag: Partial<Record<MaterialId, number>>): MaterialId[] {
  return (CROP_MODEL_IDS as readonly MaterialId[]).filter((id) => (bag[id] ?? 0) > 0).sort((a, b) => (bag[b] ?? 0) - (bag[a] ?? 0));
}

/** The most dirty dishes the sink shows. */
export const DIRTY_MAX = 6;
