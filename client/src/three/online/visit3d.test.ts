// BUG HUNT 27 DEC 14: a late visit answer never pulls you out of what you do now, never holds the door, and a visit that cannot open keeps
// the read-only guard of the visited room you are still in.
import { createNewPlayer, LIVE_REPORT_LEFT_MS, liveRoomKey, roomArrival, type GameAPI, type Room } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { createVisit3d } from './visit3d.ts';

const state = createNewPlayer(undefined, 0);
const suite = state.rooms.find((r) => r.id === state.player.hotelRoomId)!;

vi.mock('@pixel-hotel/shared', async (load) => ({ ...(await load<object>()), roomFromView: (v: { room: Room }) => ({ room: v.room, items: [] }), visitShowcases: () => new Map() }));

function rig() {
  const answers: (() => void)[] = [];
  const w = { now: 0, attached: null as { exit(): void } | null, room: suite as Room, away: false, canShow: true, opened: 0, shows: 0 };
  const api = { placeItem: async () => 'OWN SAVE' } as unknown as GameAPI;
  const visit = createVisit3d({
    api,
    cloud: { visitByName: (name) => new Promise((res) => answers.push(() => res({ ok: true, value: { code: `CODE_${name}`, view: { owner: { name }, room: { ...suite, id: -900 } } } as never }))) },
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
    attach: (v) => void (w.attached = v),
    now: () => w.now,
    toast: () => {},
  });
  const own = async () => (await (api as unknown as { placeItem(): Promise<unknown> }).placeItem()) === 'OWN SAVE';
  return { w, visit, answers, own };
}

describe('createVisit3d', () => {
  it('lets Rooms show a refusal inline and ignores a second tap while waiting', async () => {
    const r = rig();
    const error = vi.fn();
    const first = r.visit.visit('Bee', error);
    expect(await r.visit.visit('Bee', error)).toBe(false);
    expect(r.answers).toHaveLength(1);
    r.w.canShow = false;
    r.answers[0]!();
    expect(await first).toBe(false);
    expect(error).toHaveBeenCalledOnce();
    expect(r.visit.key).toBeNull();
  });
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
  it('the visited room can be reported inside and for 5 minutes after leaving; the next visit replaces it', async () => {
    const r = rig();
    const first = r.visit.visit('Bee');
    expect(r.visit.reportable).toBeNull();
    r.answers[0]!();
    await first;
    expect(r.visit.reportable).toEqual({ code: 'CODE_Bee', owner: 'Bee', inside: true });
    r.w.now = 1_000;
    r.w.attached!.exit(); // places3d ends the visit: walked out, or put out by a closed door
    r.w.now += LIVE_REPORT_LEFT_MS;
    r.w.attached!.exit(); // another place change later does not start the clock again
    expect(r.visit.reportable).toEqual({ code: 'CODE_Bee', owner: 'Bee', inside: false });
    r.w.now += 1;
    expect(r.visit.reportable).toBeNull();
    const second = r.visit.visit('Cat');
    r.answers[1]!();
    await second;
    expect(r.visit.reportable).toMatchObject({ code: 'CODE_Cat', inside: true });
  });
  it('a sign-out forgets the reportable room, also while the visit is still loading', async () => {
    const r = rig();
    const first = r.visit.visit('Bee');
    r.answers[0]!();
    await first;
    r.visit.resetRecent();
    expect(r.visit.reportable).toBeNull();
    const second = r.visit.visit('Cat');
    r.visit.resetRecent();
    r.answers[1]!();
    await second;
    expect(r.visit.reportable).toBeNull();
  });
});
