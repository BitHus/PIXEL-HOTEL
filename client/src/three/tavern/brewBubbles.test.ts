import { Group } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { machineStates, type FurnitureItem } from '@pixel-hotel/shared';
import type { Particles3d } from '../core/particles3d.ts';
import { BrewBubbles } from './brewBubbles.ts';

afterEach(() => { vi.unstubAllGlobals(); });

function setup(n = 1) {
  const items = Array.from({ length: n }, (_, uid): FurnitureItem => ({
    uid, typeId: 'brewing_barrel', roomId: 1, ownerId: 1, x: 0, y: 0, facing: 'down', onItemUid: null,
  }));
  const models = items.map(i => {
    const g = new Group();
    g.position.set(i.uid, 0, 5);
    return g;
  });
  const room = { items, model: (uid: number) => models[uid] };
  const brews = items.map(i => ({ barrelUid: i.uid, drink: 'root_ale' as const, readyAt: 1000 }));
  const bubbles = new BrewBubbles();
  const one = vi.fn<Particles3d['one']>(() => true);
  const sync = (now: number) => bubbles.sync(room, 1, machineStates({ cooks: [], brews }, now));
  const second = (effects: 'light' | 'full' = 'full') => {
    for (let i = 0; i < 20; i++) bubbles.emit({ effects, one }, 0.05);
  };
  return { room, bubbles, one, sync, second };
}

it('follows an active airlock through refreshes and stops for the ready mug', () => {
  const { room, bubbles, one, sync, second } = setup(3);
  room.items[1]!.roomId = 2;
  room.items[2]!.typeId = 'stove';
  for (let i = 0; i < 20; i++) {
    sync(999);
    bubbles.emit({ effects: 'light', one }, 0.05);
  }
  expect(one).toHaveBeenCalledExactlyOnceWith(expect.anything(), 0, 1.38, 5);
  one.mockClear();
  sync(1000);
  second();
  expect(one).not.toHaveBeenCalled();
});

it('shares the particle allowance across vats and clears on leaving', () => {
  const { bubbles, one, sync, second } = setup(12);
  sync(1);
  second();
  second('light');
  expect(one.mock.calls.map(([, x]) => x)).toEqual(Array.from({ length: 12 }, (_, i) => i));
  bubbles.clear();
  second();
  expect(one).toHaveBeenCalledTimes(12);
});

it('skips decorative bubbles with reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const { one, sync, second } = setup();
  sync(1);
  second();
  expect(one).not.toHaveBeenCalled();
});
