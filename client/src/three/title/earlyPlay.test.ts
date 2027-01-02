import { expect, it, vi } from 'vitest';
import { runTitle3d, titleGone, titleWait } from './titleFlow.ts';

it('an early Play skips renderer construction, waits for readiness once and covers the return from the maker', async () => {
  vi.useFakeTimers();
  try {
    const splash = { isConnected: true, classList: { add: vi.fn(), remove: vi.fn() }, remove: vi.fn() };
    const play = { disabled: true, remove: vi.fn() };
    vi.stubGlobal('document', { body: {}, getElementById: (id: string) => id === 'boot-play' ? play : splash });
    vi.stubGlobal('window', { setTimeout, clearTimeout });
    let ready = () => {};
    const wait = new Promise<void>((resolve) => { ready = resolve; });
    const first = runTitle3d(document.body, wait);
    const settled = vi.fn();
    void first.then(settled);
    expect(runTitle3d()).toBe(first);
    expect(play.remove).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(10000);
    expect(splash.remove).not.toHaveBeenCalled();
    expect(settled).not.toHaveBeenCalled();
    ready();
    await first;
    // The main bundle is in, but a saved mine or crypt may still be downloading.
    await vi.advanceTimersByTimeAsync(30_000);
    expect(splash.classList.add).not.toHaveBeenCalledWith('coming');
    expect(splash.remove).not.toHaveBeenCalled();
    titleGone();
    titleWait();
    await vi.advanceTimersByTimeAsync(500);
    expect(splash.remove).not.toHaveBeenCalled();
    titleGone();
    await vi.advanceTimersByTimeAsync(500);
    expect(splash.remove).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
