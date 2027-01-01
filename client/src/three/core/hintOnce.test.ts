import { expect, it } from 'vitest';
import { hintTracker } from './hintOnce.ts';

it('remembers each lesson independently across visits and reloads', () => {
  const data = new Map<string, string>();
  const storage = {
    get: (key: string) => data.get(key) ?? null,
    set: (key: string, value: string) => !!data.set(key, value),
    remove: (key: string) => data.delete(key),
  };
  const first = hintTracker(storage);
  expect(first('mine.geode')).toBe(true);
  expect(first('mine.geode')).toBe(false);
  expect(first('mine.rhythm')).toBe(true);
  expect(hintTracker(storage)('mine.geode')).toBe(false);
  expect(data.size).toBe(2);
});

it('skips optional advice when the device cannot remember it', () => {
  const first = hintTracker({ get: () => null, set: () => false, remove: () => {} });
  expect(first('mine.geode')).toBe(false);
});
