import { expect, it } from 'vitest';
import { kindIndex, newGrid, R_WATER, setCell, steps } from '@pixel-hotel/shared';
import { beaconPier } from './beaconPier.ts';

function pier() {
  const g = newGrid(1, 17, 16);
  const x = g.x0 + 2, z = g.z0 + 3;
  const put = (dx: number, y: number, kind: string, dz = 0) =>
    setCell(g, x + dx, y, z + dz, kind === 'water' ? R_WATER : kindIndex(g, kind));
  put(0, 2, 'grass');
  put(1, 3, 'landing_stairs@1');
  put(2, 3, 'dock_planks');
  put(2, 2, 'water');
  put(3, 3, 'planks');
  put(4, 3, 'sea_brick');
  put(4, 4, 'lantern_block');
  put(4, 5, 'terracotta_edge');
  put(4, 3, 'shell_tile', 1);
  put(4, 4, 'glass', 1);
  return { g, put, x, z, lantern: { x: x + 4, y: 4, z } };
}

it('previews stand cells from the bank to a lit tower, walkable both ways', () => {
  const { g, lantern, x, z } = pier();
  const path = beaconPier(g, lantern)!;
  expect(path).toEqual([0, 1, 2, 3].map(i => ({ x: x + i, y: i ? 4 : 3, z })));
  for (const [i, c] of path.entries()) for (const n of [path[i - 1], path[i + 1]]) {
    if (n) expect(steps(g, c).map(s => s.cell)).toContainEqual(n);
  }
});

it('loses the preview on demolition and regains it after repairs', () => {
  const { g, lantern, put } = pier();
  put(1, 3, 'air');
  expect(beaconPier(g, lantern)).toBeNull();
  put(1, 3, 'planks');
  expect(beaconPier(g, lantern)).toBeNull();
  put(1, 3, 'oak_stairs@3');
  expect(beaconPier(g, lantern)).toHaveLength(4);
  put(4, 5, 'air');
  expect(beaconPier(g, lantern)).toBeNull();
});

it('accepts a live stream directly under the planks but not a buried one', () => {
  const { g, lantern, x, z, put } = pier();
  put(2, 2, 'air');
  expect(beaconPier(g, lantern)).toBeNull();
  const flows = (a: number, b: number, c: number) => a === x + 2 && b === 1 && c === z;
  expect(beaconPier(g, lantern, flows)).toHaveLength(4);
  put(2, 2, 'stone');
  expect(beaconPier(g, lantern, flows)).toBeNull();
});

it('rejects blocked headroom, a missing bank, high ledges and diagonal gaps', () => {
  const { g, lantern, put } = pier();
  put(0, 5, 'stone');
  expect(beaconPier(g, lantern)).toBeNull();
  put(0, 5, 'air');
  put(0, 2, 'air');
  expect(beaconPier(g, lantern)).toBeNull();
  put(0, 1, 'grass');
  expect(beaconPier(g, lantern)).toBeNull();
  put(0, 2, 'grass');
  put(3, 3, 'air');
  put(3, 3, 'planks', 1);
  expect(beaconPier(g, lantern)).toBeNull();
});
