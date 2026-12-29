import { expect, it } from 'vitest';
import { seasonWatch } from './seasonWatch.ts';

it('packs away festival pieces at midnight UTC, keeps snow in January and removes it in February', () => {
  const check = seasonWatch(Date.UTC(2026, 11, 29), null);
  expect(check(Date.UTC(2027, 0, 1))).toBeUndefined();
  const end = Date.UTC(2027, 0, 6);
  expect(check(end - 1)).toBeUndefined();
  const january = check(end);
  expect(january?.festive).toBe(false);
  expect(january?.snow).toBeGreaterThan(0);
  expect(check(end + 1)).toBeUndefined();
  expect(check(Date.UTC(2027, 0, 13))).toBeUndefined();
  expect(check(Date.UTC(2027, 1, 1))).toBeNull();
  expect(check(Date.UTC(2027, 1, 2))).toBeUndefined();
});

it('catches up in one frame after sleep and respects a forced look', () => {
  const start = Date.UTC(2027, 0, 5);
  const resume = Date.UTC(2027, 1, 5);
  expect(seasonWatch(start, null)(resume)).toBeNull();
  expect(seasonWatch(start, 'midwinter')(resume)).toBeUndefined();
});
