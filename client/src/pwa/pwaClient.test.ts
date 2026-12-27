import { afterEach, expect, it, vi } from 'vitest';
import { checkForUpdate, latestVersion, runningBuild, setupPwa, type PwaDeps } from './pwaClient.ts';

const build = '1111111111ab1234';
const newer = '2222222222222222';

function game(worker = false, firstShown?: Promise<unknown>) {
  vi.useFakeTimers();
  const buttons = new Map<string, EventTarget>();
  const settings = new Map<string, () => void>();
  const chip = { hidden: true };
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    querySelector: (q: string) => q === 'meta[name="pb-build"]' ? { content: build } : null,
    createElement: () => new class extends EventTarget {
      setAttribute() {}
      append() {}
      set className(value: string) { buttons.set(value, this); }
    }(),
  });
  const win = Object.assign(new EventTarget(), { setInterval, clearInterval, setTimeout, clearTimeout });
  const reload = vi.fn();
  const waiting = { postMessage: vi.fn() };
  const sw = Object.assign(new EventTarget(), { register: vi.fn(async () => ({ waiting })) });
  const remote = { build, letters: [] };
  const request = vi.fn(async () => ({ ok: true, json: async () => ({ ...remote }) }));
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('navigator', { userAgent: 'test', ...(worker ? { serviceWorker: sw } : {}) });
  vi.stubGlobal('location', { hostname: 'localhost', protocol: 'https:', search: worker ? '?sw=1' : '', reload });
  vi.stubGlobal('fetch', request);
  const save = vi.fn(() => true);
  const quiet = vi.fn(() => true);
  const toast = vi.fn();
  const menu = { addSetting(name: () => string, click: () => void) {
    settings.set(name(), click);
    return {};
  } };
  const ui = { append(node: typeof chip) { Object.defineProperty(chip, 'hidden', { get: () => node.hidden }); } };
  setupPwa({ ui, menu, prod: true, saveBeforeReload: save, firstShown, quiet, toast } as unknown as PwaDeps);
  const click = (id: string) => buttons.get(`btn small pwa-update-${id}`)!.dispatchEvent(new Event('click'));
  return { chip, click, doc, quiet, reload, remote, request, save, settings, sw, toast, waiting };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('checks the running build without a worker, waits for quiet, and leaves Later in force until a manual check', async () => {
  const g = game();
  expect(runningBuild()).toBe(build);
  expect(await checkForUpdate()).toBe('current');
  expect(g.request).toHaveBeenCalledTimes(1);
  expect(g.request).toHaveBeenCalledWith('./version.json', expect.objectContaining({ cache: 'no-store' }));
  g.quiet.mockReturnValue(false);
  g.remote.build = newer;
  await vi.advanceTimersByTimeAsync(300_000);
  expect(latestVersion()?.build).toBe(newer);
  expect(g.chip.hidden).toBe(true);
  g.quiet.mockReturnValue(true);
  await vi.advanceTimersByTimeAsync(1000);
  expect(g.chip.hidden).toBe(false);
  g.click('later');
  await vi.advanceTimersByTimeAsync(300_000);
  expect(g.chip.hidden).toBe(true);
  g.settings.get('Check for updates')!();
  await vi.advanceTimersByTimeAsync(0);
  expect(g.chip.hidden).toBe(false);
  expect(g.reload).not.toHaveBeenCalled();
  g.save.mockReturnValueOnce(false);
  g.click('go');
  expect(g.reload).not.toHaveBeenCalled();
  g.click('go');
  g.click('go');
  expect(g.reload).toHaveBeenCalledTimes(1);
});

it('skips hidden polls, detects an update on return and removes a stale offer after rollback', async () => {
  const g = game();
  await checkForUpdate();
  g.doc.visibilityState = 'hidden';
  await vi.advanceTimersByTimeAsync(600_000);
  expect(g.request).toHaveBeenCalledTimes(1);
  g.remote.build = newer;
  g.doc.visibilityState = 'visible';
  g.doc.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(0);
  expect(g.chip.hidden).toBe(false);
  g.remote.build = build;
  expect(await checkForUpdate()).toBe('current');
  expect(g.chip.hidden).toBe(true);
  g.remote.build = '';
  expect(await checkForUpdate()).toBe('unavailable');
  expect(g.reload).not.toHaveBeenCalled();
});

it('never forces another tab to reload and handles a worker change and fallback timer only once', async () => {
  const g = game(true);
  g.remote.build = newer;
  await checkForUpdate();
  g.sw.dispatchEvent(new Event('controllerchange'));
  await vi.advanceTimersByTimeAsync(0);
  expect(g.reload).not.toHaveBeenCalled();
  g.click('go');
  expect(g.waiting.postMessage).toHaveBeenCalledTimes(1);
  g.sw.dispatchEvent(new Event('controllerchange'));
  await vi.advanceTimersByTimeAsync(5000);
  expect(g.save).toHaveBeenCalledTimes(1);
  expect(g.reload).toHaveBeenCalledTimes(1);
});

it('registers the worker (which fetches the whole game) only after the first place is shown', async () => {
  let shown = (): void => {};
  const g = game(true, new Promise<void>((done) => (shown = done)));
  await vi.advanceTimersByTimeAsync(5000);
  expect(g.sw.register).not.toHaveBeenCalled();
  shown();
  await vi.advanceTimersByTimeAsync(0);
  expect(g.sw.register).toHaveBeenCalledTimes(1);
});
