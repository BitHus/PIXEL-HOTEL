import { describe, expect, it } from 'vitest';
import { getBlockType } from '@pixel-hotel/shared';
import { BED_SIZES, gardenBlock, gardenBorder } from './gardenBorder.ts';

describe('garden border planner', () => {
  it('only offers the two full-size garden blocks, never seeds or partial shapes', () => {
    for (const id of ['hedge_block', 'cobblestone']) {
      expect(gardenBlock(id)).toBe(true);
      expect(getBlockType(id).shape ?? 'full').toBe('full');
    }
    for (const id of ['hedge_block_seed', 'firefly_hedge', 'stone_slab', 'plank_fence', 'roof_tiles']) expect(gardenBlock(id)).toBe(false);
  });

  it('counts each corner once and leaves the middle clear at every size', () => {
    for (const size of BED_SIZES) {
      const [w, h] = size;
      const plan = gardenBorder(size, 0);
      expect(plan.needed).toBe(2 * w + 2 * h - 4);
      expect(plan.short).toBe(plan.needed);
      expect(plan.inside).toBe((w - 2) * (h - 2));
      for (let y = 0; y < h; y++) {
        const row = plan.cells.slice(y * w, (y + 1) * w);
        expect(row.filter((cell) => cell === 'inside')).toHaveLength(y === 0 || y === h - 1 ? 0 : w - 2);
        expect(row[0]).toBe('missing');
        expect(row[w - 1]).toBe('missing');
      }
    }
  });

  it('marks available pieces, shortages and a full bag without counting the inside', () => {
    const plan = gardenBorder(BED_SIZES[0], 7);
    expect(plan).toMatchObject({ needed: 10, short: 3, inside: 2 });
    expect(plan.cells.filter((cell) => cell === 'owned')).toHaveLength(7);
    for (const have of [10, 52]) {
      const full = gardenBorder(BED_SIZES[0], have);
      expect(full.short).toBe(0);
      expect(full.cells).not.toContain('missing');
    }
  });
});
