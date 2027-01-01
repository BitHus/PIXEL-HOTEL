// THE ONE BUBBLE of the game (26 Dec, the manager: "the only bubble style"): a cream disc with an ink rim and a tail, holding any 32 px
// picture. nearCue3d.ts places it over things; a station that is done says so with setReadyProduct (below) and needs nothing else.
import { setSmallIcon, wholePixelSize } from '../../ui/sharpIcon.ts';
import { pixelIconUrl } from '../../ui/pixelIcons.ts';
import './nearCue.css';

export interface CueBubble {
  readonly el: HTMLElement;
  /** Shows this picture (materialIconUrl, furnitureIconUrl, pixelIconUrl, ...); `lacks` = the amber rim of a missing tool. */
  set(icon: string, lacks?: boolean): void;
  /** A few words on a small tag over the disc ('27 min'); none = no tag. */
  note(text?: string): void;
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
  const tag = document.createElement('span');
  tag.className = 'nc-note';
  tag.hidden = true;
  el.append(img, tag);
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
    note(text = '') {
      if (tag.textContent !== text) tag.textContent = text;
      tag.hidden = text === '';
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
/** Something is still at work in it: its picture and how long still, in the bubble when you stand beside it. */
export interface StationWait { icon: string; time: string }
const waits = new Map<number, StationWait>();
export function setStationWait(uid: number, wait: StationWait | null): void {
  if (wait === null) waits.delete(uid);
  else waits.set(uid, wait);
}
export const stationWait = (uid: number): StationWait | null => waits.get(uid) ?? null;
export const readyProduct = (uid: number): string | null => ready.get(uid) ?? null;
