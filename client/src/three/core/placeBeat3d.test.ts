// AUDIT 27 DEC: the dusk cover with two switches at once, and the card that stops a run while the graphics are gone.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runWaits, watchContextLoss3d } from './contextLoss3d.ts';
import { PLACE_FADE_MAX_MS } from './placeBeat.ts';
import { createPlaceBeat } from './placeBeat3d.ts';

const fakeEl = () => {
  const names = new Set<string>();
  return {
    style: {}, className: '', textContent: '', offsetWidth: 0, setAttribute() {}, append() {}, appendChild() {}, remove() {}, addEventListener() {}, querySelector: () => null,
    classList: { add: (n: string) => names.add(n), remove: (n: string) => names.delete(n), contains: (n: string) => names.has(n) },
  };
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', { setTimeout, clearTimeout, dispatchEvent() {}, matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('document', { createElement: fakeEl, body: fakeEl() });
  vi.stubGlobal('innerWidth', 360);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('a switch slower than the watchdog does not lift the cover of the next one', async () => {
  const beat = createPlaceBeat(fakeEl() as unknown as HTMLElement);
  let first = (): void => {};
  let second = (): void => {};
  const a = beat.through(() => new Promise<void>((ok) => (first = ok)));
  await vi.advanceTimersByTimeAsync(PLACE_FADE_MAX_MS + 10);
  expect(beat.covered).toBe(false);
  const b = beat.through(() => new Promise<void>((ok) => (second = ok)));
  await vi.advanceTimersByTimeAsync(300);
  first();
  await a;
  expect(beat.covered).toBe(true);
  second();
  await b;
  expect(beat.covered).toBe(false);
});

it('a run waits while the graphics are gone', () => {
  const on: Record<string, (e: { preventDefault(): void }) => void> = {};
  const canvas = { addEventListener: (n: string, f: (typeof on)[string]) => void (on[n] = f) };
  watchContextLoss3d(canvas as unknown as HTMLCanvasElement, fakeEl() as unknown as HTMLElement);
  expect(runWaits()).toBe(false);
  on.webglcontextlost!({ preventDefault() {} });
  expect(runWaits()).toBe(true);
  on.webglcontextrestored!({ preventDefault() {} });
  expect(runWaits()).toBe(false);
});
