// D18 FEEL PASS T10 + I4: the BLINK of a perfect moment (perfect pour, perfect strike) and of a rare block breaking: a soft
// full-screen flash (one fixed div, pointer-events none, its opacity driven by requestAnimationFrame) and a short slow-down of the
// room's animation (feelSlowScale: the frame loop multiplies its draw dt by it, like FIND MOMENT). Draw only: rules, the shop
// clock and saves never see it. Reduced motion: no flash, no slow (fx/feelPass.ts).
import { reducedMotion } from '../core/particles3d.ts';
import { BLINK, type BlinkKind, blinkAlpha, blinkSlow } from './feelPass.ts';

let el: HTMLDivElement | null = null;
let raf = 0;
let kind: BlinkKind = 'perfect';
let bornAt = 0;
let slowUntil = 0;
let slowFactor = 1;

function overlay(): HTMLDivElement {
  if (!el) {
    el = document.createElement('div');
    el.className = 'feel-blink';
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '30', opacity: '0', background: 'transparent', mixBlendMode: 'screen' });
    document.body.appendChild(el);
  }
  return el;
}

function frame(now: number): void {
  const a = blinkAlpha(kind, now - bornAt, false);
  overlay().style.opacity = String(a);
  raf = a > 0 || now - bornAt < BLINK[kind].flashMs ? requestAnimationFrame(frame) : 0;
  if (!raf) overlay().style.opacity = '0';
}

/** A blink now (a higher-peaked one wins over one still showing). Safe without a DOM (tests). */
export function feelBlink(k: BlinkKind, now: number = performance.now()): void {
  if (typeof document === 'undefined' || reducedMotion()) return;
  const b = BLINK[k];
  const busy = raf !== 0 && blinkAlpha(kind, now - bornAt, false) > b.peak;
  if (!busy) {
    kind = k;
    bornAt = now;
    const o = overlay();
    o.style.background = `radial-gradient(circle at 50% 55%, transparent 30%, ${b.color} 100%)`;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  if (b.slowMs > 0 && now + b.slowMs > slowUntil) {
    slowUntil = now + b.slowMs;
    slowFactor = b.slow;
  }
}

/** The room's animation speed factor now (1 normally). */
export function feelSlowScale(now: number = performance.now()): number {
  return blinkSlow(now, slowUntil, slowFactor, reducedMotion());
}
