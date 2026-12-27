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
      wait: (ms) => new Promise((ok) => setTimeout(() => (waited.push(ms), ok()), 5)),
      sleep: () => void (me.asleep = true),
    };
  };
  return { tab, waited };
}

describe('takeOverTab', () => {
  it('the old tab has left before the new one goes on', async () => {
    const b = browser();
    const log: string[] = [];
    await takeOverTab(() => log.push('a left'), b.tab());
    await takeOverTab(() => log.push('b left'), b.tab());
    log.push('b opens');
    expect(log.indexOf('a left')).toBeLessThan(log.indexOf('b opens'));
    expect(log).not.toContain('b left');
  });
  it('a sleeping tab never blocks the start, and loses the game all the same', async () => {
    const b = browser();
    let left = 0;
    const a = b.tab();
    await takeOverTab(() => left++, a);
    a.sleep();
    await takeOverTab(() => {}, b.tab());
    expect(b.waited).toContain(TAB_WAIT_MS);
    expect(left).toBe(1);
  });
  it('no channel, or a lock that throws: the game still opens', async () => {
    const wait = () => new Promise<void>(() => {});
    await takeOverTab(() => {}, { channel: null, taken: async () => false, hold: () => {}, wait });
    await takeOverTab(() => {}, { channel: null, taken: () => Promise.reject(new Error('no')), hold: () => {}, wait });
  });
});
