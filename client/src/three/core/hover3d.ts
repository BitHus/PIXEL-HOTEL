// PC HOVER (owner wish: play with mouse and keyboard): the mouse over a usable thing or a door turns into a hand and says in one word what a click
// does. A finger never sees it. Look only: what a click does stays with input.ts and the places.
import './hover3d.css';
import { el } from '../../ui/dom.ts';

/** How often the thing under a resting mouse is asked again (ms): the doll and the camera move under it. */
const AGAIN_MS = 120;
/** The word's place from the tip of the pointer (CSS px). */
const OFF = { x: 16, y: 18 } as const;

export interface HoverHooks {
  ui: HTMLElement;
  canvas: HTMLElement;
  /** The word for what a click at this screen point does, or null (floor, nothing, or something is open). */
  word(at: { x: number; y: number }): string | null;
}

export function createHover3d(h: HoverHooks): { tick(now: number): void } {
  const tag = el('div', 'hover3d');
  tag.hidden = true;
  tag.setAttribute('aria-hidden', 'true');
  h.ui.append(tag);
  let at: { x: number; y: number } | null = null;
  let asked = -Infinity;
  const show = (word: string | null): void => {
    h.canvas.classList.toggle('hover-use', word !== null);
    tag.hidden = word === null;
    if (word === null || !at) return;
    if (tag.textContent !== word) tag.textContent = word;
    tag.style.transform = `translate(${Math.round(at.x + OFF.x)}px, ${Math.round(at.y + OFF.y)}px)`;
  };
  const ask = (now: number): void => {
    asked = now;
    show(at && h.word(at));
  };
  const gone = (): void => {
    at = null;
    show(null);
  };
  h.canvas.addEventListener('pointermove', (e) => {
    // A held button drags the view or walks: no word then.
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return gone();
    at = { x: e.clientX, y: e.clientY };
    ask(performance.now());
  });
  for (const t of ['pointerleave', 'pointerdown', 'wheel'] as const) h.canvas.addEventListener(t, gone, { passive: true });
  return {
    tick(now) {
      if (at && now - asked >= AGAIN_MS) ask(now);
    },
  };
}
