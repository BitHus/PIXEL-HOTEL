import { describe, expect, it } from 'vitest';
import { createNewPlayer, OPENING_BEFORE_22DEC, saveKey, applyChange, clothingCount, guestLook, leaveCrumbs, readSave, seatKey, tavernSeats, toSaveText, wipeCrumbs, type Guest, type TavernClientEvent, type TrayMug } from '@pixel-hotel/shared';
import { tableStops } from './tableStops.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const VEST = 'last_table_waistcoat';

async function open(tray: TrayMug[] = [{ item: 'root_ale' }, { item: 'root_ale' }]) {
  let now = 1_000_000;
  const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText({ ...createNewPlayer(OPENING_BEFORE_22DEC, now), playerCreated: true }, now) }), () => now, () => 0.4);
  const s = api.state;
  const t = s.tavern;
  const seats = tavernSeats(s.items, t.roomId);
  const table = seats[0]!.tableUid;
  const copy = s.items.filter(i => i.roomId === t.roomId && (i.uid === table || i.uid === seats[0]!.uid));
  s.items = [...s.items, ...copy.map(i => ({ ...i, uid: i.uid + 100, x: i.x + 192 }))];
  const other = tavernSeats(s.items, t.roomId).find(seat => seat.tableUid === table + 100)!;
  const guest = (id: number, seat: typeof other): Guest => ({
    id, kind: 'chatty', look: guestLook(-id), x: seat.x, y: seat.y, facing: seat.facing, path: [], speed: 72,
    phase: 'order', groupId: id, seat: { uid: seat.uid, index: seat.index }, seated: true, tolerance: 1, waitMs: 0,
    order: { item: 'root_ale', price: 9, coins: 9 }, patienceMs: 80_000, warned: false,
    talkInMs: 99_000, sipInMs: 0, reaction: null, kind2: 'table',
  });
  t.guests = [guest(-1, seats[0]!), guest(-2, other), guest(-3, seats[1]!)];
  t.nextGuestInMs = 1_000_000;
  t.tray = tray;
  await api.enterRoom(t.roomId);
  const events: TavernClientEvent[] = [];
  api.onTavern(e => events.push(e));
  const served = () => events.flatMap(e => e.t === 'served' ? [e.guestId] : []);
  function advance(limit = 2) {
    for (let k = 0; k < 150 && api.errand && served().length < limit; k++) {
      now += 100;
      api.update();
    }
  }
  const order = (id: number) => api.state.tavern.guests.find(g => g.id === id)!;
  return { api, served, advance, order };
}

