// What the drawn close looks know of the game: the weather outside, who stands there, and the colours of a dish. The 3D game fills `drawnWorld`
// in (tavern/tavernLife3d.ts); the panels in ui/ only read it, so they never load three.js.
import { getFoodType, type Cook, type MaterialId } from '@pixel-hotel/shared';
import { itemColor } from '../core/itemColor.ts';
import { FAIR, type Outside } from './sky.ts';

export const drawnWorld: { outside(): Outside; cook(): { skin: string; shirt: string } } = {
  outside: () => FAIR,
  cook: () => ({ skin: '#f0c8a0', shirt: '#b0474c' }),
};
/** The dish and the crops in it. */
export function dishLook(food: Cook['food']): { dish: string; bits: string[] } {
  return { dish: itemColor(food), bits: (Object.keys(getFoodType(food).inputs) as MaterialId[]).map((id) => itemColor(id)) };
}
