import { el } from '../../ui/dom.ts';
import type { CameraRig } from '../core/cameraRig.ts';
import { classifyPress, pressMs, wheelZoomFactor } from '../core/mouseFeel.ts';
import { angleDelta, TWIST_START, twistStep } from '../core/yawCtl.ts';
import { dragBase, groundDir, isMoveKey, keysDir, NO_STICK, STICK_R, stickVec } from '../core/moveMode.ts';
import '../core/stick3d.css';

// The deck covers the square canvas. Send its gestures to the same rig. Z/C already act on it via window.
export function beachInput(deck: HTMLElement, allowed: () => boolean, tap: (e: PointerEvent) => void) {
  const events = new AbortController();
  const { signal } = events;
  const keys = new Set<string>();
  const ring = el('div', 'st3d-base'), thumb = el('div', 'st3d-thumb');
  ring.hidden = thumb.hidden = true;
  deck.style.touchAction = 'none';
  deck.append(ring, thumb);
  let rig: CameraRig | undefined;
  let down: PointerEvent | null = null;
  let start = 0;
  let first = { x: 0, y: 0 };
  let second: { id: number; x: number; y: number } | null = null;
  let twist = TWIST_START;
  let base = first;
  let stick = NO_STICK;

  function stopStick() {
    stick = NO_STICK;
    ring.hidden = thumb.hidden = true;
  }
  function release() {
    if (down?.button === 2) rig?.dragEnd();
    if (twist.engaged) rig?.rotateEnd();
    twist = TWIST_START;
    down = second = null;
    stopStick();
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
  deck.addEventListener('wheel', e => {
    if (!allowed()) return;
    e.preventDefault();
    rig?.zoomEased(wheelZoomFactor(e.deltaY, e.deltaMode));
  }, { signal, passive: false });

  deck.addEventListener('pointerdown', e => {
    if (!allowed() || second) return;
    if (down) {
      if (down.pointerType !== 'touch' || e.pointerType !== 'touch') return;
      second = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stopStick();
    } else {
      if (e.button !== 0 && !(e.pointerType === 'mouse' && e.button === 2)) return;
      down = e;
      start = performance.now();
      base = first = { x: e.clientX, y: e.clientY };
    }
    deck.setPointerCapture(e.pointerId);
  }, { signal });
  deck.addEventListener('pointermove', e => {
    if (!down || (e.pointerId !== down.pointerId && e.pointerId !== second?.id)) return;
    if (!allowed()) return release();
    if (down.button === 2) {
      if (!(e.buttons & 2)) return release();
      rig?.drag(e.clientX - first.x);
      first.x = e.clientX;
      return;
    }
    if (second) {
      const dx = second.x - first.x, dy = second.y - first.y;
      const moved = e.pointerId === second.id ? second : first;
      moved.x = e.clientX;
      moved.y = e.clientY;
      const x = second.x - first.x, y = second.y - first.y;
      const before = Math.hypot(dx, dy), after = Math.hypot(x, y);
      if (before && after) {
        rig?.zoomEased(after / before, true);
        const step = twistStep(twist, angleDelta(Math.atan2(dy, dx), Math.atan2(y, x)));
        twist = step.state;
        if (step.applied) rig?.rotate(step.applied);
      }
      return;
    }
    first = { x: e.clientX, y: e.clientY };
    base = dragBase(base, first, STICK_R);
    stick = stickVec(first.x - base.x, first.y - base.y, STICK_R);
    if (!stick.m && ring.hidden) return;
    ring.hidden = thumb.hidden = false;
    ring.style.transform = `translate(${base.x}px,${base.y}px)`;
    thumb.style.transform = `translate(${base.x + stick.x * STICK_R}px,${base.y + stick.y * STICK_R}px)`;
  }, { signal });
  function end(e: PointerEvent) {
    if (!down || (e.pointerId !== down.pointerId && e.pointerId !== second?.id)) return;
    // Lifting either finger ends the whole gesture. Its partner can never become a tap.
    const tapped = e.type === 'pointerup' && !second && down.button === 0 && ring.hidden &&
      classifyPress(Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY),
        pressMs(down.timeStamp, e.timeStamp, start, performance.now()), true) === 'tap';
    release();
    if (tapped && allowed()) tap(e);
  }
  deck.addEventListener('pointerup', end, { signal });
  deck.addEventListener('pointercancel', end, { signal });
  deck.addEventListener('lostpointercapture', end, { signal });

  return {
    reset,
    direction(current: CameraRig) {
      rig = current;
      // A held key survives a pause (pickup, storm step, trade): only blur / a hidden page clear the keys (reset above).
      if (!allowed()) {
        release();
        return null;
      }
      if (ring.hidden && !keys.size) return null;
      const v = ring.hidden ? keysDir(keys) : stick;
      return groundDir(v.x, v.y, Math.sin(current.yaw), Math.cos(current.yaw));
    },
    dispose() { reset(); events.abort(); },
  };
}
