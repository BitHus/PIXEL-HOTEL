// AUDIT 27 DEC (tavern): serving never gets stuck. A full tray, a dish behind a drink, a tap right after a walk, a break at the taps, a moved chair.
import { describe, expect, it } from 'vitest';
import { applyChange, createNewPlayer, getFurnitureType, giveBasicTools, guestLook, OPENING_BEFORE_22DEC, POUR_FULL_MS, saveKey, seatKey, stashPieces, tapStands, tavernSeats, toSaveText, trayMaxFor, type Guest, type MaterialId, type TavernClientEvent } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

async function open(orders: MaterialId[], tray: MaterialId[] = []) {
  let now = 1_000_000;
  const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText({ ...createNewPlayer(OPENING_BEFORE_22DEC, now), playerCreated: true }, now) }), () => now, () => 0.4);
  const s = api.state;
  const t = s.tavern;
  const first = tavernSeats(s.items, t.roomId);
  const copy = s.items.filter((i) => i.roomId === t.roomId && (i.uid === first[0]!.tableUid || first.some((x) => x.uid === i.uid)));
  s.items = [...s.items, ...copy.map((i) => ({ ...i, uid: i.uid + 100, x: i.x + 192 }))];
  const seats = tavernSeats(s.items, t.roomId);
  t.guests = orders.map((item, k): Guest => ({
    id: -(k + 1), kind: 'chatty', look: guestLook(k), x: seats[k]!.x, y: seats[k]!.y, facing: seats[k]!.facing, path: [], speed: 72,
    phase: 'order', groupId: -(k + 1), seat: { uid: seats[k]!.uid, index: seats[k]!.index }, seated: true, tolerance: 1, waitMs: 0,
    order: { item, price: 9, coins: 9 }, patienceMs: 80_000, warned: false, talkInMs: 99_000, sipInMs: 0, reaction: null, kind2: 'table',
  }));
  t.nextGuestInMs = 1_000_000;
  const stand = tapStands(s.items, t.roomId)[0]!.uid;
  t.taps = [{ standUid: stand, slot: 0, drink: 'root_ale', mugs: 6 }, { standUid: stand, slot: 1, drink: 'carrot_cider', mugs: 6 }];
  t.stash = [{ pieceUid: stashPieces(s.items, t.roomId)[0]!.uid, slot: 0, dish: 'roasted_turnip', plates: 4 }];
  t.tray = tray.map((item) => ({ item }));
  await api.enterRoom(t.roomId);
  api.tavernGrid = null;
  api.grid = api.buildGrid();
  const events: TavernClientEvent[] = [];
  api.onTavern((e) => events.push(e));
  const count = (kind: TavernClientEvent['t']) => events.filter((e) => e.t === kind).length;
  const served = () => events.flatMap((e) => (e.t === 'served' ? [e.guestId] : []));
  const run = (done: () => boolean, max = 200): boolean => {
    for (let k = 0; k < max && !done(); k++) {
      now += 100;
      api.update();
    }
    return done();
  };
  const skip = (ms: number) => { now += ms; };
  return { api, seats, events, count, served, run, skip, queue: () => api.state.tavern.serveQueue, stand };
}

describe('a full tray and one more guest', () => {
  const full = async () => {
    const g = await open(['root_ale', 'root_ale', 'root_ale', 'carrot_cider'], ['root_ale', 'root_ale', 'root_ale']);
    expect(trayMaxFor(g.api.state)).toBe(3);
    return g;
  };

  it('the order waits, the avatar stays put and the others can be served; then the waiting order goes on by itself', async () => {
    const { api, count, served, run, queue } = await full();
    expect(await api.serveGuest(-4)).toBe(true);
    expect(await api.serveGuest(-4)).toBe(true); // once more: still waiting, no wrong 'no way'
    run(() => false, 20);
    expect(count('walk')).toBe(0);
    expect(queue()).toEqual([-4]);
    expect(await api.serveGuest(-1)).toBe(true);
    expect(run(() => served().includes(-1))).toBe(true);
    expect(run(() => count('pour_ready') === 1)).toBe(true);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    expect(api.state.tavern.tray.map((m) => m.item)).toContain('carrot_cider');
  });

  it('putting the tray back lets the waiting order go on', async () => {
    const { api, count, run } = await full();
    await api.serveGuest(-4);
    expect(await api.returnTray()).toBe(true);
    expect(run(() => count('pour_ready') === 1)).toBe(true);
  });

  it('Serve all still works while an order waits', async () => {
    const { api, served, run } = await full();
    await api.serveGuest(-4);
    expect(await api.serveAll()).toBe(true);
    expect(run(() => served().length === 3)).toBe(true);
  });
});

