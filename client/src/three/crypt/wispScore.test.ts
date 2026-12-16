import { expect, it } from 'vitest';
import { wispFloorNote, wispResult } from './wispScore.ts';

it('distinguishes a first finish, a tie and a faster or slower retry at tick precision', () => {
  expect(wispResult(25_000, undefined)).toBe('Wisps 3/3 · 25.0s');
  expect(wispResult(6400, 6400)).toBe('6.4s · Tied best');
  expect(wispResult(6300, 6400)).toBe('6.3s · 0.1s faster');
  expect(wispResult(7200, 6400)).toBe('7.2s · 0.8s slower');
});

it('only adds a floor record after a completed chase', () => {
  expect(wispFloorNote(2, 6400)).toBe('Wisps · Floor 2 best 6.4s');
  expect(wispFloorNote(3, undefined)).toBeNull();
});
