// AUDIT 27 DEC: switches of place that fail half way or run twice (game/places3d.ts), with a stand-in town and land.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoom, type Room } from '@pixel-hotel/shared';
import { PLACE_LOAD_FAILED } from '../core/lazyPart.ts';
import { placeCode } from './lazyCode.ts';
import { setupPlaces3d, type Places3dHooks, type RunPlace3d } from './places3d.ts';

vi.mock('./travelMap3d.ts', () => ({ createTravelMap: () => ({ el: {}, refresh() {}, pick() {} }) }));
vi.mock('../hotel/roomList3d.ts', () => ({ createRoomList: () => ({ el: {}, refresh() {}, error() {} }) }));

const AT = { x: 32, y: 32 };
const room = (id: number, kind = 'hotel') => ({ id, kind, w: 320, h: 320, shape: 'x' }) as unknown as Room;
const SQUARE = room(-50);
type Show = (r: Room, items: never[], at: typeof AT, swapped?: () => void) => Promise<boolean>;

function setup() {
  const log: string[] = [];
  const view = { room: room(2, 'shop'), items: [], setRoom(r: Room) { this.room = r; log.push(`view ${r.id}`); } };
  /** A data place as the real ones are made: it is in once show() said yes. */
  const dataPlace = (name: string, r: Room, show: Show) => {
    let on = false;
    const place = { tap: () => true, update() {}, leave() { if (on) log.push(`${name} ends`); on = false; } };
    return {
      place, get on() { return on; }, exit: () => place.leave(), openTownMap() {}, status: () => '',
      enter: async () => {
        if (!(await show(r, [], AT, () => log.push(`${name} rules`)))) return false;
        on = true;
        log.push(`${name} in`);
        return true;
      },
    };
  };
  const as = (p: ReturnType<typeof dataPlace>, inside: string) => Object.defineProperty(p, inside, { get: () => p.on });
  const town = {
    buildSquareWorld() {},
    setupHotel3d: () => ({ suite: { tap: () => true, update() {} }, place: { tap: () => true, update() {} }, inHotel: false, exit() {}, status: () => '', source: { rows: () => [] } }),
    setupSquare3d: (h: { show: Show }) => as(dataPlace('square', SQUARE, h.show), 'inSquare'),
    setupCastle3d: (h: { show: Show }) => as(dataPlace('castle', room(-51), h.show), 'inHall'),
    setupCarnival3d: (h: { show: Show }) => as(dataPlace('carnival', room(-52), h.show), 'inGrounds'),
    setupBeach3d: (h: { show: Show }) => as(dataPlace('beach', room(-53), h.show), 'inBeach'),
  };
  const code = vi.spyOn(placeCode, 'town').mockImplementation(async () => town as never);
  const toast = Object.assign(vi.fn(), { clear: vi.fn() });
  const api = {
    dropServe: vi.fn(),
    getPlayer: async () => ({ hotelRoomId: 1, shopRoomId: 2, level: 9 }),
    getRoom: async () => null,
    enterRoom: async (id: number) => ({ room: room(id, 'shop'), items: [], avatars: [{ ...AT, look: {} }] }),
    getItems: async () => [],
  };
  const beat = {
    through: async <T>(swap: () => Promise<T>): Promise<T> => { log.push('dark'); return swap(); },
    dark: async () => void log.push('dark'), arrive() {}, covered: false,
  };
  const places = setupPlaces3d({
    api, ui: {}, toast, view, beat, gold: () => 0, surprise() {}, bagChanged() {}, opened() {},
    panels: { open: null, add() {}, show() {}, close() {}, onChange() {} },
    me: { c: { walk() {}, pos: AT, face() {}, route: [] }, pos: AT },
    square: { buys: {}, hudForSquare() {} }, carnival: {},
  } as unknown as Places3dHooks);
  return { places, log, toast, view, code, town, api };
}
const settle = () => new Promise((r) => setTimeout(r, 5));

it('withdraws the cellar hint when the player goes straight back to the tavern', async () => {
  const { places, toast } = setup();
  await places.open(3, { room: createRoom(3, 'cellar', 1, 1), items: [], avatars: [] });
  const hint = toast.mock.calls[0]![0];
  expect(hint).toEqual(['Walk through the red arch to return to the tavern.']);
  await places.open(2);
  expect(toast.clear.mock.calls[0]![0]).toBe(hint);
});

describe('the old farm', () => {
  const farmGame = () => {
    const s = setup();
    s.api.getPlayer = async () => ({ hotelRoomId: 1, shopRoomId: 2, farmRoomId: 4, level: 9 });
    s.api.getRoom = (async (id: number) => room(id, id === 4 ? 'farm' : 'shop')) as never;
    s.api.enterRoom = async (id: number) => ({ room: room(id, id === 4 ? 'farm' : 'shop'), items: [], avatars: [{ ...AT, look: {} }] });
    const farm = vi.spyOn(placeCode, 'farm').mockResolvedValue({ buildFarmWorld: () => ({}) } as never);
    farm.mockClear();
    return { ...s, farm };
  };
  it('its ground is fetched at the first trip, by the map or the Room panel, and once', async () => {
    const s = farmGame();
    await s.places.open(2);
    expect(s.farm).not.toHaveBeenCalled();
    await s.places.openKind('farm');
    expect(s.view.room.id).toBe(4);
    await s.places.openKind('shop');
    expect(s.view.room.id).toBe(2);
    await s.places.open(4);
    expect(s.view.room.id).toBe(4);
    expect(s.farm).toHaveBeenCalledTimes(1);
  });
  it('no line: you stay where you are, and the next try fetches again', async () => {
    const s = farmGame();
    s.farm.mockRejectedValueOnce(new Error('no line'));
    await s.places.openKind('farm');
    expect(s.view.room.id).toBe(2);
    expect(s.toast).toHaveBeenCalledWith(PLACE_LOAD_FAILED);
    await s.places.openKind('farm');
    expect(s.view.room.id).toBe(4);
  });
});

