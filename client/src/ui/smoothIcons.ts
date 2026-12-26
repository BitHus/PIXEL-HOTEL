// B0 (21 Dec, block look guide): a BAKED icon (96 px, smooth) must not be blown up with nearest-neighbour like a 32 px pixel icon.
// One capture-phase load listener marks every <img> whose picture is at least 64 px wide (data-hires); ui/smoothIcons.css turns
// image-rendering back to auto for those. Covers bag, hotbar, catalog, item card, thumbs: no per-panel change. 32 px pixel icons stay crisp.
import { fitPixelSize } from './sharpIcon.ts';

const HIRES_PX = 64;

/** Pure: does a picture of this natural width get the smooth rendering? */
export function isHiresIcon(naturalWidth: number): boolean {
  return naturalWidth >= HIRES_PX;
}

function mark(img: HTMLImageElement): void {
  if (isHiresIcon(img.naturalWidth)) img.dataset.hires = '1';
  else delete img.dataset.hires;
}

let installed = false;
/** Called once by the 3D boot, before the first panel is built. */
export function installSmoothIcons(root: Document = document): void {
  if (installed) return;
  installed = true;
  root.addEventListener('load', (e) => {
    if (e.target instanceof HTMLImageElement) mark(e.target);
  }, true);
}

const svgs = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((all) => {
  for (const { target, contentRect } of all) {
    const want = Math.min(contentRect.width, contentRect.height);
    if (want) (target as SVGSVGElement).style.scale = String(fitPixelSize(want, globalThis.devicePixelRatio || 1) / want);
  }
});
/** 26 Dec: a 32 px pixel picture inside an svg (pixelIcon, tabIcon) follows the same whole-screen-pixel rule as every <img> (sharpIcon.ts). */
export function sharpenSvg(svg: SVGSVGElement): void {
  svgs?.observe(svg);
}
