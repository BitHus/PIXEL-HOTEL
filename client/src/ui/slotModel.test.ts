import { describe, expect, it } from 'vitest';
import { slotCountText, slotLabel, slotShowsPip } from './slotModel.ts';

describe('slot grammar', () => {
  it('count corner', () => {
    expect(slotCountText(0)).toBe('');
    expect(slotCountText(1)).toBe('');
    expect(slotCountText(1, true)).toBe('1');
    expect(slotCountText(99)).toBe('99');
    expect(slotCountText(100)).toBe('99+');
    expect(slotCountText(Number.NaN)).toBe('');
  });
  it('pip only for ranked', () => {
    expect(slotShowsPip('common')).toBe(false);
    expect(slotShowsPip(null)).toBe(false);
    expect(slotShowsPip('rare')).toBe(true);
    expect(slotShowsPip('legendary')).toBe(true);
  });
  it('label', () => {
    expect(slotLabel('Iron ore', 12, 'rare')).toBe('Iron ore (rare), 12');
    expect(slotLabel('Log', 1, 'common')).toBe('Log');
    expect(slotLabel('Gem', 3, 'ultra_rare')).toBe('Gem (ultra rare), 3');
  });
});
