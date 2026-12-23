import { beforeEach, describe, expect, it, vi } from 'vitest';

const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
/** A page load: the module starts fresh, the device keeps its storage. */
const load = async (): Promise<typeof import('./seasonOnce.ts')> => {
  vi.resetModules();
  return import('./seasonOnce.ts');
};
beforeEach(() => kept.clear());

describe('a season is announced once', () => {
  it('one message per load, and nothing on the next load once it was on screen', async () => {
    const a = await load();
    expect(a.claimSeason('midwinter-2026')).toBe(true);
    expect(a.claimSeason('midwinter-2026')).toBe(false);
    a.seasonShown('midwinter-2026');
    const b = await load();
    expect(b.claimSeason('midwinter-2026')).toBe(false);
    expect(b.claimSeason('midwinter-2027')).toBe(true);
  });
  it('claimed but never seen: it comes again on the next load', async () => {
    (await load()).claimSeason('midwinter-2026');
    expect((await load()).claimSeason('midwinter-2026')).toBe(true);
  });
  it('one run over the new year, and broken storage does no harm', async () => {
    const m = await load();
    expect(m.seasonRun('midwinter', Date.UTC(2026, 11, 20))).toBe('midwinter-2026');
    expect(m.seasonRun('midwinter', Date.UTC(2027, 0, 3))).toBe('midwinter-2026');
    kept.set('pb-season-said', '{oops');
    expect(m.claimSeason('x-1')).toBe(true);
  });
});
