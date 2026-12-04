// FP1 (owner 4 Dec): the two-step Rotate. A TAP on Rotate is one step (the button's own click); HOLDING it spins the piece, one step every
// SPIN_EVERY_MS after SPIN_HOLD_MS, until the finger lifts or leaves. Only where `canSpin` says so (small decor): furniture keeps its one quarter turn a tap.
import { SPIN_EVERY_MS, SPIN_HOLD_MS, spinSteps } from './freeAim.ts';

export function holdSpin(button: HTMLButtonElement, canSpin: () => boolean, step: () => void): void {
  let downAt = 0;
  let done = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let spun = false;
  const stop = (): void => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !canSpin()) return;
    stop();
    downAt = performance.now();
    done = 0;
    spun = false;
    timer = setInterval(() => {
      const due = spinSteps(performance.now() - downAt);
      while (done < due) {
        done++;
        spun = true;
        step();
      }
    }, Math.min(SPIN_EVERY_MS, SPIN_HOLD_MS) / 2);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel'] as const) button.addEventListener(ev, stop);
  // The click that ends a spin is not one more step.
  button.addEventListener(
    'click',
    (e) => {
      if (!spun) return;
      spun = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    { capture: true },
  );
}