describe('queued drinks', () => {
  it('keeps the next guest when the first leaves during a pour wait', async () => {
    const { api, count, run, queue } = await open(['root_ale', 'carrot_cider']);
    await api.serveGuest(-1);
    await api.serveGuest(-2);
    expect(run(() => count('pour_ready') === 1)).toBe(true);
    const t = api.state.tavern;
    t.guests = t.guests.filter(g => g.id !== -1);
    t.serveQueue = [-2]; // guests.ts already removes the departing guest
    expect(run(() => count('pour_ready') === 2)).toBe(true);
    expect(count('pour_cancel')).toBe(1);
    expect(queue()).toEqual([-2]);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    expect(api.state.tavern.tray.map(m => m.item)).toEqual(['carrot_cider']);
  });

  it('walks to a different stand before offering the second pour', async () => {
    const { api, count, run, events } = await open(['root_ale', 'carrot_cider']);
    const s = api.state;
    const stand = tapStands(s.items, s.tavern.roomId)[0]!;
    const other = { ...stand, uid: stand.uid + 1000, x: stand.x + 64 };
    s.items = [...s.items, other];
    s.tavern.taps[1] = { ...s.tavern.taps[1]!, standUid: other.uid };
    await api.serveGuest(-1);
    await api.serveGuest(-2);
    expect(run(() => count('pour_ready') === 1)).toBe(true);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    expect(count('pour_ready')).toBe(1);
    expect(run(() => count('pour_ready') === 2)).toBe(true);
    expect(events.filter(e => e.t === 'pour_ready')[1]).toMatchObject({ standUid: other.uid });
  });
});

describe('a drink and then a dish', () => {
  it('after the pour the avatar goes for the dish at once', async () => {
    const { api, count, served, run } = await open(['root_ale', 'roasted_turnip']);
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await api.serveGuest(-2)).toBe(true);
    expect(run(() => count('pour_ready') === 1)).toBe(true);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    expect(run(() => served().includes(-2))).toBe(true);
    expect(api.state.tavern.tray.map((m) => m.item)).toEqual(['root_ale']);
  });

  it('a queue left behind without a walk starts again on the next tap', async () => {
    const { api, served, run } = await open(['roasted_turnip']);
    api.state.tavern.serveQueue = [-1];
    expect(await api.serveGuest(-1)).toBe(true);
    expect(run(() => served().includes(-1))).toBe(true);
  });
});

describe('a tap right after a broken-off walk (no clock tick between)', () => {
  it('a guest with a mug on the tray, a tap, and a new order all count', async () => {
    for (const stop of ['walk', 'stopWalk', 'sit'] as const) {
      for (const then of ['guest', 'tap', 'order'] as const) {
        const { api, run, served, count, stand, queue, seats } = await open(['root_ale', 'carrot_cider'], ['root_ale']);
        expect(await api.serveGuest(-1)).toBe(true);
        run(() => false, 2);
        if (stop === 'walk') expect(await api.walk({ x: 288, y: 460 })).not.toBeNull();
        else if (stop === 'stopWalk') await api.stopWalk(api.avatarNow());
        else expect(await api.sit(seats[3]!.uid)).not.toBeNull();
        const name = `${stop} then ${then}`;
        if (then === 'guest') {
          expect(await api.serveGuest(-1), name).toBe(true);
          expect(run(() => served().includes(-1)), name).toBe(true);
        } else {
          expect(await (then === 'tap' ? api.pourAt(stand, 1) : api.serveGuest(-2)), name).toBe(true);
          run(() => false, 1);
          expect(queue(), name).toEqual([-2]);
          expect(run(() => count('pour_ready') === 1), name).toBe(true);
        }
      }
    }
  });
});

describe('the clock', () => {
  it('a break at the taps clears the wait, the tray and the queue, and says so', async () => {
    const { api, events, count, run, skip } = await open(['root_ale', 'carrot_cider'], ['root_ale']);
    api.state.tavern.guests[0]!.order!.item = 'carrot_cider';
    await api.serveGuest(-1);
    await api.serveGuest(-2);
    expect(run(() => count('pour_ready') === 1)).toBe(true);
    api.serveTour = [-2];
    events.length = 0;
    skip(15_000);
    api.update();
    expect(api.errand).toBe(false);
    expect(api.walkState.task).toBeUndefined();
    expect(api.serveTour).toEqual([]);
    expect(count('pour_cancel')).toBe(1);
    expect(events).toContainEqual({ t: 'tray', mugs: [] });
    expect(events).toContainEqual({ t: 'queue', queue: [] });
  });

  it('a device clock set back does not freeze the guests', async () => {
    const { api, run, skip } = await open(['root_ale']);
    run(() => false, 3);
    const left = () => api.state.tavern.nextGuestInMs;
    skip(-3_600_000);
    const before = left();
    run(() => false, 20);
    expect(left()).toBeLessThan(before);
    expect(api.state.tavern.guests).toHaveLength(1);
  });
});

