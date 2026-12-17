import { expect, it } from 'vitest';
import { pierProgress } from './pierTrail3d.ts';

const path = [0, 1, 2, 3].map(x => ({ x, y: x ? 2 : 1, z: 1 }));

it('tracks an actual crossing, including a pause on a stair and a repeated frame at the lamp', () => {
  let next = 0;
  const walk = (i: number) => next = pierProgress(path, next, path[i]!);
  expect([0, 1, 1, 2, 3, 3].map(walk)).toEqual([1, 2, 2, 3, 4, 4]);
});

it('does not count missing a plank or approaching the lantern from the water', () => {
  expect(pierProgress(path, 0, path[3]!)).toBe(0);
  expect(pierProgress(path, 1, path[2]!)).toBe(0);
  expect(pierProgress(path, 3, { ...path[3]!, y: 1 })).toBe(0);
  expect(pierProgress(path, 3, path[0]!)).toBe(1);
});
