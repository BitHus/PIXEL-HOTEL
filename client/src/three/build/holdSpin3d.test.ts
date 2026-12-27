import { afterEach, expect, it, vi } from 'vitest';
import { holdSpin } from './holdSpin3d.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup() {
  vi.useFakeTimers();
  const button = new EventTarget();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: true }));
  let now = 0;
  vi.stubGlobal('performance', { now: () => now });
  const step = vi.fn();
  const allowed = vi.fn(() => true);
  holdSpin(button as HTMLButtonElement, allowed, step);
  const down = () => button.dispatchEvent(Object.assign(new Event('pointerdown'), { button: 0 }));
  down();
  const tick = (ms = 55) => {
    now += ms;
    vi.advanceTimersByTime(55);
  };
  return { button, step, allowed, down, tick };
}

it('keeps normal spin speed', () => {
  const { step, tick } = setup();
  for (let i = 0; i < 13; i++) tick();
  expect(step).toHaveBeenCalledTimes(4);
});

it('drops missed steps on wake', () => {
  const { step, tick } = setup();
  tick(60000);
  expect(step).toHaveBeenCalledTimes(1);
});

it.each(['blur', 'visibilitychange', 'lostpointercapture'])('stops on %s', (event) => {
  const { button, step, tick } = setup();
  const target = event === 'blur' ? window : event === 'visibilitychange' ? document : button;
  target.dispatchEvent(new Event(event));
  tick(400);
  expect(step).not.toHaveBeenCalled();
});

it('allows a single turn after sliding off a spin', () => {
  const { button, tick, allowed, down } = setup();
  tick(400);
  button.dispatchEvent(new Event('pointerleave'));
  allowed.mockReturnValue(false);
  down();
  expect(button.dispatchEvent(new Event('click', { cancelable: true }))).toBe(true);
});
