import { expect, it } from 'vitest';
import { DUNGEON_BLOCK } from '../config.ts';
import { generateFloor } from './generate.ts';
import { blockAt, onFloor, solidPropAt } from './grid.ts';
import { chaseWisp, freshWisps, wispCourse, WISP_TIME_MS } from './wispTrail.ts';

const floor = (seed: number) => ({ ...generateFloor(seed, 1), floor: 1, maxFloors: 5, place: 'crypt' as const });

it('connects three accessible lights without crossing stairs or walls or changing the floor', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const run = floor(seed);
    const copy = JSON.stringify(run);
    const course = wispCourse(run)!;
    expect(course).toEqual(wispCourse(run));
    expect(JSON.stringify(run)).toBe(copy);
    expect(course.stops).toHaveLength(3);
    for (const [i, p] of course.path.entries()) {
      const { c, r } = blockAt(p);
      expect(onFloor(run.map, p) && !solidPropAt(run.map, c, r)).toBe(true);
      expect({ c, r }).not.toEqual(run.map.exit);
      const prev = course.path[i - 1];
      if (prev) expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBe(DUNGEON_BLOCK);
    }
  }
});

it('starts on contact, counts in order, permits retries and finishes once on the last tick', () => {
  const course = wispCourse(floor(1))!;
  const at = (i: number) => course.path[course.stops[i]!]!;
  const wait = freshWisps();
  expect(chaseWisp(course, wait, at(1), 0)).toBe(wait);
  const a = chaseWisp(course, wait, at(0), 500);
  expect(chaseWisp(course, a, at(0), 600)).toBe(a);
  expect(chaseWisp(course, a, at(1), 501 + WISP_TIME_MS)).toEqual(wait);
  const b = chaseWisp(course, a, at(1), 700);
  const last = chaseWisp(course, b, at(2), 500 + WISP_TIME_MS);
  expect(last).toEqual({ taken: 3, start: 500, finish: 500 + WISP_TIME_MS, bestMs: WISP_TIME_MS });
  expect(chaseWisp(course, last, at(2), 80000)).toBe(last);
  expect(chaseWisp(course, last, at(1), 81000)).toBe(last);
  expect(chaseWisp(course, last, at(0), 82000)).toEqual({ taken: 1, start: 82000, bestMs: WISP_TIME_MS });
});

it('retains the fastest elapsed time across slower attempts and timeouts until the floor resets', () => {
  const course = wispCourse(floor(2))!;
  let race = freshWisps();
  function touch(index: number, time: number) {
    race = chaseWisp(course, race, course.path[course.stops[index]!]!, time);
  }
  function complete(start: number, duration: number) {
    touch(0, start);
    touch(1, start + duration / 2);
    touch(2, start + duration);
  }
  complete(1000, 5000);
  expect(race.bestMs).toBe(5000);
  complete(10000, 7000);
  expect(race).toEqual({ taken: 3, start: 10000, finish: 17000, bestMs: 5000 });
  touch(0, 20000);
  touch(1, 20000 + WISP_TIME_MS + 1);
  expect(race).toEqual({ taken: 0, start: 0, bestMs: 5000 });
  complete(60000, 4000);
  expect(race.bestMs).toBe(4000);
  expect(freshWisps().bestMs).toBeUndefined();
});

it('skips daily, mine, final floors and sealed maps', () => {
  const r = floor(1);
  expect(wispCourse({ ...r, daily: { day: 1, twist: 'dark' } })).toBeNull();
  expect(wispCourse({ ...r, place: 'mine' })).toBeNull();
  expect(wispCourse({ ...r, floor: 5 })).toBeNull();
  expect(wispCourse({ ...r, map: { ...r.map, blocks: [] } })).toBeNull();
});
