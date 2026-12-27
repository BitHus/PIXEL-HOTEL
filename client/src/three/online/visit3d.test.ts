// BUG HUNT 27 DEC 14: a late visit answer never pulls you out of what you do now, never holds the door, and a visit that cannot open keeps
// the read-only guard of the visited room you are still in.
import { createNewPlayer, liveRoomKey, roomArrival, type GameAPI, type Room } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { createVisit3d } from './visit3d.ts';

const state = createNewPlayer(undefined, 0);
const suite = state.rooms.find((r) => r.id === state.player.hotelRoomId)!;

vi.mock('@pixel-hotel/shared', async (load) => ({ ...(await load<object>()), roomFromView: (v: { room: Room }) => ({ room: v.room, items: [] }), visitShowcases: () => new Map() }));

function rig() {
  const answers: (() => void)[] = [];
  const w = { room: suite as Room, away: false, canShow: true, opened: 0, shows: 0 };
  const api = { placeItem: async () => 'OWN SAVE' } as unknown as GameAPI;
  const visit = createVisit3d({
    api,
    cloud: { visitByName: (name) => new Promise((res) => answers.push(() => res({ ok: true, value: { view: { owner: { name }, room: { ...suite, id: -900 } } } as never }))) },
    me: { pos: roomArrival(suite), c: { walking: false } } as never,
    shownRoom: () => w.room,
    away: () => w.away,
    seats: { tap: () => false } as never,
    show: async (room, _items, _at, swapped) => {
      if (!w.canShow) return false;
      swapped?.();
      w.shows++;
      w.room = room;
      return true;
    },
    openSuite: async () => void w.opened++,
    attach: () => {},
    toast: () => {},
  });
  const own = async () => (await (api as unknown as { placeItem(): Promise<unknown> }).placeItem()) === 'OWN SAVE';
  return { w, visit, answers, own };
}

describe('createVisit3d', () => {
  it('walked on to the land while the answer was under way: nothing happens', async () => {
    const r = rig();
    const v = r.visit.visit('Bee');
    r.w.away = true;
    r.answers[0]!();
    expect(await v).toBe(false);
    expect([r.w.shows, r.visit.key, await r.own()]).toEqual([0, null, true]);
  });
  it('leaving a visited room does not wait for the next visit, whose answer is then dropped', async () => {
    const r = rig();
    const first = r.visit.visit('Bee');
    r.answers[0]!();
    expect(await first).toBe(true);
    expect(r.visit.key).toBe(liveRoomKey('Bee'));
    const second = r.visit.visit('Cat');
    await r.visit.leave();
    expect(r.w.opened).toBe(1);
    r.answers[1]!();
    expect(await second).toBe(false);
    expect(r.w.shows).toBe(1);
  });
  it('a next room that cannot open now leaves the guard of this visited room on', async () => {
    const r = rig();
    const first = r.visit.visit('Bee');
    r.answers[0]!();
    await first;
    expect(await r.own()).toBe(false);
    r.w.canShow = false;
    const second = r.visit.visit('Cat');
    r.answers[1]!();
    expect(await second).toBe(false);
    expect(r.visit.key).toBe(liveRoomKey('Bee'));
    expect(await r.own()).toBe(false);
  });
});
