import { expect, it } from 'vitest';
import { createNewPlayer } from './index.ts';
import type { GameState } from './gameState.ts';
import { placedPlaces } from './placedPlaces.ts';

const base = createNewPlayer(undefined, 0);
const hotel = base.player.hotelRoomId;
const shop = base.player.shopRoomId;
const item = (uid: number, typeId: string, roomId: number | null, more: object = {}): GameState['items'][number] =>
  ({ uid, typeId, ownerId: base.player.id, roomId, x: 0, y: 0, facing: 'down', onItemUid: null, ...more }) as GameState['items'][number];

it('names every room a piece stands in, never the bag or a piece of somebody else', () => {
  const items = [item(1, 'bar_stool', shop), item(2, 'bar_stool', shop), item(3, 'bar_stool', hotel), item(4, 'bar_stool', null), item(5, 'bar_stool', shop, { ownerId: 999 })];
  const p = placedPlaces({ ...base, items }).bar_stool!;
  expect(p.find((x) => x.roomId === shop)).toEqual({ roomId: shop, kind: 'shop', count: 2 });
  expect(p.find((x) => x.roomId === hotel)).toEqual({ roomId: hotel, kind: 'hotel', count: 1 });
  expect(p).toHaveLength(2);
  expect(placedPlaces({ ...base, items: [item(4, 'bar_stool', null)] }).bar_stool).toBeUndefined();
});

it('counts blocks in a stack and a thing on a shelf, not the fish a plaque only names', () => {
  const cell = (id: string) => ({ id, hits: 0, lastHitAt: 0 });
  const rooms = base.rooms.map((r) => (r.id === hotel ? { ...r, blocks: { '6,6': [cell('stone'), cell('dirt'), cell('stone')] } } : r)) as GameState['rooms'];
  const items = [item(1, 'curio_shelf', shop, { shown: { ids: ['pearl', null, null] } }), item(2, 'best_catch_plaque', shop, { shown: { ids: ['carp'] } })];
  const p = placedPlaces({ ...base, rooms, items });
  expect(p.stone).toEqual([{ roomId: hotel, kind: 'hotel', count: 2 }]);
  expect(p.pearl).toEqual([{ roomId: shop, kind: 'shop', count: 1 }]);
  expect(p.carp).toBeUndefined();
});
