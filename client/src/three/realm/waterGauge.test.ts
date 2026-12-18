import { expect, it } from 'vitest';
import { kindIndex, newGrid, R_AIR, R_STONE, R_WATER, realmWaterFlow, setCell } from '@pixel-hotel/shared';
import { waterGauge } from './waterGauge.ts';

function gauge() {
  const g = newGrid(2, 17, 16);
  const x = g.x0 + 5, z = g.z0 + 5;
  const post = { x, y: 7, z };
  const put = (y: number, cell: number, dx = 0) => setCell(g, x + dx, y, z, cell);
  put(7, kindIndex(g, 'rope_post'));
  put(6, kindIndex(g, 'dock_planks'));
  return { g, post, put };
}

const dry = { kind: 'dry', waterY: null, depth: 0 };

it('distinguishes a dry gauge from a removed post or a different deck', () => {
  const { g, post, put } = gauge();
  put(5, R_WATER, 1);
  expect(waterGauge(g, post)).toEqual(dry);
  put(6, kindIndex(g, 'planks'));
  expect(waterGauge(g, post)).toBeNull();
  put(6, kindIndex(g, 'dock_planks'));
  put(7, R_AIR);
  expect(waterGauge(g, post)).toBeNull();
});

it('reads the first exposed surface and stops at air or an intervening block', () => {
  const { g, post, put } = gauge();
  put(4, R_WATER);
  put(3, R_WATER);
  put(1, R_WATER);
  expect(waterGauge(g, post)).toEqual({ kind: 'source', waterY: 4, depth: 2 });
  expect(waterGauge(g, post, (_, y) => y === 5)).toEqual({ kind: 'flow', waterY: 5, depth: 3 });
  put(5, R_STONE);
  expect(waterGauge(g, post, () => true)).toEqual(dry);
});

it('tracks a dug channel, a dam and a restored stream without a saved reading', () => {
  const { g, post, put } = gauge();
  for (let dx = -2; dx <= 0; dx++) put(3, R_STONE, dx);
  // BIG-LAND-1b: the channel needs banks (open sides are drop-offs the stream would run to).
  for (let dx = -3; dx <= 0; dx++) for (const dz of [-1, 1]) setCell(g, post.x + dx, 4, post.z + dz, R_STONE);
  setCell(g, post.x - 3, 4, post.z, R_STONE);
  put(4, R_WATER, -2);
  const read = () => {
    const flow = realmWaterFlow(g, { plants: {} });
    return waterGauge(g, post, (x, y, z) => flow.some(c => c.x === x && c.y === y && c.z === z));
  };
  for (const dam of [R_STONE, R_AIR, R_STONE, R_AIR]) {
    put(4, dam, -1);
    expect(read()).toEqual(dam === R_AIR ? { kind: 'flow', waterY: 4, depth: 1 } : dry);
  }
});