describe('chairs', () => {
  it('a guest moves and turns with the chair they sit on, and the client hears it', async () => {
    const { api, seats, count } = await open(['root_ale']);
    const chair = api.state.items.find((i) => i.uid === seats[0]!.uid)!;
    const free = seats.find((s) => s.uid === chair.uid + 100)!;
    const target = api.state.items.find((i) => i.uid === free.uid)!;
    const items = api.state.items.filter((i) => i.uid !== target.uid).map((i) => (i.uid === chair.uid ? { ...i, x: target.x, y: target.y } : i));
    api.setItems(items);
    const seat = tavernSeats(api.state.items, api.state.tavern.roomId).find((s) => seatKey(s) === seatKey(seats[0]!))!;
    expect(seat.x).not.toBe(seats[0]!.x);
    expect(api.state.tavern.guests[0]).toMatchObject({ x: seat.x, y: seat.y, facing: seat.facing, seated: true });
    expect(count('guests')).toBe(1);
  });

  it('a chair the player walks to is kept free', async () => {
    const { api, seats } = await open([]);
    const far = [...seats].reverse().find((s) => getFurnitureType(api.state.items.find((i) => i.uid === s.uid)!.typeId).seats)!;
    const r = await api.sit(far.uid);
    expect(r).not.toBeNull();
    expect(api.tavernWorld(api.state).seatsTaken).toEqual([{ uid: far.uid, index: r!.seat.index }]);
  });
});

describe('leaving the tavern with an order open', () => {
  for (const route of ['Rooms', 'door', 'land'] as const) for (const when of ['walking', 'at the taps'] as const) {
    it(`${route}, ${when}: cancels immediately and leaves the order open`, async () => {
      const { api, count, run, queue } = await open(['root_ale']);
      expect(await api.serveGuest(-1)).toBe(true);
      if (when === 'at the taps') expect(run(() => count('pour_ready') === 1)).toBe(true);
      const before = count('pour_ready');
      if (route === 'Rooms') await api.enterRoom(api.state.player.lakesideRoomId);
      else if (route === 'door') expect(await api.useDoor('tavern_to_suite')).not.toBeNull();
      else expect(await api.enterRealm()).not.toBeNull();
      expect(count('pour_cancel')).toBe(1);
      expect(queue()).toEqual([]);
      run(() => false, 60);
      expect(count('pour_ready')).toBe(before);
      expect(api.state.tavern.guests.find((g) => g.id === -1)?.order?.item).toBe('root_ale');
    });
  }

  it('refused trips leave the pour available', async () => {
    const { api, count, run } = await open(['root_ale']);
    expect(await api.serveGuest(-1)).toBe(true);
    expect(run(() => count('pour_ready') === 1)).toBe(true);
    expect(await api.useDoor('missing')).toBeNull();
    expect(await api.enterRealm(-1)).toBeNull();
    expect(count('pour_cancel')).toBe(0);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
  });
});

// 30 DEC: the doll was still on its way to the taps when the run began: 'Hold to pour' then opened over the crypt, over Hit, Roll and Leave.
describe('down into the crypt or the mine while an order is on its way', () => {
  for (const place of ['crypt', 'mine'] as const) for (const when of ['walking', 'at the taps'] as const) {
    it(`${place}, ${when}: the serving ends, the order stays open and no pour comes up in the run`, async () => {
      const { api, count, run, queue } = await open(['root_ale']);
      const s = giveBasicTools(applyChange(api.state, { reason: 'debug', gems: 400 }, 0)!, place === 'crypt' ? 'weapon' : 'pickaxe');
      api.state = { ...s, player: { ...s.player, level: 5, xp: 100_000 } };
      expect(await api.serveGuest(-1)).toBe(true);
      if (when === 'at the taps') expect(run(() => count('pour_ready') === 1)).toBe(true);
      const before = count('pour_ready');
      expect(await (place === 'crypt' ? api.dungeonStart() : api.mineStart())).not.toBeNull();
      expect(count('pour_cancel')).toBe(1);
      expect(queue()).toEqual([]);
      run(() => false, 60);
      expect(count('pour_ready')).toBe(before);
      expect(api.state.run).not.toBeNull();
      expect(api.state.tavern.guests.find((g) => g.id === -1)?.order?.item).toBe('root_ale');
    });
  }
});
