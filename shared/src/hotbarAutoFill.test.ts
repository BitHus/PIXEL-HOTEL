import { describe, expect, it } from 'vitest';
import { hotbarAutoFill, hotbarBare } from './hotbarAutoFill.ts';
import { createNewPlayer } from './newPlayer.ts';

const inv = (hotbar: (string | null)[], bagMat: (string | null)[], materials: Record<string, number>) =>
  ({ hotbar, materials, bag: { furniture: [], materials: bagMat } }) as never;

describe('hotbarAutoFill (I2c)', () => {
  it('puts the first bag seed into the first free slot', () => {
    const r = hotbarAutoFill(inv([null, null], ['wood', 'turnip_seed'], { wood: 4, turnip_seed: 2 }));
    expect(r.move).toEqual({ from: { area: 'materials', index: 1 }, slot: 0 });
    expect(r.done).toBe(true);
  });
  it('skips taken slots and empty counts', () => {
    const r = hotbarAutoFill(inv(['bench', null], ['turnip_seed', 'dirt'], { turnip_seed: 0, dirt: 3 }));
    expect(r.move).toEqual({ from: { area: 'materials', index: 1 }, slot: 1 });
  });
  it('does nothing without a seed or block, and waits', () => {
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
  it('the first seed, block or unplaced furniture brings the slots back', () => {
    expect(bare([null, null], { turnip_seed: 1 })).toBe(false);
    expect(bare([null, null], { dirt: 2 })).toBe(false);
    expect(bare([null, null], {}, [{ uid: 1, typeId: 'bench' }])).toBe(false);
  });
  it('a used-up seed (count 0) does not count; any filled slot shows the bar', () => {
    expect(bare([null], { turnip_seed: 0 })).toBe(true);
    expect(bare(['bench', null], {})).toBe(false);
  });
});
