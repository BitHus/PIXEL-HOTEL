import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SAVE_VERSION } from './config.ts';
import { SURPRISE_SOURCE_ENABLED, SURPRISE_TIERS } from './config/surprise.ts';
import { footprintRect, getFurnitureType, roomBlockers } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { innDoorSpotRects } from './innDoors.ts';
import { buildNavGrid, cellAt, isCellFree } from './nav.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { readSave, toSaveText } from './save.ts';
import { kitchenZone } from './kitchen.ts';
import { tavernSeats } from './tavern.ts';
import { breakHappyRow, giftsOf, noteHappyGuest, openableGifts, type TavernGift } from './tavernGifts.ts';
import { crateSpot, openTavernGift, tavernGiftViews } from './tavernGiftSpots.ts';
import { dismissNightCard, endNight, nightCard, type TavernNight } from './tavernNight.ts';
import { legacyStart, runTavern, serveAll, tidy, withAle } from './tavernTest.ts';
import type { Rng, SeenMap } from './types.ts';

const seat = { uid: 3, index: 0 };
const fresh = (): GameState => createNewPlayer(undefined, 0);
const withGifts = (s: GameState, gifts: TavernGift[]): GameState => ({ ...s, tavern: { ...s.tavern, gifts, nextMessId: 100 } });
/** n happy guests in a row. */
const happy = (s: GameState, n: number, rng: Rng = seededRng(1), seen: SeenMap = s.player.seen): GameState => {
  let t = s.tavern;
  for (let i = 0; i < n; i++) t = noteHappyGuest(t, seen, seat, rng);
  return { ...s, tavern: t };
};
const night = (served: number): TavernNight => ({ startedAt: 0, leftMs: 1000, served, gems: 0, tips: 0, extra: 0, perfect: 0, seats: {}, bestSeat: null });
const things = (s: GameState): number => s.items.length + Object.values(s.player.materials).reduce((a, n) => a + (n ?? 0), 0);

/** The owner switched both off (27 Dec 2026): the rules below are tested with the switches on. */
const setOn = (on: boolean): void => void Object.assign(SURPRISE_SOURCE_ENABLED, { tavern_pouch: on, night_crate: on });
beforeAll(() => setOn(true));
afterAll(() => setOn(false));

describe('switched off, as the game ships (owner: no pouches or chests in the tavern)', () => {
  it('nothing is counted, given, shown or opened', () => {
    setOn(false);
    try {
      const s = happy(fresh(), 30);
      expect(s.tavern).toEqual(fresh().tavern);
      const e = endNight({ ...s, tavern: { ...s.tavern, night: night(40) } }, 'done');
      expect(giftsOf(e.tavern)).toEqual([]);
      expect(nightCard(e.tavern)).not.toHaveProperty('crate');
      const old = withGifts(fresh(), [{ id: 1, source: 'night_crate', tier: 'gold' }]);
      expect(tavernGiftViews(old)).toEqual([]);
      expect(openTavernGift(old, 1, seededRng(1), 1)).toBeNull();
    } finally {
      setOn(true);
    }
  });
});

