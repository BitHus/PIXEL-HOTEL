import { expect, it } from 'vitest';
import { DUNGEON_BLOCK as U, type WispCourse } from '@pixel-hotel/shared';
import { wispReturn } from './wispReturn.ts';

const cols = 20;
const point = (c: number, r: number) => ({ x: (c + 0.5) * U, y: (r + 0.5) * U });
// Maximum generated course, turning south at index 9.
const course: WispCourse = {
  path: Array.from({ length: 18 }, (_, i) => point(1 + Math.min(i, 9), 1 + Math.max(i - 9, 0))),
  stops: [2, 8, 17],
};
const seen = new Set(Array.from({ length: cols * 12 }, (_, i) => i));

it('retraces the longest course from the finish, excluding the first light and spawn approach', () => {
  expect(wispReturn(course, point(10, 9), cols, seen)).toEqual([17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  expect(wispReturn(course, point(3, 1), cols, seen)).toEqual([]);
  expect(wispReturn(course, point(2, 1), cols, seen)).toEqual([]);
});

it('joins the nearest tile up to 2.5 tiles away and prefers the start on ties', () => {
  expect(wispReturn(course, point(5, 3.5), cols, seen)).toEqual([4, 3]);
  expect(wispReturn(course, point(5, 3.51), cols, seen)).toEqual([]);
  expect(wispReturn(course, point(5.5, 1), cols, seen)).toEqual([4, 3]);
});

it('stops at the first unexplored tile, even if the course beyond it was seen', () => {
  const explored = new Set(seen);
  explored.delete(2 * cols + 10);
  expect(wispReturn(course, point(10, 4), cols, explored)).toEqual([12, 11]);
  expect(wispReturn(course, point(10, 2), cols, explored)).toEqual([]);
});
