// SMALL ITEM ICONS IN WHOLE PIXELS (24 Dec, owner: "those little beer icons are really bad", and later "real pixels, everywhere"). A 32 px picture shown
// at 20, 24 or 28 px loses or doubles rows. Here it takes the nearest size at which one picture pixel is a whole number of screen pixels.
import { trimBounds, type Box } from '../render/iconTrim.ts';

const ART = 32;

/** The size in CSS px nearest to `want`; never much smaller than asked. */
export function wholePixelSize(want: number, dpr: number): number {
  let n = Math.max(1, Math.round((want * dpr) / ART));
  if ((ART * n) / dpr < want * 0.85) n++;
  return (ART * n) / dpr;
}

/** Shows `url` in `img`, about `want` CSS px large. */
export function setSmallIcon(img: HTMLImageElement, url: string, want = 24): void {
  if (img.getAttribute('src') !== url) img.src = url;
  const size = `${wholePixelSize(want, globalThis.devicePixelRatio || 1)}px`;
  img.style.width = size;
  img.style.height = size;
  img.style.imageRendering = 'pixelated';
}

/** The whole-pixel size for a box of `want` CSS px: up to a tenth larger, else smaller; a quarter off or more is taken one step up, and past
 *  a quarter too large the box keeps its own size. */
export function fitPixelSize(want: number, dpr: number): number {
  const at = (n: number): number => (ART * n) / dpr;
  let n = Math.max(1, Math.floor((want * dpr * 1.1) / ART));
  if (at(n) < want * 0.75) n++;
  return at(n) > want * 1.25 ? want : at(n);
}

/** THE PICTURE FILLS ITS SLOT (31 Dec, owner: "the icons do not use enough of the space, make them all about equally big"). In a slot the size goes by
 *  the room of the SLOT, and by what is drawn, not by the clear edge of the file. `box` = the drawn part (art pixels), `room` = CSS px free in the slot.
 *  Every 32 px picture gets the same step; a small drawing gets a larger step as long as it stays within what a full one takes. */
export function slotStep(box: { w: number; h: number }, room: number, dpr: number): number {
  const base = Math.max(1, Math.floor((room * dpr + 0.01) / ART));
  return Math.max(base, Math.floor((ART * base) / Math.max(box.w, box.h, 1)));
}

/** Free edge (CSS px, both sides together) between a full 32 px picture and its slot. */
export const SLOT_EDGE = 4;

/** The slot size in [min, max] CSS px that a full picture in whole screen pixels fills best; `min` when no step fills it better. */
export function slotSize(min: number, max: number, dpr: number): number {
  let best = min;
  let fill = 0;
  for (let k = 1; (ART * k) / dpr + SLOT_EDGE <= max; k++) {
    const size = Math.max(min, Math.ceil((ART * k) / dpr + SLOT_EDGE));
    const f = (ART * k) / dpr / size;
    if (f > fill + 0.001) [best, fill] = [size, f];
  }
  return best;
}

/** The bar's picture: a slot is this part of the bar's width (core/handButton3d.css --slot). */
const BAR_SLOT = 0.1354;

/** The bag's cell and the hotbar's width (its 7 wells) for this screen: a phone keeps its columns and its bar, a big screen gets room for a whole step more. */
export function slotLayout(w: number, h: number, dpr: number): { cell: number; bar: number; bag: number } {
  const big = w > 480 && h >= 600;
  // 6 columns up to 400 px, 7 up to 480 (game/inventoryDrawer3d.css); 26 px = the sheet's rim, 2 px between the cells.
  const cols = w <= 400 ? 6 : 7;
  const cell = slotSize(48, big ? 72 : w > 480 ? 48 : Math.max(48, Math.floor((w - 26) / cols - 2)), dpr);
  const barMax = w >= 1000 && h >= 700 ? 520 : Math.max(350, Math.min(400, w - 10));
  const slot = slotSize(350 * BAR_SLOT, barMax * BAR_SLOT, dpr);
  const bar = Math.min(barMax, Math.ceil(slot / BAR_SLOT));
  // The bag button's picture is 50 px art: whole steps too, unless that leaves it small in its well.
  const well = bar * BAR_SLOT;
  const bag = (50 * Math.floor((well * 0.82 * dpr) / 50)) / dpr;
  return { cell, bar, bag: bag < well * 0.6 ? well * 0.7 : bag };
}

const boxes = new Map<string, Box>();
/** The drawn part of a 32 px picture; the whole picture when it cannot be read. */
function drawnBox(img: HTMLImageElement): Box {
  const hit = boxes.get(img.src);
  if (hit) return hit;
  let box: Box = { x: 0, y: 0, w: ART, h: ART };
  try {
    const c = document.createElement('canvas');
    c.width = c.height = ART;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0);
    box = trimBounds(ctx.getImageData(0, 0, ART, ART).data, ART, ART) ?? box;
  } catch { /* another origin: keep the whole picture */ }
  boxes.set(img.src, box);
  return box;
}

/** ONE rule for every place (24 Dec, owner: right size everywhere): any 32 px picture in an <img> is drawn at a whole number of screen pixels
 *  per picture pixel. `scale` keeps the layout as it is, so no panel moves. In a slot the picture fills the slot (slotStep) and its drawn part is centred. */
export function installSharpIcons(): void {
  if (typeof ResizeObserver === 'undefined') return;
  const layout = (): void => {
    const { cell, bar, bag } = slotLayout(innerWidth, innerHeight, globalThis.devicePixelRatio || 1);
    document.documentElement.style.setProperty('--bag-cell', `${cell}px`);
    document.documentElement.style.setProperty('--bar-w', `${bar}px`);
    document.documentElement.style.setProperty('--bar-bag', `${bag}px`);
  };
  layout();
  window.addEventListener('resize', layout);
  const fit = (img: HTMLImageElement): void => {
    // the picture's own box: a shop well pads around its thumbnail, so measuring the whole element gave 4.2 screen pixels per picture pixel
    const s = getComputedStyle(img);
    const want = Math.min(img.offsetWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), img.offsetHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom));
    if (img.naturalWidth !== ART || img.naturalHeight !== ART || !want) return;
    const dpr = globalThis.devicePixelRatio || 1;
    const slot = img.parentElement;
    img.style.imageRendering = 'pixelated';
    if (slot?.classList.contains('slot') && img.classList.contains('slot-icon') && s.position === 'absolute') {
      const room = Math.min(slot.clientWidth, slot.clientHeight) - SLOT_EDGE;
      if (room * dpr >= ART) {
        const box = drawnBox(img);
        const k = slotStep(box, room, dpr) / dpr;
        img.style.scale = String((k * ART) / want);
        // the drawn part on the middle of the slot, wherever the element itself stands in it
        const x = slot.clientWidth / 2 - img.offsetLeft - img.offsetWidth / 2 + (ART / 2 - box.x - box.w / 2) * k;
        const y = slot.clientHeight / 2 - img.offsetTop - img.offsetHeight / 2 + (ART / 2 - box.y - box.h / 2) * k;
        img.style.translate = `${x}px ${y}px`;
        return;
      }
    }
    img.style.translate = '';
    img.style.scale = String(fitPixelSize(want, dpr) / want);
  };
  const sizes = new ResizeObserver((all) => all.forEach((e) => fit(e.target as HTMLImageElement)));
  document.addEventListener('load', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.naturalWidth === ART && img.naturalHeight === ART) {
      sizes.observe(img);
      fit(img);
    } else if (img.style.scale) img.style.scale = img.style.translate = '';
  }, true);
}