describe('thanks pouch', () => {
  it('the first comes after 5 happy guests in a row and is bronze, the next ones after 12; no rng is drawn for the first', () => {
    const never: Rng = () => { throw new Error('rng'); };
    expect(giftsOf(happy(fresh(), 4, never).tavern)).toEqual([]);
    const one = happy(fresh(), 5, never);
    expect(one.tavern.gifts).toMatchObject([{ source: 'tavern_pouch', tier: 'bronze', seat }]);
    expect(one.tavern.happyStreak).toBe(0);
    // The first still waits: the next row is a full one.
    expect(giftsOf(happy(one, 11).tavern)).toHaveLength(1);
    expect(giftsOf(happy(one, 12).tavern)).toHaveLength(2);
  });

  it('an angry guest starts the row again and takes no gift away', () => {
    const s = happy(fresh(), 4);
    expect(giftsOf(happy({ ...s, tavern: breakHappyRow(s.tavern) }, 4).tavern)).toEqual([]);
    const got = happy(fresh(), 7);
    expect(breakHappyRow(got.tavern)).toMatchObject({ happyStreak: 0, gifts: got.tavern.gifts });
  });

  it('switched off: nothing is counted, no pouch', () => {
    let t = fresh().tavern;
    for (let i = 0; i < 30; i++) t = noteHappyGuest(t, {}, seat, seededRng(1), false);
    expect(giftsOf(t)).toEqual([]);
  });

  it('in the live tavern: guests who pay make the row, one who waits too long breaks it', () => {
    const rng = seededRng(4);
    let events = 0;
    let s = runTavern(withAle(), 0, 600_000, rng, true, (x, e, t) => {
      events += e.filter((v) => v.t === 'gift').length;
      return serveAll(tidy({ ...x, tavern: { ...x.tavern, taps: x.tavern.taps.map((k) => ({ ...k, mugs: 6 })) } }, t), rng);
    });
    expect(giftsOf(s.tavern).length).toBeGreaterThan(0);
    expect(events).toBe(giftsOf(s.tavern).length);
    const before = giftsOf(s.tavern);
    s = runTavern({ ...s, tavern: { ...s.tavern, happyStreak: 4 } }, 600_000, 900_000, rng);
    expect(s.tavern.happyStreak).toBe(0);
    expect(giftsOf(s.tavern).slice(0, before.length)).toEqual(before);
  });
});

describe('evening chest', () => {
  it('3 / 6 / 10 paid guests give bronze / silver / gold, also when the night ends early; under 3 nothing', () => {
    for (const [served, tier] of [[0, undefined], [2, undefined], [3, 'bronze'], [6, 'silver'], [10, 'gold']] as const) {
      for (const why of ['done', 'left', 'closed'] as const) {
        const s = endNight({ ...fresh(), tavern: { ...fresh().tavern, night: night(served) } }, why);
        expect(giftsOf(s.tavern).map((g) => g.tier)).toEqual(tier ? [tier] : []);
        expect(nightCard(s.tavern)?.crate).toBe(tier);
        expect(dismissNightCard(s).tavern.gifts).toEqual(s.tavern.gifts);
      }
    }
  });
});

describe('opening', () => {
  it('pays once through the ledger, with no money; a second tap gives nothing', () => {
    const s = happy(fresh(), 5);
    const id = s.tavern.gifts![0]!.id;
    const r = openTavernGift(s, id, seededRng(1), 10)!;
    expect(r.opened).toMatchObject({ source: 'tavern_pouch', tier: 'bronze', first: true });
    expect(r.opened.loot.map((l) => [l.item, l.qty])).toEqual([['turnip_seed', 2], ['cloth', 1], ['mug_shelf', 1]]);
    expect(r.state.tavern).not.toHaveProperty('gifts');
    expect(things(r.state) - things(s)).toBe(4);
    expect(r.state.player.wallet).toEqual(s.player.wallet);
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'pickup', note: 'surprise tavern_pouch bronze' });
    expect(openTavernGift(r.state, id, seededRng(1), 11)).toBeNull();
  });

  it('an evening chest opened first does not cost the first pouch', () => {
    const s = withGifts(fresh(), [{ id: 1, source: 'night_crate', tier: 'gold' }]);
    const a = openTavernGift(s, 1, seededRng(2), 10)!;
    expect(a.opened.first).toBe(false);
    const b = happy(a.state, 5);
    expect(openTavernGift(b, b.tavern.gifts![0]!.id, seededRng(2), 20)!.opened.first).toBe(true);
    expect(giftsOf(happy(openTavernGift(b, b.tavern.gifts![0]!.id, seededRng(2), 20)!.state, 11).tavern)).toEqual([]);
  });

  it('one pouch and one chest at a time, oldest first; every one of many gets opened', () => {
    let s = withGifts(fresh(), Array.from({ length: 40 }, (_, i) => ({ id: i + 1, source: i % 2 ? 'night_crate' : 'tavern_pouch', tier: SURPRISE_TIERS[i % 3]! }) as TavernGift));
    expect(openableGifts(s.tavern).map((g) => g.id)).toEqual([1, 2]);
    expect(openTavernGift(s, 3, seededRng(1), 1)).toBeNull();
    let n = 0;
    while (tavernGiftViews(s).length > 0) {
      s = openTavernGift(s, tavernGiftViews(s)[0]!.id, seededRng(n), n)!.state;
      n++;
    }
    expect(n).toBe(40);
  });
});

