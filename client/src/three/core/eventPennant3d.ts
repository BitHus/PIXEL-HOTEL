// EVENT PENNANT DOM (ST3-13): draws the queue's view as a slim cloth flag under the top bar (pointer-events none, never blocks a tap) and
// keeps the folded flag chips in the Menu popup. The ONE bus function announceEvent() is how events reach it; callers only pass words.
import { el } from '../../ui/dom.ts';
import { toastsHeld } from '../../ui/toastHold.ts';
import { createPennantQueue, type PennantEvent, type PennantQueue } from './eventPennant.ts';
import './eventPennant3d.css';

const queue: PennantQueue = createPennantQueue();
let wake: (() => void) | null = null;

/** The bus: any existing event source calls this once per event (deduped by kind + key). Safe before the pennant is mounted. */
export function announceEvent(e: PennantEvent): void {
  if (queue.push(e)) wake?.();
}

/** Mounts the pennant in `ui`; `flags` is the chip row inside the Menu popup. */
export function mountEventPennant(ui: HTMLElement, flags: HTMLElement, onMenuRead: (f: () => void) => void): () => void {
  const flag = el('div', 'evp3d');
  flag.hidden = true;
  flag.setAttribute('role', 'status');
  ui.append(flag);
  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let raf = 0;
  const drawChips = (): void => {
    flags.replaceChildren(...queue.chips().map((c) => el('span', 'evp3d-chip', c.text)));
  };
  /** P24-3: under the guide pill as tall as it is now (the frog's picture is taller than the old fixed row), else the CSS place. */
  const underGuide = (): void => {
    const g = ui.querySelector<HTMLElement>('.g2:not([hidden])')?.getBoundingClientRect();
    flag.style.top = g && g.height > 0 && g.top < innerHeight / 3 ? `${Math.round(g.bottom - ui.getBoundingClientRect().top + 6)}px` : '';
  };
  const frame = (): void => {
    raf = 0;
    const reduced = mq?.matches ?? false;
    // FIRST MINUTES + CALM PLACES 20 DEC (one text at a time): a new pennant waits while the guide teaches a hands-on step
    // (#ui.g2-teach) or the 'This land is yours' card shows; its clock starts when it is first seen. COMING HOME 23 DEC: also while toasts
    // are held back (the frog's welcome, a catch card).
    // 27 Dec: nor over a mine or crypt run; a waiting one starts when you are out again.
    const inRun = document.body.classList.contains('in-mine3d') || document.body.classList.contains('in-crypt3d');
    if (inRun || toastsHeld() || ui.querySelector('.deed3d.deed3d-on:not([hidden])')) {
      flag.hidden = true;
      raf = requestAnimationFrame(frame);
      return;
    }
    // P24-3 (24 Dec): the place's name (placeBeat3d.ts) is read first, then the flag.
    const hold = ui.classList.contains('g2-teach') || document.body.classList.contains('place-arriving');
    const v = queue.view(performance.now(), reduced, hold || ui.classList.contains('toast-lane'));
    if (!v) {
      flag.hidden = true;
      drawChips();
      if (queue.waiting() > 0) window.setTimeout(() => wake?.(), 500);
      return;
    }
    if (flag.textContent !== v.event.text) flag.textContent = v.event.text;
    if (flag.hidden) {
      flag.hidden = false;
      underGuide();
    }
    const open = v.phase === 'unfurl' ? v.t : v.phase === 'fold' ? 1 - v.t : 1;
    flag.style.transform = reduced ? '' : `scaleY(${open.toFixed(3)})`;
    // Play test 28 Dec: one text at a time: a toast that comes now is read first (the flag's words stay in the Menu).
    flag.style.opacity = ui.classList.contains('toast-lane') ? '0' : reduced ? '1' : String(Math.min(1, open * 1.5));
    raf = requestAnimationFrame(frame);
  };
  wake = (): void => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  // Keep the chips visible until the player closes the Menu.
  onMenuRead(() => {
    queue.clearChips();
    drawChips();
  });
  wake();
  return () => {
    cancelAnimationFrame(raf);
    wake = null;
    flag.remove();
  };
}
