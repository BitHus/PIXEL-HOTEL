import { afterEach, expect, it, vi } from 'vitest';
import { createLakeClock } from './lakeClock.ts';

afterEach(() => { vi.useRealTimers(); });

it('counts sleep towards tree growth and refreshes expired spots once per reading', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(1000);
  const clock = createLakeClock();
  clock.read(2000);
  vi.setSystemTime(2999);
  expect(clock.regrowLeft(2000)).toBe(1);
  expect(clock.regrowLeft(null)).toBeNull();
  expect(clock.spotsDue()).toBe(false);
  vi.setSystemTime(3000);
  expect(clock.regrowLeft(2000)).toBeNull();
  vi.setSystemTime(60000);
  expect(clock.regrowLeft(2000)).toBeNull();
  expect(clock.spotsDue()).toBe(true);
  expect(clock.spotsDue()).toBe(false);
  clock.read(undefined);
  vi.setSystemTime(90000);
  expect(clock.spotsDue()).toBe(false);
});
