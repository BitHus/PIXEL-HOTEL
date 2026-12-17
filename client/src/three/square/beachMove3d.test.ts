import { afterEach, expect, it, vi } from 'vitest';
import type { CameraRig } from '../core/cameraRig.ts';
import { beachInput } from './beachMove3d.ts';

afterEach(() => { vi.unstubAllGlobals(); });

function shore() {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { createElement: () => ({ style: {} }) }));
  const deck = Object.assign(new EventTarget(), { style: {}, append() {}, setPointerCapture() {} });
  const rig = { yaw: 0, drag: vi.fn(), dragEnd: vi.fn(), rotate: vi.fn(), rotateEnd: vi.fn(), zoomEased: vi.fn() };
  const tap = vi.fn();
  let locked = false;
  const input = beachInput(deck as unknown as HTMLElement, () => !locked, tap);
  const direction = () => input.direction(rig as unknown as CameraRig);
  direction();
  function pointer(type: string, pointerId: number, x: number, y = 0, right = false) {
    deck.dispatchEvent(Object.assign(new Event('pointer' + type), {
      pointerId, clientX: x, clientY: y, pointerType: right ? 'mouse' : 'touch',
      button: right ? 2 : 0, buttons: right ? 2 : 1,
    }));
  }
  const key = () => window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyW' }));
  const wheel = () => deck.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: -120, deltaMode: 0 }));
  return { rig, tap, direction, pointer, key, wheel, dispose: input.dispose, lock: (on: boolean) => { locked = on; } };
}

it('releases the stick for a pinch and twist, then ignores the remaining finger until lifted', () => {
  const { pointer, direction, rig, tap } = shore();
  pointer('down', 1, 0);
  pointer('move', 1, 60);
  expect(direction()?.x).toBeCloseTo(1);
  pointer('down', 2, 160);
  expect(direction()).toBeNull();
  pointer('move', 2, 260);
  expect(rig.zoomEased).toHaveBeenCalledWith(2, true);
  expect(rig.rotate).not.toHaveBeenCalled();
  pointer('move', 2, 60, 200);
  expect(rig.rotate).toHaveBeenCalledOnce();
  pointer('up', 2, 60, 200);
  pointer('up', 1, 0);
  expect(rig.rotateEnd).toHaveBeenCalledOnce();
  expect(tap).not.toHaveBeenCalled();
  pointer('down', 3, 0);
  pointer('up', 3, 0);
  expect(tap).toHaveBeenCalledOnce();
});

it('zooms by wheel and ends a right drag on cancellation without tapping', () => {
  const { pointer, wheel, rig, tap } = shore();
  wheel();
  expect(rig.zoomEased.mock.calls[0]?.[0]).toBeGreaterThan(1);
  pointer('down', 1, 30, 0, true);
  pointer('move', 1, 15, 0, true);
  pointer('cancel', 1, 15, 0, true);
  expect(rig.drag).toHaveBeenCalledWith(-15);
  expect(rig.dragEnd).toHaveBeenCalledOnce();
  expect(tap).not.toHaveBeenCalled();
});

it('keeps a held key through a lock (pickup, storm step, trade), clears it on blur, and ignores controls during trade or after leaving', () => {
  const { key, pointer, wheel, lock, direction, dispose, rig, tap } = shore();
  rig.yaw = Math.PI / 2;
  key();
  expect(direction()?.x).toBeCloseTo(-1);
  lock(true);
  expect(direction()).toBeNull();
  lock(false);
  expect(direction()?.x).toBeCloseTo(-1); // still held: walking goes on after the pause
  window.dispatchEvent(new Event('blur'));
  expect(direction()).toBeNull();
  lock(true);
  for (const leaving of [false, true]) {
    if (leaving) {
      lock(false);
      expect(direction()).toBeNull();
      dispose();
    }
    key();
    wheel();
    pointer('down', 1, 0);
    pointer('up', 1, 0);
    expect(direction()).toBeNull();
    expect(rig.zoomEased).not.toHaveBeenCalled();
    expect(tap).not.toHaveBeenCalled();
  }
});
