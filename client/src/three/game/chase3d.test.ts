// RB10 CHASE (3D store): the chased id is kept on the device; a part that comes in = one line, at most once a minute.
import { CHASE_LINE_GAP_MS, createNewPlayer, type Player } from '@pixel-hotel/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHASE_KEY, createChase3d } from './chase3d.ts';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const bag = (materials: Record<string, number>): Player => ({ ...createNewPlayer().player, materials }) as Player;

describe('RB10 chase3d', () => {
  it('keeps the chase on the device and drops an id nothing makes', () => {
    const c = createChase3d(() => {});
    c.set('jewel_plinth');
    expect(store.get(CHASE_KEY)).toBe('jewel_plinth');
    expect(createChase3d(() => {}).get()).toBe('jewel_plinth');
    c.set('crystal');
    expect(c.get()).toBeNull();
    expect(store.has(CHASE_KEY)).toBe(false);
  });

  it('one line per gain, a gain inside the minute waits and is said once the minute is over', () => {
    let now = 0;
    const said: string[] = [];
    const c = createChase3d((l) => said.push(l), () => now);
    c.onPlayer(bag({ marble: 1 }));
    c.set('jewel_plinth');
    expect(said).toEqual([]);
    now = 1000;
    c.onPlayer(bag({ marble: 2 }));
    expect(said).toEqual(['Marble 2 of 4']);
    now = 2000;
    c.onPlayer(bag({ marble: 3 }));
    expect(said).toHaveLength(1);
    now = 1000 + CHASE_LINE_GAP_MS + 100;
    vi.advanceTimersByTime(CHASE_LINE_GAP_MS);
    expect(said).toEqual(['Marble 2 of 4', 'Marble 3 of 4']);
  });
});
