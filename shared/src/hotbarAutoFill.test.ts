import { describe, expect, it } from 'vitest';
import { hotbarAutoFill, hotbarBare, hotbarPutSlot } from './hotbarAutoFill.ts';
import { createNewPlayer } from './newPlayer.ts';

const inv = (hotbar: (string | null)[], bagMat: (string | null)[], materials: Record<string, number>) =>
  ({ hotbar, materials, bag: { furniture: [], materials: bagMat } }) as never;

describe('hotbarAutoFill (I2c)', () => {
  it('leaves seeds in the bag until the player chooses one', () => {
    const r = hotbarAutoFill(inv([null, null], ['wood', 'turnip_seed'], { wood: 4, turnip_seed: 2 }));
    expect(r).toEqual({ done: false, move: null });
    expect(hotbarPutSlot([null, null], 'turnip_seed', null)).toEqual({ slot: 0, move: true, evict: null });
  });
  it('can still move the first block after a live seed and respects a pinned seed', () => {
    const stock = { turnip_seed: 2, dirt: 3 };
    expect(hotbarAutoFill(inv([null, null], ['turnip_seed', 'dirt'], stock))).toEqual({ done: true, move: { from: { area: 'materials', index: 1 }, slot: 0 } });
    expect(hotbarAutoFill(inv(['turnip_seed', null], ['dirt'], stock))).toEqual({ done: true, move: null });
  });
  it('skips taken slots and empty counts', () => {
    const r = hotbarAutoFill(inv(['bench', null], ['turnip_seed', 'dirt'], { turnip_seed: 0, dirt: 3 }));
    expect(r.move).toEqual({ from: { area: 'materials', index: 1 }, slot: 1 });
  });
  it('does nothing without a block, and waits', () => {
    expect(hotbarAutoFill(inv([null], ['wood'], { wood: 4 }))).toEqual({ done: false, move: null });
  });
  it('does nothing with a full hotbar, and waits', () => {
    expect(hotbarAutoFill(inv(['bench', 'bench'], ['dirt'], { dirt: 1 }))).toEqual({ done: false, move: null });
  });
  it('is done when the hotbar already holds a seed or block', () => {
    expect(hotbarAutoFill(inv(['dirt', null], ['turnip_seed'], { dirt: 1, turnip_seed: 1 }))).toEqual({ done: true, move: null });
  });
});

describe('hotbarBare (LF9 / I2c)', () => {
  const bare = (hotbar: (string | null)[], materials: Record<string, number>, furniture: unknown[] = []) => hotbarBare({ hotbar, materials, furniture } as never);
  it('a new player (crops, wood and cloth only, empty hotbar) sees no empty slots', () => {
    expect(bare([null, null, null, null, null, null], { wood: 4, cloth: 2, turnip: 2, potato: 1 })).toBe(true);
  });
  it('the real new player is bare', () => {
    const s = createNewPlayer(undefined, 0);
    expect(hotbarBare({ hotbar: s.hotbar, materials: s.player.materials, furniture: s.items.filter((i) => i.roomId === null) })).toBe(true);
  });
  it('bag seeds alone keep the bar bare until pinned, blocks and furniture still show slots', () => {
    expect(bare([null, null], { turnip_seed: 1 })).toBe(true);
    expect(bare(['turnip_seed', null], { turnip_seed: 1 })).toBe(false);
    expect(bare([null, null], { dirt: 2 })).toBe(false);
    expect(bare([null, null], {}, [{ uid: 1, typeId: 'bench' }])).toBe(false);
  });
  it('a used-up seed (count 0) does not count; any filled slot shows the bar', () => {
    expect(bare([null], { turnip_seed: 0 })).toBe(true);
    expect(bare(['bench', null], {})).toBe(false);
  });
});

describe('hotbarPutSlot (bag 10 Dec: tap in the bag = onto the hotbar)', () => {
  const bar = (...ids: (string | null)[]): (string | null)[] => [...ids, ...Array<null>(6 - ids.length).fill(null)];
  it('already on the hotbar: its own slot, nothing moves', () => {
    expect(hotbarPutSlot(bar('chair', 'dirt'), 'dirt', null)).toEqual({ slot: 1, move: false, evict: null });
  });
  it('takes the first free slot', () => {
    expect(hotbarPutSlot(bar('chair', null, 'dirt'), 'stone', 0)).toEqual({ slot: 1, move: true, evict: null });
  });
  it('keeps the reserved tool slots free while it can', () => {
    expect(hotbarPutSlot(bar('a', 'b', 'c', 'd'), 'x', null, 1)).toEqual({ slot: 4, move: true, evict: null });
    // Only the reserved slot is free: replace the selected slot, else the last filled one.
    expect(hotbarPutSlot(bar('a', 'b', 'c', 'd', 'e'), 'x', 1, 1)).toEqual({ slot: 1, move: true, evict: 'b' });
    expect(hotbarPutSlot(bar('a', 'b', 'c', 'd', 'e'), 'x', null, 1)).toEqual({ slot: 4, move: true, evict: 'e' });
  });
  it('a full bar replaces the selected slot, else the last slot', () => {
    const full = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(hotbarPutSlot(full, 'x', 2)).toEqual({ slot: 2, move: true, evict: 'c' });
    expect(hotbarPutSlot(full, 'x', null)).toEqual({ slot: 5, move: true, evict: 'f' });
    expect(hotbarPutSlot(full, 'x', 9)).toEqual({ slot: 5, move: true, evict: 'f' });
  });
  it('an all-reserved empty bar still takes the first slot; an empty list = null', () => {
    expect(hotbarPutSlot(bar(), 'x', null, 6)).toEqual({ slot: 0, move: true, evict: null });
    expect(hotbarPutSlot([], 'x', null)).toBeNull();
  });
});

describe('hotbarPutSlot with a hidden last slot (narrow phone)', () => {
  it('never puts a thing in the hidden slot', () => {
    expect(hotbarPutSlot(['a', 'b', 'c', 'd', 'e', null], 'x', null, 0, 5)).toEqual({ slot: 4, move: true, evict: 'e' });
  });
  it('brings a thing out of the hidden slot', () => {
    expect(hotbarPutSlot(['a', null, null, null, null, 'x'], 'x', null, 0, 5)).toEqual({ slot: 1, move: true, evict: null, from: 5 });
  });
});
