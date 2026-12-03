// SERVING LOOP 4 DEC (owner YES): when a carry starts, the order's mug icon hops in a short arc from its chip in the orders row to
// the guest (the eye follows the mug to where it goes). Look only; the path is pure (serveLoop.ts arcPoints), the look is pour3d.css
// .carry-arc. Reduced motion: nothing flies.
import { arcPoints, CARRY_ARC_MS } from './serveLoop.ts';

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Flies the icon of guest `guestId`'s order chip to the screen point `to` (CSS px). No chip on screen, no point or reduced motion: nothing. */
export function flyCarryArc(ui: HTMLElement, guestId: number, to: { x: number; y: number } | null): void {
  if (!to || reducedMotion()) return;
  const img = document.querySelector<HTMLImageElement>(`.orders-chip[data-guest="${guestId}"] img`);
  if (!img?.src) return;
  const r = img.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  const fly = document.createElement('img');
  fly.className = 'carry-arc';
  fly.alt = '';
  fly.src = img.src;
  ui.appendChild(fly);
  const pts = arcPoints({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, to, 10);
  const last = pts.length - 1;
  const frames = pts.map((p, i) => ({
    transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${(1.15 - (0.35 * i) / last).toFixed(3)})`,
    opacity: i === last ? 0 : 1,
  }));
  if (typeof fly.animate !== 'function') return fly.remove();
  fly.animate(frames, { duration: CARRY_ARC_MS, easing: 'ease-in-out' }).onfinish = () => fly.remove();
}
