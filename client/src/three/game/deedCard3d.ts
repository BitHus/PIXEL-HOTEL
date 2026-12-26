// FCC2 DEED MOMENT (W8): the calm one-time card "This land is yours", shown the first time the player stands on their own land.
// No rule here: shared/src/landDeed.ts says WHEN (landDeedDue) and HOW LONG (landDeedMs, reading pace); this file only draws it.
// One small Lantern Dark card under the top bar / guide line; it fades by itself and never takes a tap (pointer-events none: play goes on under it). No button, no reward.
import './deedCard3d.css';
import { LAND_DEED_LINE, LAND_DEED_TITLE, TEXT_FADE_MS, landDeedMs } from '@pixel-hotel/shared';
import { el, setHidden } from '../../ui/dom.ts';

export interface DeedCard3d {
  /** Shows the card for its reading time (a second call while it shows does nothing). */
  show(): void;
  hide(): void;
  readonly shown: boolean;
}

export function createDeedCard3d(parent: HTMLElement): DeedCard3d {
  const box = el('div', 'ui-panel deed3d');
  box.hidden = true;
  box.setAttribute('role', 'status');
  box.style.setProperty('--fade-ms', `${TEXT_FADE_MS}ms`);
  const title = el('div', 'deed3d-title');
  title.textContent = LAND_DEED_TITLE;
  const line = el('div', 'deed3d-line');
  line.textContent = LAND_DEED_LINE;
  box.append(title, line);
  parent.appendChild(box);
  let stay = 0;
  let gone = 0;
  const hide = (): void => {
    window.clearTimeout(stay);
    window.clearTimeout(gone);
    box.classList.remove('deed3d-on');
    setHidden(box, true);
  };
  return {
    show(): void {
      if (!box.hidden) return;
      box.hidden = false;
      // The next frame starts the fade-in (a hidden box has no transition).
      requestAnimationFrame(() => box.classList.add('deed3d-on'));
      stay = window.setTimeout(() => {
        box.classList.remove('deed3d-on');
        gone = window.setTimeout(hide, TEXT_FADE_MS);
      }, landDeedMs());
    },
    hide,
    get shown(): boolean {
      return !box.hidden;
    },
  };
}
