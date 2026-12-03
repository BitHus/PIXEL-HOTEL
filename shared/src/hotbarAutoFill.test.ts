import { describe, expect, it } from 'vitest';
import { hotbarAutoFill } from './hotbarAutoFill.ts';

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
