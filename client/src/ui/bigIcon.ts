// The 64 px real-pixel pictures of the kitchen chain (art-src/ui-icons/kitchen-24dec/build.py): shown large on the station's own screen.
import type { MaterialId } from '@pixel-hotel/shared';
import { dishPicture } from '../three/drawn/dishDraw.ts';
import { el } from './dom.ts';
import { materialIconUrl } from './itemIcon.ts';

const URLS = import.meta.glob('../assets/sprites/icons64/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** The large picture of a bag item or a station (`station_prep`, `station_oven`); an item without one shows its bag icon. */
export function bigPicture(id: string, cls = ''): HTMLImageElement {
  const img = el('img', `big-pic ${cls}`.trim());
  img.src = URLS[`../assets/sprites/icons64/${id}.png`] ?? dishPicture(id) ?? materialIconUrl(id as MaterialId);
  img.alt = '';
  img.draggable = false;
  return img;
}
