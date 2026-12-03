// ICON CHARMS R1 (3 Dec): the panel TAB rows (catalog, Book, workshop, quests, bag, bar menu) show baked 3D charms from
// client/src/assets/ui/tabs/<icon name>.png (64 px, smooth; fx/iconBakeList.ts TAB_CHARMS, e2e/tools/icon-bake.mjs), one family with
// one dominant hue per tab. Only the tab rows use this folder, so the Menu tiles and HUD discs keep their own pictures.
// A name without a charm falls back to pixelIcon. Same SVG wrapper as pixelIcon (the tab CSS sizes .pixel-icon), drawn smooth.
import { pixelIcon, type IconName } from './pixelIcons.ts';

const URLS = import.meta.glob('../assets/ui/tabs/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const TAB_ART: Record<string, string> = {};
for (const [path, url] of Object.entries(URLS)) TAB_ART[path.slice(path.lastIndexOf('/') + 1, -4)] = url;

/** True when the tab row has a baked charm for this icon name. */
export function hasTabCharm(name: string): boolean {
  return name in TAB_ART;
}

/** A smooth picture SVG (32 x 32 view box, like pixelIcon's art path) for a rendered icon url. */
export function renderedIcon(url: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('pixel-icon', 'px16', 'px-art', 'px-render');
  const img = document.createElementNS(ns, 'image');
  img.setAttribute('href', url);
  img.setAttribute('width', '32');
  img.setAttribute('height', '32');
  img.setAttribute('style', 'image-rendering:auto');
  svg.appendChild(img);
  return svg;
}

/** The tab picture: the baked charm when there is one, else the pixel icon. */
export function tabIcon(name: IconName): SVGSVGElement {
  const url = TAB_ART[name];
  return url ? renderedIcon(url) : pixelIcon(name);
}
