import { afterEach, expect, it, vi } from 'vitest';
import { SkinnedMesh } from 'three';
import { MAKER_LOOK } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import * as figures from './blocky/figure.ts';
import { lookOf } from './look3d.ts';
import { buildSoon } from './figureQueue.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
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

it.each(['recover', 'fail again', 'leave'])('shows a real doll after a failed build and handles the retry: %s', (outcome) => {
  const f = frames();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(figures, 'blockyFigureReady').mockReturnValue(false);
  const fail = (): never => { throw new Error('doll failed'); };
  const acquire = vi.spyOn(figures, 'acquireBlockyFigure').mockImplementationOnce(fail);
  if (outcome === 'fail again') acquire.mockImplementationOnce(fail);
  const c = new Character(lookOf(MAKER_LOOK), { x: 0, y: 0 }, 100, 1, true);
  const body = c.root.children.find((o) => o instanceof SkinnedMesh) as SkinnedMesh;
  f.next();
  expect(acquire).toHaveBeenCalledOnce();
  expect(body.geometry.groups.length).toBeGreaterThan(0);
  const fallback = body.geometry;
  if (outcome === 'leave') c.dispose();
  f.next();
  expect(acquire).toHaveBeenCalledTimes(outcome === 'leave' ? 1 : 2);
  expect(body.geometry === fallback).toBe(outcome !== 'recover');
  expect(f.list).toHaveLength(0);
  if (outcome !== 'leave') c.dispose();
});
