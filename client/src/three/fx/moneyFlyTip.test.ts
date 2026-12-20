import { afterEach, expect, it, vi } from 'vitest';
import { createMoneyFly } from './moneyFly3d.ts';

vi.mock('../../ui/pixelIcons.ts', () => ({ pixelIconUrl: () => undefined }));
const moneyIn = vi.hoisted(() => vi.fn());
vi.mock('../audio/audio3d.ts', () => ({ audio3d: { moneyIn } }));
vi.mock('../core/haptics3d.ts', () => ({ haptic: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  moneyIn.mockClear();
});

const near = { x: 290, y: 80 }, far = { x: 30, y: 740 };
function counter(still: boolean) {
  vi.useFakeTimers();
  const element = () => ({ style: {}, isConnected: true, appendChild() {}, append() {} });
  vi.stubGlobal('document', { hidden: false, createElement: element, body: element() });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('matchMedia', () => ({ matches: still }));
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 780);
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => setTimeout(cb, 16));
  const pill = { getBoundingClientRect: () => ({ left: 250, top: 10, width: 60, height: 36 }) } as unknown as HTMLElement;
  const pay = createMoneyFly(() => pill, { payJuice: true });
  // The first payment of any session is rich by design. Finish it before comparing equal payments.
  pay.fly(near, 1);
  vi.advanceTimersByTime(4500);
  expect(moneyIn.mock.calls[0]?.[2]).toBe(true);
  moneyIn.mockClear();
  return pay;
}

it.each([true, false])('keeps the rich clink on the perfect payment when an ordinary gem joins the same burst (perfect first %s)', first => {
  const pay = counter(false);
  if (first) {
    pay.fly(far, 1, 0, { tipped: true });
    pay.fly(near, 1);
  } else {
    pay.fly(near, 1);
    pay.fly(far, 1, 0, { tipped: true });
  }
  expect(pay.inAir()).toBe(1);
  expect(pay.pending()).toBe(2);
  vi.advanceTimersByTime(650);
  expect(moneyIn.mock.calls.map(c => c[2])).toEqual([false]);
  expect(pay.pending()).toBe(1);
  vi.advanceTimersByTime(600);
  expect(moneyIn.mock.calls.map(c => c[2])).toEqual([false, true]);
  expect(pay.pending()).toBe(0);
  // A reused sprite loses its previous cue.
  vi.advanceTimersByTime(1500);
  pay.fly(near, 1);
  vi.advanceTimersByTime(1500);
  expect(moneyIn.mock.calls.at(-1)?.[2]).toBe(false);
});

it.each([true, false])('an unrelated harvest during the 420 ms table delay cannot steal its cue (reduced motion %s)', still => {
  const pay = counter(still);
  pay.fly(far, 1, 420, { tipped: true });
  pay.fly(near, 1);
  vi.advanceTimersByTime(1600);
  expect(moneyIn.mock.calls.map(c => c[2])).toEqual([false, true]);
  expect(pay.pending()).toBe(0);
});
