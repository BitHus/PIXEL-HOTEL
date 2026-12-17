import { expect, it } from 'vitest';
import { kindIndex, newGrid, R_AIR, R_STONE, R_WATER, setCell } from '@pixel-hotel/shared';
import { gaugeCast } from './gaugeCast.ts';

function fixture() {
  const g = newGrid(2, 17, 16);
  const post = { x: g.x0 + 5, y: 7, z: g.z0 + 5 };
  const put = (dx: number, dz: number, idx: number, y = 5) => setCell(g, post.x + dx, y, post.z + dz, idx);
  put(0, 0, kindIndex(g, 'rope_post'), 7);
  put(0, 0, kindIndex(g, 'dock_planks'), 6);
  const cast = (flow = false) => gaugeCast(g, { water: [] }, post, () => flow);
  return { post, put, cast };
}

it('leaves normal posts alone and never casts into runoff', () => {
  const { put, cast } = fixture();
  expect(cast()).toBe('Dry gauge.');
  expect(cast(true)).toBe('Flow only.');
  put(0, 0, R_STONE, 6);
  expect(cast()).toBeNull();
});

it('needs six connected surface cells and a clear bobber beside the post', () => {
  const { post, put, cast } = fixture();
  for (let x = 0; x < 5; x++) put(x, 0, R_WATER);
  put(-2, 0, R_WATER);
  put(0, 0, R_WATER, 4);
  expect(cast()).toBe('1 more water tile needed.');
  put(2, 1, R_WATER);
  expect(cast()).toEqual({ x: post.x + 1, y: 5, z: post.z });
  put(1, 0, R_STONE, 6);
  expect(cast()).toBe('No open water beside the post.');
  put(0, 1, R_WATER);
  expect(cast()).toEqual({ x: post.x, y: 5, z: post.z + 1 });
  put(0, 0, R_AIR, 7);
  expect(cast()).toBeNull();
});
