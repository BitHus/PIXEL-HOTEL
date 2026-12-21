// R21-GT-3: getPlacedCounts reads what stands in ALL your rooms (not the bag, not only the room you are in) and changes nothing.
import { expect, it } from 'vitest';
import { createNewPlayer, saveKey, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

it('counts furniture and blocks in every room, never the bag', async () => {
  const base: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
  const rooms = base.rooms.map((r) => (r.id === base.player.hotelRoomId ? { ...r, blocks: { '6,6': [{ id: 'dirt' as const, hits: 0, lastHitAt: 0 }, { id: 'stone' as const, hits: 0, lastHitAt: 0 }] } } : r));
  const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText({ ...base, rooms } as GameState, 0) }), () => 1000, () => 0.5).api;
  const before = JSON.stringify(api.snapshot());
  const n = await api.getPlacedCounts();
  const items = api.snapshot().items;
  expect(n.bar).toBe(items.filter((i) => i.typeId === 'bar' && i.roomId !== null).length);
  expect(n.bar).toBeGreaterThan(0);
  expect([n.dirt, n.stone]).toEqual([1, 1]);
  expect(JSON.stringify(api.snapshot())).toBe(before);
  await api.buyCatalog('bar');
  expect((await api.getPlacedCounts()).bar).toBe(n.bar);
});
