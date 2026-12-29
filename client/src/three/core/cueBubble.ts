// THE ONE BUBBLE of the game (26 Dec, the manager: "the only bubble style"): a cream disc with an ink rim and a tail, holding any 32 px
// picture. nearCue3d.ts places it over things; a station that is done says so with setReadyProduct (below) and needs nothing else.
import { setSmallIcon, wholePixelSize } from '../../ui/sharpIcon.ts';
import { pixelIconUrl } from '../../ui/pixelIcons.ts';
import './nearCue.css';

export interface CueBubble {
  readonly el: HTMLElement;
  /** Shows this picture (materialIconUrl, furnitureIconUrl, pixelIconUrl, ...); `lacks` = the amber rim of a missing tool. */
  set(icon: string, lacks?: boolean): void;
  show(on: boolean): void;
}

const PICTURE_PX = 24;
/** The disc's size (CSS px): the picture as this screen draws it (21 or 32: whole pixels) with air round it, so a block's corner never
 *  touches the rim (29 Dec). The tail adds BUBBLE_TAIL under it. */
export const bubblePx = (dpr = globalThis.devicePixelRatio || 1): number => Math.max(36, Math.round(wholePixelSize(PICTURE_PX, dpr)) + 12);
export const BUBBLE_TAIL = 8;

export function createCueBubble(parent: HTMLElement): CueBubble {
  const el = document.createElement('div');
  el.className = 'nc-bubble';
  const img = document.createElement('img');
  img.alt = '';
  el.append(img);
  parent.append(el);
  let shown = '';
  // A picture that does not come leaves an empty disc: the hanging shop sign stands in.
  img.addEventListener('error', () => {
    const sign = pixelIconUrl('sign_open');
    if (img.getAttribute('src') !== sign) setSmallIcon(img, sign, PICTURE_PX);
  });
  return {
    el,
    set(icon, lacks = false) {
      if (icon !== shown) {
        setSmallIcon(img, (shown = icon), PICTURE_PX);
        el.style.setProperty('--nc', `${bubblePx()}px`);
      }
      el.classList.toggle('lacks', lacks);
    },
    show: (on) => void el.classList.toggle('on', on),
  };
}

/** READY STATIONS: the finished product of a placed piece (furniture uid -> picture url). Plain module state like worldMarkStore.ts. */
const ready = new Map<number, string>();
/** The piece `uid` has something to take: its product hangs over it in the bubble, also from afar; null = taken or empty. */
export function setReadyProduct(uid: number, icon: string | null): void {
  if (icon === null) ready.delete(uid);
  else ready.set(uid, icon);
}
export const readyProduct = (uid: number): string | null => ready.get(uid) ?? null;
