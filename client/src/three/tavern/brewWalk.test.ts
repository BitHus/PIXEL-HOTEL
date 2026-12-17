import { expect, it } from 'vitest';
import type { FurnitureItem, TavernView } from '@pixel-hotel/shared';
import { brewWalk } from './brewWalk.ts';

const near: FurnitureItem = { uid: 3, typeId: 'brewing_barrel', roomId: 1, ownerId: 1, x: 100, y: 120, facing: 'down', onItemUid: null };
const far = { ...near, uid: 1, x: 400 };
const cellar = { ...near, uid: 2, roomId: 2, x: 101 };
const items = [far, cellar, near];
const view: Pick<TavernView, 'roomId' | 'brews' | 'tray' | 'serveQueue' | 'toTap'> = {
  roomId: 1, brews: [], tray: [], serveQueue: [],
};
const bag = { turnip: 2, potato: 1 };
const busy = { ...view, brews: [{ barrelUid: 3, drink: 'root_ale' as const, readyAt: 0 }] };

it('walks only to free barrels here, skipping even finished brews until collected', () => {
  expect(brewWalk(items, view, bag, 'root_ale', false, near)).toBe(near);
  expect(brewWalk(items, busy, bag, 'root_ale', false, near)).toBe(far);
  expect(brewWalk(items, busy, bag, 'root_ale', false, near, near.uid)).toBeUndefined();
  expect(brewWalk([cellar], view, bag, 'root_ale', false, near)).toBeUndefined();
});

it('keeps serving and ingredient changes ahead of a planned brew', () => {
  for (const change of [{ toTap: true }, { tray: [{ item: 'root_ale' as const }] }, { serveQueue: [-1] }]) {
    expect(brewWalk(items, { ...view, ...change }, bag, 'root_ale', false, near)).toBeUndefined();
  }
  expect(brewWalk(items, view, { turnip: 2 }, 'root_ale', false, near)).toBeUndefined();
});
