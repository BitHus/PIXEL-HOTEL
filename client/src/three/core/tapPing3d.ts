// TWO THUMBS (docs/PLAN-PHONE-CONTROLS-RUNS.md T3): the CELL PING. In a run a touch on empty floor never walks: a small 16 px ring shows
// where it landed for 250 ms. 'far' = an enemy or block out of reach: the same ring in red with a short shake (never a walk). One pooled
// element, no rules; styles in stick3d.css (.tp3d-ping). Reduced motion: the ring only fades.
import type { Screen } from './input.ts';

/** How long a ping stays (ms). */
export const PING_MS = 250;

export type TapPing = (at: Screen, far?: boolean) => void;

export function createTapPing(ui: HTMLElement): TapPing {
  let el: HTMLDivElement | null = null;
  let timer = 0;
  return (at, far = false) => {
    if (!el) {
      el = document.createElement('div');
      el.className = 'tp3d-ping';
      el.setAttribute('aria-hidden', 'true');
      ui.append(el);
    }
    const d = el;
    window.clearTimeout(timer);
    d.classList.remove('on', 'far');
    d.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
    // Restart the animation: a reflow between the class changes.
    void d.offsetWidth;
    d.classList.add('on');
    if (far) d.classList.add('far');
    timer = window.setTimeout(() => d.classList.remove('on', 'far'), PING_MS);
  };
}
