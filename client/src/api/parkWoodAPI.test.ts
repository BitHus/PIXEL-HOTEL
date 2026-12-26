// THE PARK (24 Dec 2026): pond and wood are one room. What the wide park gives back, and that river fish stay outside the pond's rewards.
import { expect, it } from 'vitest';
import {
  WOODS_CAST_REACH_PX, createNewPlayer, fishDone, giveBasicTools, saveKey, seededRng, toSaveText, woodsWaterAt, type Point,
} from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

function open() {
  const first = giveBasicTools({ ...createNewPlayer(undefined, 0), playerCreated: true }, 'rod');
  const storage = memoryStorage({ [saveKey()]: toSaveText(first, 0) });
  return LocalGameAPI.open(storage, () => 1000, seededRng(4)).api;
}

/** A river point and a dry bank within reach of it. */
function river(): { target: Point; from: Point } {
  for (let y = 16; y < 1700; y += 16) {
    for (let x = 16; x < 1580; x += 16) {
      if (woodsWaterAt({ x, y }) && !woodsWaterAt({ x, y: y - 48 })) return { target: { x, y }, from: { x, y: y - 48 } };
    }
  }
  throw new Error('no river');
}

it('shows the park wide but never writes the wide size into the save', async () => {
  const api = open();
  api.parkWide = true;
  const id = (await api.getPlayer()).lakesideRoomId;
  const { room } = await api.enterRoom(id);
  expect([room.w, room.h]).toEqual([50 * 32, 54 * 32]);
  const saved = api.snapshot().rooms.find((r) => r.id === id)!;
  expect([saved.w, saved.h]).toEqual([18 * 32, 12 * 32]);
});

it('fishes the river only from its bank in the park, as a wild line that ends when it is taken in', async () => {
  const api = open();
  api.parkWide = true;
  const { target, from } = river();
  expect(Math.hypot(target.x - from.x, target.y - from.y)).toBeLessThan(WOODS_CAST_REACH_PX);
  expect(await api.woodsFish(target, from)).toBeNull(); // not in the park
  await api.enterRoom((await api.getPlayer()).lakesideRoomId);
  await api.woodsVisit(true);
  expect(await api.woodsFish(target, { x: from.x, y: from.y - 900 })).toBeNull(); // too far
  const line = await api.woodsFish(target, from);
  expect(line && !fishDone(line)).toBe(true);
  expect(api.wildLine).toBe(true);
  await api.fishStop();
  expect(api.wildLine).toBe(false);
});
