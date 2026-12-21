import { afterEach, expect, it, vi } from 'vitest';
import { seedBarrowRoute, setWorldsRoute } from './worldsRoute.ts';

afterEach(() => setWorldsRoute(() => false));

it('offers one missing seed at a time, including on retry after cancelling', () => {
  const walk = vi.fn();
  setWorldsRoute(() => true, walk);
  for (const bag of [{}, {}, {turnip_seed: 1}, {potato:1}, {turnip:2}]) seedBarrowRoute(bag)?.();
  expect(walk.mock.calls.flat()).toEqual(['turnip_seed','turnip_seed','potato_seed','turnip_seed','potato_seed']);
  expect(seedBarrowRoute({turnip_seed:1,potato_seed:1})).toBeUndefined();
  expect(seedBarrowRoute({turnip:2,potato:1})).toBeUndefined();
});

it('leaves the tavern route alone and ignores a tap after leaving the square', () => {
  const walk = vi.fn();
  let here = false;
  setWorldsRoute(() => here, walk);
  expect(seedBarrowRoute({})).toBeUndefined();
  here = true;
  const offer = seedBarrowRoute({});
  here = false;
  offer?.();
  expect(walk).not.toHaveBeenCalled();
});