describe('manual second table', () => {
  it('takes two matching mugs in chosen order and leaves the other guest waiting', async () => {
    const { api, advance, served } = await open();
    expect(await api.serveGuest(-2)).toBe(true);
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await api.serveGuest(-3)).toBe(false);
    expect(await api.serveAll()).toBe(false);
    advance(1);
    expect(served()).toEqual([-2]);
    expect(api.state.tavern.tray).toHaveLength(1);
    expect(clothingCount(api.state.player, VEST)).toBe(0);
    advance();
    expect(served()).toEqual([-2, -1]);
    expect(api.state.tavern.tray).toEqual([]);
    expect(clothingCount(api.state.player, VEST)).toBe(1);
    expect(api.state.player.seen[VEST]?.count).toBe(1);
  });

  it('can finish both deeds with a dish and drink on one trip, without equipping either', async () => {
    const { api, order, advance } = await open([{ item: 'roasted_turnip' }, { item: 'root_ale' }]);
    order(-1).order!.item = 'roasted_turnip';
    const key = seatKey(order(-2).seat!);
    api.state.tavern.tidy = wipeCrumbs(leaveCrumbs(undefined, key, 0, 0, api.now() - 2), key, api.now() - 1)!;
    const before = api.state.look;
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await api.serveGuest(-2)).toBe(true);
    advance();
    expect(api.state.player.wardrobe).toMatchObject({ last_table_cap: 1, last_table_waistcoat: 1 });
    expect(api.state.look).toEqual(before);
    expect(api.state.ledger.filter(e => e.reason === 'deed' && e.clothing?.[VEST])).toHaveLength(1);
  });

  it('a completed trip cannot replace an earned waistcoat traded away before reload', async () => {
    const { api, advance, served } = await open();
    const won = applyChange(api.state, { reason: 'deed', addClothing: [VEST] }, api.now())!;
    const traded = applyChange(won, { reason: 'trade', removeClothing: { [VEST]: 1 } }, api.now())!;
    const saved = readSave(toSaveText(traded, api.now()));
    if (!saved.ok) throw Error(saved.problem);
    api.state = saved.state;
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await api.serveGuest(-2)).toBe(true);
    advance();
    expect(served()).toEqual([-1, -2]);
    expect(clothingCount(api.state.player, VEST)).toBe(0);
    expect(api.state.player.seen[VEST]?.count).toBe(1);
  });

  it('two independent deliveries to different tables do not count as one chosen route', async () => {
    const { api, advance, served } = await open();
    expect(await api.serveGuest(-1)).toBe(true);
    advance(1);
    expect(await api.serveGuest(-2)).toBe(true);
    advance();
    expect(served()).toEqual([-1, -2]);
    expect(clothingCount(api.state.player, VEST)).toBe(0);
  });

  it('reserves one of each drink and refuses a repeat or another seat at the same table', async () => {
    const { api, advance, served, order } = await open([{ item: 'root_ale' }, { item: 'carrot_cider' }]);
    order(-2).order!.item = 'carrot_cider';
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await api.serveGuest(-1)).toBe(false);
    expect(await api.serveGuest(-3)).toBe(false);
    expect(await api.serveGuest(-2)).toBe(true);
    advance();
    expect(served()).toEqual([-1, -2]);
  });

  it('never counts one mug twice or splits a pitcher', async () => {
    for (const tray of [[{ item: 'root_ale' }], [{ item: 'root_ale', pitcher: -1 }, { item: 'root_ale', pitcher: -1 }]] as TrayMug[][]) {
      const { api } = await open(tray);
      expect(await api.serveGuest(-1)).toBe(true);
      expect(await api.serveGuest(-2)).toBe(false);
    }
  });

  it('rejects two different groups seated at one table even with two mugs', async () => {
    const { api } = await open();
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await api.serveGuest(-3)).toBe(false);
  });

  it('a changed order cannot substitute a different drink on the way', async () => {
    const { api, served, order, advance } = await open([{ item: 'root_ale' }, { item: 'root_ale' }, { item: 'carrot_cider' }]);
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await api.serveGuest(-2)).toBe(true);
    advance(1);
    order(-2).order!.item = 'carrot_cider';
    advance();
    expect(served()).toEqual([-1]);
    expect(clothingCount(api.state.player, VEST)).toBe(0);
    expect(api.state.tavern.tray).toEqual([{ item: 'root_ale' }, { item: 'carrot_cider' }]);
  });

  it('offers the hint only while a matching non-riddle order waits at another table', async () => {
    const { api, order } = await open();
    const t = api.state.tavern;
    const first = tableStops(t, api.state.items, api.room()).find(s => s.guestId === -1)!;
    const options = () => tableStops(t, api.state.items, api.room(), first);
    expect(options().map(s => s.guestId)).toEqual([-2]);
    t.tray[1] = { item: 'carrot_cider' };
    expect(options()).toEqual([]);
    t.tray[1] = { item: 'root_ale' };
    order(-2).order!.riddle = { clues: [], text: 'Mystery', answer: 'root_ale', seat: 0 };
    expect(options()).toEqual([]);
  });

  it('keeps auto carry and Serve all separate from manual selection', async () => {
    const { api } = await open();
    expect(await api.carryHeld(-1)).toBe(true);
    expect(await api.serveGuest(-2)).toBe(false);
    const bulk = await open();
    expect(await bulk.api.serveAll()).toBe(true);
    expect(await bulk.api.serveGuest(-2)).toBe(false);
    bulk.advance();
    expect(bulk.served()).toHaveLength(2);
    expect(clothingCount(bulk.api.state.player, VEST)).toBe(0);
  });

  it('drops the next stop when a player walks away or puts the mugs back', async () => {
    for (const walk of [true, false]) {
      const { api, advance, served } = await open();
      await api.serveGuest(-1);
      expect(await api.serveGuest(-2)).toBe(true);
      if (walk) await api.walk({ x: 288, y: 460 });
      else await api.returnTray();
      advance();
      expect(served()).toEqual([]);
      expect(clothingCount(api.state.player, VEST)).toBe(0);
      if (walk) {
        expect(await api.serveGuest(-1)).toBe(true);
        advance();
        expect(served()).toEqual([-1]);
      }
    }
  });

  it('rechecks both guests before leaving for the next table and when arriving', async () => {
    for (const when of ['first', 'second', 'in transit']) {
      const { api, advance, served, order } = await open();
      await api.serveGuest(-1);
      expect(await api.serveGuest(-2)).toBe(true);
      if (when === 'in transit') advance(1);
      order(when === 'first' ? -1 : -2).phase = 'leave';
      advance();
      expect(clothingCount(api.state.player, VEST)).toBe(0);
      expect(served()).toEqual(when === 'first' ? [] : [-1]);
      expect(api.state.tavern.tray).toHaveLength(when === 'first' ? 2 : 1);
    }
  });
});
