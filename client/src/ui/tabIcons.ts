// The panel TAB rows (catalog, Book, workshop, quests, bag, bar menu) show client/src/assets/ui/pixel/tabs/<icon name>.png: real 32 px
// pixel pictures since 26 Dec (art-src/ui-icons/knoppen-26dec/build.py), a tab and its Menu tile share one drawing. The smooth bakes in
// ui/tabs stay only as the bake list's output. A name without a picture here falls back to pixelIcon.
import { itemPictureUrl } from './itemIcon.ts';
import { sharpenSvg } from './smoothIcons.ts';
import { pixelIcon, type IconName } from './pixelIcons.ts';

const URLS = import.meta.glob('../assets/ui/pixel/tabs/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const TAB_ART: Record<string, string> = {};
for (const [path, url] of Object.entries(URLS)) TAB_ART[path.slice(path.lastIndexOf('/') + 1, -4)] = url;

/** True when the tab row has its own picture for this icon name. */
export function hasTabCharm(name: string): boolean {
  return name in TAB_ART;
}

/** The tab row's own picture file, or null. */
export const tabPictureUrl = (name: string): string | null => TAB_ART[name] ?? null;

/** A picture SVG (32 x 32 view box, like pixelIcon's art path) for a 32 px pixel picture url. */
export function renderedIcon(url: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('pixel-icon', 'px16', 'px-art');
  const img = document.createElementNS(ns, 'image');
  img.setAttribute('href', url);
  img.setAttribute('width', '32');
  img.setAttribute('height', '32');
  img.setAttribute('style', 'image-rendering:pixelated');
  svg.appendChild(img);
  sharpenSvg(svg);
  return svg;
}

/** The tab picture: that of `item` (an item id: always the picture the bag shows now), else its own picture, else the pixel icon. */
export function tabIcon(name: IconName, item?: string): SVGSVGElement {
  const url = (item && itemPictureUrl(item)) || TAB_ART[name];
  return url ? renderedIcon(url) : pixelIcon(name);
}
