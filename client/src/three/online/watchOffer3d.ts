// WATCH THE SQUARE (owner L20): the ONE in-place offer 'Pick a name so others can see you' while watching the square or the Grand Hotel
// without a name. Shown once per device (WATCH_OFFER_KEY), never again after Pick or Not now; it also goes away when watching stops.
// HOOK (artist / ui): Lantern Dark .ui-panel + classes wo3d-* (watchOffer3d.css).
import './onlineCards3d.css';
import './watchOffer3d.css';
import { el, textButton } from '../../ui/dom.ts';
import type { SaveStorage } from '../../api/saveStorage.ts';
import { WATCH_OFFER_KEY, WATCH_OFFER_TEXT, WATCH_OFFER_TEXT_SEEN } from './watchSquare.ts';

export interface WatchOffer3d {
  /** True once it was shown on this device (it is never shown again). */
  readonly offered: boolean;
  /** seen = others see you as a newcomer already (the text then asks for a name to be KNOWN, not seen). */
  show(seen?: boolean): void;
  hide(): void;
}

export function createWatchOffer3d(d: { ui: HTMLElement; storage: SaveStorage; pick(): void }): WatchOffer3d {
  let box: HTMLElement | null = null;
  const seen = (): boolean => {
    try {
      return d.storage.get(WATCH_OFFER_KEY) !== null;
    } catch {
      return true;
    }
  };
  const hide = (): void => {
    box?.remove();
    box = null;
  };
  return {
    get offered() {
      return seen();
    },
    show(seenAs = false) {
      if (box || seen()) return;
      try {
        d.storage.set(WATCH_OFFER_KEY, '1');
      } catch {
        /* a full storage only means it may show once more */
      }
      box = el('div', 'ui-panel wo3d-offer');
      box.setAttribute('role', 'status');
      box.dataset.e2e = 'watch-offer';
      const pick = textButton('Pick a name', () => {
        hide();
        d.pick();
      }, 'wo3d-pick oc-primary');
      const later = textButton('Not now', () => hide(), 'wo3d-later oc-quiet');
      box.append(el('span', 'wo3d-text', seenAs ? WATCH_OFFER_TEXT_SEEN : WATCH_OFFER_TEXT), pick, later);
      for (const ev of ['pointerdown', 'pointerup', 'click', 'wheel'] as const) box.addEventListener(ev, (e) => e.stopPropagation());
      d.ui.append(box);
    },
    hide,
  };
}
