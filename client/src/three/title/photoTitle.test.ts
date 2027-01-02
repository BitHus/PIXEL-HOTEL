import { afterEach, expect, it, vi } from 'vitest';
import { FakeEl, fakeDocument } from '../../testDom.ts';

const live = vi.hoisted(() => ({ show: vi.fn(async () => {}), come: (): void => {} }));
vi.mock('./title3d.ts', async () => {
  await new Promise<void>((ok) => (live.come = ok));
  return { showLiveTitle: live.show };
});
vi.mock('./titleSound.ts', () => ({ titleSound: { coinBurst: vi.fn(), frog: vi.fn() } }));

function page(nav: object) {
  const [splash, play] = [new FakeEl(), new FakeEl('button')];
  const gone = vi.fn();
  Object.assign(splash, { querySelector: () => null, remove: gone, isConnected: true });
  Object.assign(play, { remove: vi.fn() });
  play.addEventListener('click', () => (play.disabled = true)); // three.html does this
  vi.stubGlobal('document', { ...fakeDocument(), getElementById: (id: string) => (id === 'boot-splash' ? splash : play) });
  vi.stubGlobal('window', { setTimeout, clearTimeout, devicePixelRatio: 2, innerWidth: 360, innerHeight: 780 });
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse'), addEventListener() {} }));
  vi.stubGlobal('navigator', nav);
  return { splash, play, gone };
}
const FAST = { deviceMemory: 8, hardwareConcurrency: 8, connection: { effectiveType: '4g' } };
const settle = () => new Promise((r) => setTimeout(r, 5));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
  live.show.mockClear();
});

it('a slow phone: Play on the photo answers at once and waits for the game; the 3D title is never fetched', async () => {
  const { splash, play, gone } = page({ ...FAST, connection: { effectiveType: '3g' } });
  const { runTitle3d } = await import('./titleFlow.ts');
  let gameIn = (): void => {};
  const done = vi.fn();
  void runTitle3d(document.body, new Promise<void>((ok) => (gameIn = ok))).then(done);
  await settle();
  expect(play.className).toBe('title3d-play');
  play.click();
  expect(splash.all().some((e) => e.textContent === 'Opening the door...')).toBe(true);
  await settle();
  expect(done).not.toHaveBeenCalled();
  gameIn();
  await new Promise((r) => setTimeout(r, 80));
  expect(done).toHaveBeenCalledOnce();
  expect(gone).not.toHaveBeenCalled(); // it stays until the game has a picture
  expect(live.show).not.toHaveBeenCalled();
});

it('a phone whose 3D title is late keeps the photo, also when that title still comes', async () => {
  vi.useFakeTimers();
  const { play } = page(FAST);
  vi.spyOn(performance, 'now').mockReturnValue(0);
  const { runTitle3d } = await import('./titleFlow.ts');
  const { LIVE_BY_MS } = await import('./titlePlan.ts');
  void runTitle3d(document.body, new Promise(() => {}));
  await vi.advanceTimersByTimeAsync(LIVE_BY_MS - 1);
  expect(play.className).toBe('');
  await vi.advanceTimersByTimeAsync(2);
  expect(play.className).toBe('title3d-play');
  live.come();
  await vi.advanceTimersByTimeAsync(50);
  expect(live.show).not.toHaveBeenCalled();
});
