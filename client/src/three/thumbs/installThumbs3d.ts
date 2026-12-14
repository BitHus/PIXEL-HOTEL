// THUMBS 3D wiring: when the flag is on (THUMBS_3D or ?thumbs3d=1), furnitureIconUrl (ui/itemIcon.ts) asks this cache first. A queued
// thumbnail swaps every <img> that still shows its marked fallback picture.
import { useFurnitureThumbs } from '../../ui/itemIcon.ts';
import { createThumbCache, THUMBS_3D, thumbs3dOn, type ThumbCache, type ThumbSize } from './thumbCache.ts';
import { hasRealModel, renderFurnitureThumb } from './thumbRender3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';

let cache: ThumbCache | null = null;

/** True when the 3D thumbnails are on for this page. */
export function thumbs3dEnabled(): boolean {
  const q = new URLSearchParams(pageSearch()).get('thumbs3d');
  return thumbs3dOn(THUMBS_3D, q);
}

/** The size for slots on this screen: 96 on sharp screens, else 64. */
export function thumbSizeFor(dpr: number): ThumbSize {
  return dpr > 1.25 ? 96 : 64;
}

function swap(marker: string, url: string): void {
  for (const img of Array.from(document.images)) if (img.src.endsWith(marker)) img.src = url;
}

/** The cache itself (dev gallery and e2e numbers). */
export function thumbCache3d(): ThumbCache {
  if (!cache) {
    cache = createThumbCache({
      hasModel: hasRealModel,
      render: renderFurnitureThumb,
      now: () => performance.now(),
      schedule: (cb) => requestAnimationFrame(cb),
      onReady: swap,
    });
  }
  return cache;
}

/** Called once by the 3D boot (after installFamilyIcons). Does nothing while the flag is off. */
export function installThumbs3d(): void {
  if (!thumbs3dEnabled()) return;
  const c = thumbCache3d();
  const size = thumbSizeFor(globalThis.devicePixelRatio ?? 1);
  useFurnitureThumbs((typeId, fallback) => c.get(typeId, size, fallback));
}
