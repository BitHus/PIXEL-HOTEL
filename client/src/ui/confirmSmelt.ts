import { FORGE, getMaterialType, type SmeltRecipe } from '@pixel-hotel/shared';
import { confirmBuy } from './confirmBuy.ts';
import { materialIconUrl } from './itemIcon.ts';

export async function confirmSmelt(parent: HTMLElement, r: SmeltRecipe, bars: number, gems: number): Promise<boolean> {
  return await confirmBuy(parent, {
    title: 'Smelt ore?', yes: 'Smelt', image: materialIconUrl(r.bar),
    name: `${bars} × ${getMaterialType(r.bar).name}`,
    detail: `Uses ${bars * FORGE.orePerBar} × ${getMaterialType(r.ore).name}`,
    price: bars * r.fee, gold: gems,
  }) === true;
}
