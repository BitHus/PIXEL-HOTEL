import { describe, expect, it } from 'vitest';
import { takeOverTab, TAB_WAIT_MS, type TabDeps } from './tabGuard.ts';

/** Tabs that share one channel and one lock, like a browser; `asleep` tabs hear nothing. */
function browser() {
  const tabs: { ch: NonNullable<TabDeps['channel']>; asleep: boolean }[] = [];
  let lost: (() => void) | null = null;
  const waited: number[] = [];
  const tab = (): TabDeps & { sleep(): void } => {
    const me = { ch: null as unknown as NonNullable<TabDeps['channel']>, asleep: false };
    me.ch = { onmessage: null, postMessage: (data: unknown) => tabs.filter((t) => t !== me && !t.asleep).forEach((t) => queueMicrotask(() => t.ch.onmessage?.call({} as BroadcastChannel, { data } as MessageEvent))) };
    tabs.push(me);
    return {
      channel: me.ch,
      taken: async () => lost !== null,
      hold: (l) => {
        const before = lost;
        lost = l;
        before?.();
      },
      wait: (ms) => new Promise((ok) => setTimeout(() => (waited.push(ms), ok()), 100)), // far longer than the 2 ms a busy tab is late, as in real life (700 ms)
      sleep: () => void (me.asleep = true),
    };
  };
  return { tab, waited };
}

describe('takeOverTab', () => {
  it('the old tab has left before the new one goes on', async () => {
    const b = browser();
    const log: string[] = [];
    await takeOverTab(() => log.push('a left') > 0, b.tab());
    await takeOverTab(() => log.push('b left') > 0, b.tab());
    log.push('b opens');
    expect(log.indexOf('a left')).toBeLessThan(log.indexOf('b opens'));
    expect(log).not.toContain('b left');
  });
  it('three tabs: one that stopped earlier does not answer for the tab that still has to save', async () => {
    const b = browser();
    const log: string[] = [];
    let oldPlays = true;
    await takeOverTab(() => { const was = oldPlays; oldPlays = false; return was; }, b.tab());
    let saved = false;
    const second = b.tab();
    await takeOverTab(() => { saved = true; return true; }, second);
    expect(oldPlays).toBe(false);
    const hear = second.channel!.onmessage!; // the playing tab is busy: it hears the request a little later than the stopped one
    second.channel!.onmessage = (e) => void setTimeout(() => hear.call({} as BroadcastChannel, e), 2);
    await takeOverTab(() => false, { ...b.tab(), hold: () => log.push(saved ? 'saved in time' : 'too late') });
    log.push(saved ? 'saved' : 'not saved');
    expect(log).toEqual(['saved in time', 'saved']);
  });
  it('a sleeping tab never blocks the start, and loses the game all the same', async () => {
    const b = browser();
    let left = 0;
    const a = b.tab();
    await takeOverTab(() => ++left > 0, a);
    a.sleep();
    await takeOverTab(() => false, b.tab());
    expect(b.waited).toContain(TAB_WAIT_MS);
    expect(left).toBe(1);
  });
  it('no channel, or a lock that throws: the game still opens', async () => {
    const wait = () => new Promise<void>(() => {});
    await takeOverTab(() => false, { channel: null, taken: async () => false, hold: () => {}, wait });
    await takeOverTab(() => false, { channel: null, taken: () => Promise.reject(new Error('no')), hold: () => {}, wait });
  });
});
