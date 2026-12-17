import { el } from '../../ui/dom.ts';
import { dragBase, groundDir, isMoveKey, keysDir, NO_STICK, STICK_R, stickVec } from '../core/moveMode.ts';
import '../core/stick3d.css';

// The trip owns a panel over the square. Keep its temporary controls inside that panel.
export function beachInput(deck: HTMLElement, allowed: () => boolean, tap: (e: PointerEvent) => void) {
  const events = new AbortController();
  const { signal } = events;
  const keys = new Set<string>();
  const ring = el('div', 'st3d-base'), thumb = el('div', 'st3d-thumb');
  ring.hidden = thumb.hidden = true;
  deck.style.touchAction = 'none';
  deck.append(ring, thumb);
  let pointer: number | null = null;
  let base = { x: 0, y: 0 };
  let stick = NO_STICK;

  function release() {
    pointer = null;
    stick = NO_STICK;
    ring.hidden = thumb.hidden = true;
  }
  function reset() {
    keys.clear();
    release();
  }
  window.addEventListener('keydown', e => {
    if (!allowed() || !isMoveKey(e.code) || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (!e.repeat) keys.add(e.code);
  }, { signal });
  window.addEventListener('keyup', e => keys.delete(e.code), { signal });
  window.addEventListener('blur', reset, { signal });
  document.addEventListener('visibilitychange', reset, { signal });

  deck.addEventListener('pointerdown', e => {
    if (!allowed() || pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    base = { x: e.clientX, y: e.clientY };
    deck.setPointerCapture(pointer);
  }, { signal });
  deck.addEventListener('pointermove', e => {
    if (pointer !== e.pointerId) return;
    base = dragBase(base, { x: e.clientX, y: e.clientY }, STICK_R);
    stick = stickVec(e.clientX - base.x, e.clientY - base.y, STICK_R);
    if (!stick.m && ring.hidden) return;
    ring.hidden = thumb.hidden = false;
    ring.style.transform = `translate(${base.x}px,${base.y}px)`;
    thumb.style.transform = `translate(${base.x + stick.x * STICK_R}px,${base.y + stick.y * STICK_R}px)`;
  }, { signal });
  deck.addEventListener('pointerup', e => {
    if (pointer !== e.pointerId) return;
    const tapped = ring.hidden;
    release();
    if (tapped && allowed()) tap(e);
  }, { signal });
  deck.addEventListener('lostpointercapture', e => {
    if (pointer === e.pointerId) release();
  }, { signal });

  return {
    reset,
    direction(yaw: number) {
      if (!allowed()) reset();
      if (ring.hidden && !keys.size) return null;
      const v = ring.hidden ? keysDir(keys) : stick;
      return groundDir(v.x, v.y, Math.sin(yaw), Math.cos(yaw));
    },
    dispose() { events.abort(); },
  };
}
