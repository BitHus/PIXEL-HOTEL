import { expect, it } from 'vitest';
import { regularKey, type FurnitureItem, type TavernView } from '@pixel-hotel/shared';
import { warmRecipe, warmTaskOpen } from './warmRecipe.ts';

const stove: FurnitureItem = { uid: 1, typeId: 'stove', ownerId: 1, roomId: 1, x: 416, y: 96, facing: 'down', onItemUid: null };
const hatch = { ...stove, uid: 8, typeId: 'serving_hatch' };
const items = [stove, hatch];
const view: Pick<TavernView, 'roomId' | 'cooks' | 'stash'> = { roomId: 1, cooks: [], stash: [] };
const player = { seen: {}, materials: Object.freeze({ turnip: 1 }) };

it('uses the unfinished serving task only while the festival runs', () => {
  const task = { id: 'serve', have: 0, need: 2, done: false } as const;
  expect(warmTaskOpen({ open: true, tasks: [task] })).toBe(true);
  expect(warmTaskOpen({ open: false, tasks: [task] })).toBe(false);
  expect(warmTaskOpen({ open: true, tasks: [{ ...task, done: true, have: 2 }, { ...task, id: 'bough' }] })).toBe(false);
});

it('matches a real warm recipe and does not cook it or take its ingredients', () => {
  expect(warmRecipe(items, view, player)?.dish.id).toBe('roasted_turnip');
  expect(player.materials.turnip).toBe(1);
  expect(view.cooks).toEqual([]);
  expect(warmRecipe(items, view, { ...player, materials: {} })).toBeUndefined();
  expect(warmRecipe([stove], view, player)).toBeUndefined();
  expect(warmRecipe([hatch, { ...stove, roomId: 2 }], view, player)).toBeUndefined();
});

it('skips a busy stove and avoids duplicates in progress, in the bag and in the hatch', () => {
  const cooking = { ...view, cooks: [{ stoveUid: 1, food: 'roasted_turnip' as const, qty: 1, readyAt: 200 }] };
  expect(warmRecipe(items, cooking, player)).toBeUndefined();
  expect(warmRecipe([...items, { ...stove, uid: 2 }], cooking, player)).toBeUndefined();
  expect(warmRecipe(items, view, { ...player, materials: { turnip: 1, roasted_turnip: 1 } })).toBeUndefined();
  expect(warmRecipe(items, { ...view, stash: [{ pieceUid: 8, slot: 0, dish: 'roasted_turnip', plates: 1 }] }, player)).toBeUndefined();
});

it('keeps the last turnip for Fenna and offers the recipe when a second is found', () => {
  const entry = { count: 1, firstSeenAt: 1 };
  const seen = { [regularKey('fenna_dibble')]: entry, 'world_ask:fenna_dibble:turnip': entry };
  expect(warmRecipe(items, view, { ...player, seen })).toBeUndefined();
  expect(warmRecipe(items, view, { materials: { turnip: 2 }, seen })?.dish.id).toBe('roasted_turnip');
});
