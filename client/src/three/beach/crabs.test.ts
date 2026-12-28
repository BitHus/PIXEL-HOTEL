import { expect, it } from 'vitest';
import { beachCell, beachCoast, beachHeight } from '@pixel-hotel/shared';
import { CRAB_ROOM, CRAB_SCARE, CRAB_SWAY, CRABS, crabZ, stepCrab, type Crab } from './crabs.ts';

const still: Crab = { run: 0, hide: 0 };
it('wherever it runs a crab is on open flat sand', () => {
  for (const [x, z] of CRABS) for (let d = -CRAB_SWAY - CRAB_ROOM; d <= CRAB_SWAY + CRAB_ROOM; d += 0.1) {
    const at = crabZ(x + d, z);
    expect(at).toBeLessThan(beachCoast(x + d));
    expect(['sand', 'sea']).toContain(beachCell(Math.floor(x + d), Math.floor(at))); // (a shore cell counts as sea when its middle is wet)
    expect(beachHeight(x + d, at)).toBe(0);
  }
});
it('runs away from you, digs in at the end of its room, comes out and goes home once you are gone', () => {
  let c = still;
  let me = 9;
  for (let i = 0; i < 55; i++) c = stepCrab(c, 10, 5, { x: (me += 4 / 60), z: 5 }, 1 / 60);
  expect(c.run).toBe(CRAB_ROOM);
  expect(c.hide).toBeGreaterThan(0.9);
  for (let i = 0; i < 600; i++) c = stepCrab(c, 10, 5, { x: 30, z: 5 }, 1 / 60);
  expect(c.run).toBe(0);
  expect(c.hide).toBeLessThan(0.01);
});
it('keeps ahead of a walker at first and minds nobody far off', () => {
  let c = still;
  for (let i = 0; i < 30; i++) c = stepCrab(c, 10, 5, { x: 8.2 + (4 * i) / 60, z: 5 }, 1 / 60);
  expect(10 + c.run - (8.2 + 2)).toBeGreaterThan(1.5);
  expect(stepCrab(still, 10, 5, { x: 10 + CRAB_SCARE + 0.1, z: 5 }, 0.1)).toEqual(still);
});