describe('to your land from the castle square', () => {
  let s: ReturnType<typeof setup>;
  let active = false;
  let line = true;
  let entry: boolean | 'throws' = true;
  const land: RunPlace3d = {
    status: '', locked: () => null, here: () => active, leave: async () => void (active = false),
    ready: async () => line,
    go: async () => {
      s.log.push('land');
      if (entry === 'throws') throw new Error('no line');
      return (active = entry);
    },
  };
  beforeEach(async () => {
    active = false; line = true; entry = true;
    s = setup();
    s.places.registerRun('realm', land);
    await s.places.startOnSquare();
    s.log.length = 0;
  });

  it('ends the square under the cover, then the land comes in', async () => {
    s.places.goPlace('realm');
    await settle();
    expect(s.log).toEqual(['dark', 'square ends', 'land']);
    expect(s.places.switching).toBe(false);
  });
  it('leaves the square alive when the code of the land does not come', async () => {
    line = false;
    s.places.goPlace('realm');
    await settle();
    expect(s.places.square()!.inSquare).toBe(true);
    expect(s.log).not.toContain('land');
    expect(s.places.switching).toBe(false);
  });
  it.each([false, 'throws'] as const)('brings the square back when the land says no (%s)', async (no) => {
    entry = no;
    s.places.goPlace('realm');
    await settle();
    expect(s.places.square()!.inSquare).toBe(true);
    expect(s.places.switching).toBe(false);
  });
  it('a world that is refused leaves the square as it was', async () => {
    const go = vi.fn(async () => true);
    s.places.goLand(async () => false, go);
    await settle();
    expect(go).not.toHaveBeenCalled();
    expect(s.log).toEqual(['dark']);
    expect(s.places.square()!.inSquare).toBe(true);
  });
  it('a second tap while the land comes in does nothing', async () => {
    s.places.goPlace('realm');
    s.places.goPlace('realm');
    await settle();
    expect(s.log.filter((l) => l === 'land')).toHaveLength(1);
  });
  it('leaves the land before applying the rules of a visited room', async () => {
    s.places.goPlace('realm');
    await settle();
    expect(active).toBe(true);
    const visited = room(-54);
    const swapped = vi.fn(() => expect(active).toBe(false));
    expect(await s.places.showVisit(visited, [], AT, swapped)).toBe(true);
    expect(swapped).toHaveBeenCalledTimes(1);
    expect(s.view.room).toBe(visited);
    expect(s.places.switching).toBe(false);
  });
  it('a run from the land is asked first: no leaves you on the land, yes ends in a real place', async () => {
    s.places.goPlace('realm');
    await settle();
    let leave: (() => Promise<void>) | undefined;
    s.places.registerRun('mine', { status: '', locked: () => null, go: (l) => void (leave = l) });
    s.places.goPlace('mine');
    await settle();
    expect(active).toBe(true);
    await leave!();
    expect(active).toBe(false);
    expect(s.places.square()!.inSquare).toBe(true);
  });
});

describe('between the places of the town', () => {
  it('keeps the old place until the screen is dark, then its rules go before the new ones come', async () => {
    const s = setup();
    await s.places.startOnSquare();
    for (const [go, name] of [[s.places.enterBeach, 'beach'], [s.places.enterCarnival, 'carnival']] as const) {
      if (!s.places.square()!.inSquare) await s.places.square()!.enter('arch');
      s.log.length = 0;
      await go();
      expect(s.log).toEqual(['dark', 'square ends', `${name} rules`, expect.stringMatching('view'), `${name} in`]);
    }
  });
  it('a refused second entry never sets rules', async () => {
    const s = setup();
    await s.places.loadTown();
    await Promise.all([s.places.square()!.enter('arch'), s.places.square()!.enter('arch')]);
    expect(s.log.filter((l) => l === 'square rules')).toHaveLength(1);
    expect(s.api.dropServe).toHaveBeenCalledTimes(1);
  });
  it('two taps while the town loads make one entry', async () => {
    const s = setup();
    let come = (): void => {};
    s.code.mockImplementation(() => new Promise((ok) => (come = () => ok(s.town as never))));
    const taps = [s.places.startOnSquare(), s.places.enterBeach()];
    come();
    await Promise.all(taps);
    await settle();
    expect(s.log.filter((l) => l.endsWith(' in'))).toEqual(['beach in']);
  });
  it('a start that was given up never pulls you to the square later', async () => {
    const s = setup();
    let come = (): void => {};
    s.code.mockImplementation(() => new Promise((ok) => (come = () => ok(s.town as never))));
    const start = s.places.startOnSquare();
    s.places.dropTown();
    come();
    expect(await start).toBe(false);
    expect(s.log).not.toContain('square in');
    expect(s.api.dropServe).not.toHaveBeenCalled();
  });
  it('no line: you stay where you are, also on the land', async () => {
    const s = setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    s.code.mockRejectedValue(new Error('no line'));
    const leave = vi.fn(async () => {});
    s.places.registerRun('realm', { status: '', locked: () => null, here: () => true, leave, go() {} });
    expect(await s.places.startOnSquare()).toBe(false);
    expect(leave).not.toHaveBeenCalled();
    expect(s.toast).toHaveBeenCalledWith(PLACE_LOAD_FAILED);
  });
});
