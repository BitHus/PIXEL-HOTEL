import { afterEach, expect, it, vi } from 'vitest';
import { buildSoon } from './figureQueue.ts';

afterEach(() => vi.unstubAllGlobals());
const frames = (): { list: (() => void)[]; next: () => void } => {
  const list: (() => void)[] = [];
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => list.push(f));
  return { list, next: () => list.shift()?.() };
};

it('builds at once where there are no frames', () => {
  vi.stubGlobal('requestAnimationFrame', undefined);
  const build = vi.fn();
  buildSoon(build);
  expect(build).toHaveBeenCalledOnce();
});
it('slow dolls get a frame each, in order, and the queue stops when it is empty', () => {
  const f = frames();
  let now = 0;
  vi.stubGlobal('performance', { now: () => now });
  const done: number[] = [];
  for (const i of [1, 2, 3]) buildSoon(() => { done.push(i); now += 5; });
  expect(done).toEqual([]);
  f.next();
  expect(done).toEqual([1]);
  f.next();
  f.next();
  expect(done).toEqual([1, 2, 3]);
  expect(f.list).toHaveLength(0);
});
it('a doll that left is never built, a broken one does not stop the next', () => {
  const f = frames();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const gone = vi.fn();
  const last = vi.fn();
  const stop = buildSoon(gone);
  buildSoon(() => { throw new Error('x'); });
  buildSoon(last);
  stop();
  while (f.list.length) f.next();
  expect(gone).not.toHaveBeenCalled();
  expect(last).toHaveBeenCalledOnce();
});
