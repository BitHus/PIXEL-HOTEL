// D18 FEEL PASS T7: EVERY BUTTON SPRINGS THE SAME and gives a short buzz. One capture listener on the document: a press on a button
// (button, .btn, [role=button]; never the game canvas, never a disabled one) plays the same in-overshoot-settle on the CSS `scale`
// property (fx/feelPass.ts SPRING_KEYS; `scale` composes with each button's own transform, so centred or turned buttons stay put)
// and an 8 ms buzz (as faint as a hit) through the one haptics helper (Settings > Effects 'Vibration' respected; reduced motion: no spring, no tap buzz).
import { SPRING_KEYS, SPRING_MS } from '../fx/feelPass.ts';
import { haptic } from './haptics3d.ts';
import { reducedMotion } from './reducedMotion.ts';

const SELECTOR = 'button, .btn, [role="button"]';
let installed = false;

export function installButtonSpring(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener(
    'pointerdown',
    (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      const b = t.closest<HTMLElement>(SELECTOR);
      if (!b || (b as HTMLButtonElement).disabled || b.getAttribute('aria-disabled') === 'true') return;
      haptic('tap');
      if (reducedMotion() || typeof b.animate !== 'function') return;
      b.animate(
        SPRING_KEYS.map((s) => ({ scale: String(s) })),
        { duration: SPRING_MS, easing: 'ease-out' },
      );
    },
    { capture: true, passive: true },
  );
}