describe('saves (no SAVE bump)', () => {
  it('a save without the fields loads, and waiting gifts and the row come back exactly', () => {
    const old = fresh();
    expect(old.tavern).not.toHaveProperty('gifts');
    const loaded = readSave(toSaveText(old, 5));
    if (!loaded.ok) throw new Error('old save');
    expect(tavernGiftViews(loaded.state)).toEqual([]);
    const s = { ...happy(withGifts(old, [{ id: 1, source: 'night_crate', tier: 'gold' }]), 8) };
    const back = readSave(toSaveText(s, 5));
    if (!back.ok) throw new Error('new save');
    expect(JSON.parse(toSaveText(s, 5)).version).toBe(SAVE_VERSION);
    expect(back.dropped ?? 0).toBe(0);
    expect(back.state.tavern.gifts).toEqual(s.tavern.gifts);
    expect(back.state.tavern.gifts).toHaveLength(2);
    expect(back.state.tavern.happyStreak).toBe(3);
  });
});

describe('where they lie', () => {
  it('the pouch: on the table of that seat, clear of the plates; the table gone = on the bar', () => {
    for (const s0 of [fresh(), legacyStart()]) {
      const room = s0.rooms.find((r) => r.id === s0.tavern.roomId)!;
      const seats = tavernSeats(s0.items, room.id, kitchenZone(room));
      expect(seats.length).toBeGreaterThan(0);
      for (const k of seats) {
        const s = withGifts(s0, [{ id: 1, source: 'tavern_pouch', tier: 'gold', seat: { uid: k.uid, index: k.index } }]);
        const v = tavernGiftViews(s)[0]!;
        expect(v.onUid).toBe(k.tableUid);
        const table = s.items.find((i) => i.uid === v.onUid)!;
        const r = footprintRect(table, getFurnitureType(table.typeId));
        expect(v.x > r.x && v.x < r.x + r.w && v.y > r.y && v.y < r.y + r.h).toBe(true);
        for (const o of seats.filter((x) => x.tableUid === k.tableUid)) expect(Math.hypot(o.spot.x - v.x, o.spot.y - v.y)).toBeGreaterThanOrEqual(8);
        const gone = { ...s, items: s.items.map((i) => (i.uid === k.tableUid ? { ...i, roomId: null } : i)) };
        const bar = gone.items.find((i) => i.uid === tavernGiftViews(gone)[0]!.onUid)!;
        expect(['bar', 'counter']).toContain(bar.typeId);
      }
    }
  });

  it('the chest: a free floor cell near the cellar door or the bar, never on a door step', () => {
    for (const s of [fresh(), legacyStart()]) {
      const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
      const { at: p, stand } = crateSpot(room, s.items);
      const grid = buildNavGrid(room, roomBlockers(room, s.items));
      const c = cellAt(grid, p);
      expect(isCellFree(grid, c.c, c.r)).toBe(true);
      const k = cellAt(grid, stand);
      expect(isCellFree(grid, k.c, k.r)).toBe(true);
      expect(Math.hypot(stand.x - p.x, stand.y - p.y)).toBe(32);
      // Not where you stand to brew.
      for (const b of s.items.filter((i) => getFurnitureType(i.typeId).brews && i.roomId === room.id)) {
        const r = footprintRect(b, getFurnitureType(b.typeId));
        expect(p.x > r.x && p.x < r.x + r.w && p.y > r.y - 32 && p.y < r.y + r.h + 32).toBe(false);
      }
      expect(innDoorSpotRects(room).some((r) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h)).toBe(false);
    }
  });
});
