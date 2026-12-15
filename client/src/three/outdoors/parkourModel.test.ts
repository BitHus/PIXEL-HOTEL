import { describe, expect, it } from 'vitest';
import { PARK_COURSE, PK_BLOCK } from '@pixel-hotel/shared';
import { flagSpot, flagsGeometry, PAD_BLOCK_IDS, padBlocks, triangles } from './parkourModel.ts';

describe('parkour course look (D13)', () => {
  it('every pad is a full stack of blocks, the top block sits at the pad height', () => {
    const blocks = padBlocks(PARK_COURSE);
    expect(blocks.length).toBe(PARK_COURSE.pads.reduce((n, p) => n + p.nx * p.nz * p.level, 0));
    for (const p of PARK_COURSE.pads) {
      const mine = blocks.filter((b) => Math.abs(b.x - p.x) < (p.nx * PK_BLOCK) / 2 && Math.abs(b.z - p.z) < (p.nz * PK_BLOCK) / 2);
      const top = Math.max(...mine.map((b) => b.y + PK_BLOCK / 2));
      expect(top).toBeCloseTo(p.level * PK_BLOCK);
    }
  });
  it('budget: at most 40 blocks (3 instanced draw calls), flags one mesh under 700 triangles', () => {
    const blocks = padBlocks(PARK_COURSE);
    expect(blocks.length).toBeLessThanOrEqual(40);
    expect(new Set(blocks.map((b) => b.id)).size).toBeLessThanOrEqual(PAD_BLOCK_IDS.length);
    const g = flagsGeometry(PARK_COURSE);
    expect(triangles(g)).toBeLessThan(700);
    // Draw calls on the course: the block kinds + flags + shadow + puff.
    expect(PAD_BLOCK_IDS.length + 3).toBeLessThanOrEqual(6);
  });
  it('a flag pole stands on its pad, near the edge', () => {
    PARK_COURSE.pads.forEach((p, i) => {
      const s = flagSpot(PARK_COURSE, i);
      expect(Math.abs(s.x - p.x)).toBeLessThan((p.nx * PK_BLOCK) / 2);
      expect(Math.abs(s.z - p.z)).toBeLessThan((p.nz * PK_BLOCK) / 2);
      expect(s.y).toBeCloseTo(p.level * PK_BLOCK);
    });
  });
});
