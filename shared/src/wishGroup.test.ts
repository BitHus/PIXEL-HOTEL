// A GROUP WITH A WISH (wishGroup.ts, wishGroupArrive.ts, data wishGroups.json).
import { describe, expect, it } from 'vitest';
import { RENOWN_BASE, SHOP_TICK_MS, WISH_GROUP_GAP_SERVED, WISH_GROUP_RENOWN, WISH_GROUP_SIZE } from './config.ts';
import { CLOTHING } from './clothing.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { catchUpTavern, deliverOrder, stepTavern, type TavernEvent } from './guests.ts';
import { FIXED_FOOD_TYPES, FOOD_TYPES, getMaterialType, isDrinkId, materialGroup } from './materials.ts';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from './newPlayer.ts';
import { PALETTE_NAMES } from './palette.ts';
import { seededRng } from './rng.ts';
import { readSave, toSaveText } from './save.ts';
import { stallOfItem } from './square.ts';
import { stageStep } from './staging.ts';
import { stashPieces } from './stash.ts';
import { openOrders, tavernSeats } from './tavern.ts';
import { tavernWorld, withAle, withLongTable } from './tavernTest.ts';
import type { MaterialId } from './types.ts';
import { inviteWishGroup, sendWishGroupOff } from './wishGroupArrive.ts';
import { WISH_GROUPS, WISH_SINCE_KEY, WISH_TURN_KEY, wishGroupBook, wishGroupHere, wishGroupNow, wishGroupSeats, wishGroupView, wishHereKey, wishMetKey } from './wishGroup.ts';

const seenOf = (o: Record<string, number>): GameState['player']['seen'] => Object.fromEntries(Object.entries(o).map(([k, count]) => [k, { count, firstSeenAt: 0 }]));
/** A tavern past the first hour with `n` orders served and one long table with a chair at either end and one behind it. */
function later(n = 40, over: Record<string, number> = {}): GameState {
  let s = withLongTable(withAle());
  const t = s.items.find((i) => i.typeId === 'long_table')!;
  const chair = (k: number, dx: number, dy: number, facing: 'left' | 'right' | 'down') => ({ uid: 800 + k, typeId: 'chair', ownerId: 1, roomId: t.roomId, x: t.x + dx, y: t.y + dy, facing, onItemUid: null });
  s = { ...s, items: [...s.items.filter((i) => i.typeId !== 'bar_stool'), chair(1, -80, 0, 'right'), chair(2, 80, 0, 'left'), chair(3, 0, -32, 'down')] };
  return { ...s, player: { ...s.player, staged: true, seen: { ...s.player.seen, ...seenOf({ 'served:root_ale': n, ...over }) } }, tavern: { ...s.tavern, renown: stageStep('wishGroup').renown, nextGuestInMs: 1e9 } };
}
let uid = 900;
/** The pieces of the group whose turn it is, standing in the hall (the rule only counts them; where is free). */
function furnished(s: GameState): GameState {
  const g = wishGroupNow(s)!;
  return { ...s, items: [...s.items, ...g.needs.flatMap((n) => Array.from({ length: n.count }, () => ({ uid: uid++, typeId: n.buy, ownerId: 1, roomId: s.tavern.roomId, x: 560, y: 60, facing: 'down' as const, onItemUid: 1 })))] };
}
const world = (s: GameState, here = true) => ({ ...tavernWorld(s, here), guestRamp: true });
/** Plays until `stop`, serving straight from the hand; returns all events. */
function play(s: GameState, stop: (s: GameState) => boolean, serve = true, max = 6 * 60_000): { s: GameState; events: TavernEvent[] } {
  const rng = seededRng(4);
  const events: TavernEvent[] = [];
  const t0 = s.tavern.updatedAt;
  for (let t = SHOP_TICK_MS; t < max && !stop(s); t += SHOP_TICK_MS) {
    const r = stepTavern(s, world(s), SHOP_TICK_MS, rng, t0 + t);
    s = r.state;
    events.push(...r.events);
    if (serve) for (const g of openOrders(s.tavern)) s = deliverOrder({ ...s, tavern: { ...s.tavern, tray: [{ item: g.order!.item }] } }, rng, g.id, t0 + t)!.state;
  }
  return { s, events };
}
const invite = (s: GameState): GameState => {
  const r = inviteWishGroup(s, world(s), seededRng(2), 1000);
  if ('refused' in r) throw new Error(r.refused);
  return r.state;
};

describe('wish group: data', () => {
  it('three groups; every piece can stand in the tavern, and the one the card names is for sale', () => {
    expect(WISH_GROUPS.length).toBe(3);
    for (const g of WISH_GROUPS) {
      for (const n of g.needs) {
        expect(n.anyOf, n.label).toContain(n.buy);
        expect(stallOfItem('furniture', n.buy), n.buy).not.toBeNull();
        for (const id of n.anyOf) expect(['both', 'shop'], id).toContain(getFurnitureType(id).placeIn);
      }
      expect(g.looks.length).toBe(WISH_GROUP_SIZE);
      expect(g.note.length).toBeLessThanOrEqual(112);
      for (const id of g.wish.items) expect(isDrinkId(id) || FOOD_TYPES.some((f) => f.id === id), id).toBe(true);
      expect(g.wish.items).toContain(g.wish.icon);
      expect(getMaterialType(g.wish.icon).rank).toBe('common');
    }
  });
  it('the clothes are real, in the right slot, and never ultra rare or legendary', () => {
    const slots = { top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer', back: 'back' } as const;
    for (const l of WISH_GROUPS.flatMap((g) => g.looks)) {
      for (const [k, slot] of Object.entries(slots)) {
        const id = l[k as keyof typeof slots];
        if (!id) continue;
        const c = CLOTHING.find((x) => x.id === id);
        expect(c?.slot, id).toBe(slot);
        expect(['common', 'rare', undefined], id).toContain(c?.rank);
      }
      for (const c of [l.skin, l.shirt, l.legs, l.shoes]) expect(PALETTE_NAMES).toContain(c);
    }
  });
  it('the pond crew takes every fixed dish with a fish in it', () => {
    const fish = FIXED_FOOD_TYPES.filter((f) => Object.keys(f.inputs).some((i) => materialGroup(i) === 'fish')).map((f) => f.id);
    const crew = WISH_GROUPS.find((g) => g.id === 'pond_crew')!.wish.items as readonly string[];
    for (const id of fish) expect(crew, id).toContain(id);
  });
});

describe('wish group: the note', () => {
  it('never in a new game, nor before its step of the ladder; then the first group', () => {
    expect(wishGroupNow(createNewPlayer(DEFAULT_NEW_PLAYER, 0))).toBeNull();
    const s = later();
    expect(wishGroupNow({ ...s, tavern: { ...s.tavern, renown: stageStep('wishGroup').renown - 1 } })).toBeNull();
    expect(wishGroupNow(s)?.id).toBe('mill_hands');
    expect(wishGroupNow(s, false)).toBeNull();
  });
  it('the ticks follow the hall: pieces, seats at one table, the drink', () => {
    const s = later();
    const v = wishGroupView(s)!;
    expect(v.needs.map((n) => n.ok)).toEqual([false, false, true, true]);
    expect(v.ready).toBe(false);
    expect(inviteWishGroup(s, world(s), seededRng(1), 0)).toEqual({ refused: 'needs' });
    expect(wishGroupView(furnished(s))!.ready).toBe(true);
    const dry = furnished({ ...s, tavern: { ...s.tavern, taps: s.tavern.taps.map((t) => ({ ...t, mugs: 2 })) } });
    expect(wishGroupView(dry)!.needs.at(-1)).toMatchObject({ kind: 'wish', have: 2, want: 3, ok: false });
    const inBag = { ...s, items: [...s.items, { uid: 850, typeId: 'candle_stand', ownerId: 1, roomId: null, x: 0, y: 0, facing: 'down' as const, onItemUid: null }] };
    expect(wishGroupView(inBag)!.needs[0]!.bag).toBe('candle_stand');
  });
  it('another time: free, and the next group writes after WISH_GROUP_GAP_SERVED more orders, in turn', () => {
    const off = sendWishGroupOff(later(40), world(later(40)), 5)!;
    expect(off.player.wallet).toEqual(later(40).player.wallet);
    expect(off.tavern.renown).toBe(later(40).tavern.renown);
    expect(wishGroupNow(off)).toBeNull();
    const served = (n: number): GameState => ({ ...off, player: { ...off.player, seen: { ...off.player.seen, ...seenOf({ 'served:root_ale': n }) } } });
    expect(wishGroupNow(served(39 + WISH_GROUP_GAP_SERVED))).toBeNull();
    expect(wishGroupNow(served(40 + WISH_GROUP_GAP_SERVED))?.id).toBe('pond_crew');
  });
});

describe('wish group: the seats', () => {
  const at = (uid: number, x: number, y: number) => ({ uid, index: 0, x, y, facing: 'down' as const, tableUid: 7, spot: { x, y } });
  it('the ends and the middle of a long table read from every side; three in a row or huddled in a corner do not', () => {
    expect(wishGroupSeats([at(1, 114, 368), at(2, 270, 368), at(3, 208, 338)])).not.toBeNull();
    expect(wishGroupSeats([at(1, 146, 368), at(2, 238, 368), at(3, 208, 338)])).toBeNull(); // plain table, seen 25 Dec: two hid each other
    expect(wishGroupSeats([at(1, 268, 252), at(2, 300, 252), at(3, 332, 252)])).toBeNull();
    expect(wishGroupSeats([at(1, 146, 368), at(2, 174, 336), at(3, 174, 400)])).toBeNull();
    expect(wishGroupSeats([at(1, 402, 208), at(2, 494, 208), { ...at(3, 448, 178), tableUid: 8 }])).toBeNull();
  });
  it('with more chairs the best three are taken', () => {
    const seats = [at(1, 402, 208), at(4, 420, 185), at(2, 494, 208), at(3, 448, 178)];
    expect(wishGroupSeats(seats)!.map((s) => s.uid)).toEqual([1, 2, 3]);
  });
  it('without a long table the card points at one, in the bag or for sale', () => {
    const s = later();
    const bare = { ...s, items: s.items.filter((i) => i.typeId !== 'long_table') };
    const seat = (x: GameState) => wishGroupView(x)!.needs.find((n) => n.kind === 'seats');
    expect(seat(bare)).toMatchObject({ ok: false, bag: null, buy: 'long_table' });
    expect(seat({ ...s, items: s.items.map((i) => (i.typeId === 'long_table' ? { ...i, roomId: null } : i)) })).toMatchObject({ bag: 'long_table' });
    expect(seat(s)).toMatchObject({ ok: true, buy: 'chair' });
  });
  it('the card says when they are too close', () => {
    const s = withLongTable(withAle());
    const tight = { ...later(), items: s.items };
    expect(wishGroupView(tight)!.needs.find((n) => n.kind === 'seats')).toMatchObject({ have: 3, ok: false, crowded: true });
  });
});

describe('wish group: the visit', () => {
  it('three walk in together, sit at one table, order what they asked for, pay the normal price and give the renown once', () => {
    const s0 = furnished(later());
    const s = invite(s0);
    expect(s.tavern.guests.length).toBe(WISH_GROUP_SIZE);
    expect(new Set(s.tavern.guests.map((g) => g.groupId)).size).toBe(1);
    expect(inviteWishGroup(s, world(s), seededRng(1), 0)).toEqual({ refused: 'here' });
    const seats = tavernSeats(s.items, s.tavern.roomId);
    const tables = s.tavern.guests.map((g) => seats.find((k) => k.uid === g.seat!.uid && k.index === g.seat!.index)!.tableUid);
    expect(new Set(tables).size).toBe(1);

    const { s: end, events } = play(s, (x) => x.tavern.guests.length === 0);
    expect(end.tavern.guests.length).toBe(0);
    const orders = events.filter((e) => e.t === 'order');
    expect(orders.map((e) => e.item)).toEqual(['root_ale', 'root_ale', 'root_ale']);
    expect(orders.every((e) => e.price === getMaterialType('root_ale').baseValue && !e.riddle)).toBe(true);
    const done = events.filter((e) => e.t === 'wish_group');
    expect(done.length).toBe(1);
    expect(done[0]).toMatchObject({ id: 'mill_hands', renown: WISH_GROUP_RENOWN });
    // Per guest at least RENOWN_BASE as always, and the bonus exactly once on top.
    const perGuest = (end.tavern.renown - s0.tavern.renown - WISH_GROUP_RENOWN) / WISH_GROUP_SIZE;
    expect(perGuest).toBeGreaterThanOrEqual(RENOWN_BASE);
    expect(perGuest).toBeLessThan(RENOWN_BASE + 10);
    // Never gems from the group itself.
    expect(end.player.wallet).toEqual(s0.player.wallet);
    expect(end.player.seen[wishMetKey('mill_hands')]!.count).toBe(1);
    expect(wishGroupHere(end.player.seen)).toBeNull();
    expect(wishGroupNow(end)).toBeNull();
    expect(wishGroupBook(end.player.seen).length).toBe(1);
    // The next note is another group.
    expect(end.player.seen[WISH_TURN_KEY]!.count).toBe(1);
    expect(end.player.seen[WISH_SINCE_KEY]).toBeDefined();
  });
  it('no clock: nobody of them leaves however long it takes', () => {
    const { s, events } = play(invite(furnished(later())), () => false, false, 20 * 60_000);
    expect(events.some((e) => e.t === 'unhappy')).toBe(false);
    expect(openOrders(s.tavern).filter((g) => g.wishGroup).length).toBe(3);
  });
  it('sold out in between: they sit and wait, and order when there is some again', () => {
    const s = invite(furnished(later()));
    const taps = s.tavern.taps;
    const dry = play({ ...s, tavern: { ...s.tavern, taps: [] } }, () => false, false, 3 * 60_000).s;
    expect(dry.tavern.guests.filter((g) => g.wishGroup && g.seated).length).toBe(3);
    expect(openOrders(dry.tavern).length).toBe(0);
    const full = play({ ...dry, tavern: { ...dry.tavern, taps } }, (x) => openOrders(x.tavern).length === 3, false);
    expect(openOrders(full.s.tavern).length).toBe(3);
  });
  it('every table taken: they wait, nobody new comes before them, and they walk in when it empties', () => {
    const base = furnished(later());
    const theirs = invite(base).tavern.guests[0]!;
    const seat = tavernSeats(base.items, base.tavern.roomId).find((k) => k.uid === theirs.seat!.uid && k.index === theirs.seat!.index)!;
    const s0 = { ...base, tavern: { ...base.tavern, nextGuestInMs: 0 } };
    // One ordinary guest sits at the only long table.
    const one = { ...theirs, id: -500, wishGroup: undefined, phase: 'order' as const, seated: true, path: [], x: seat.x, y: seat.y, order: { item: 'root_ale' as const, price: 5 } };
    const taken = { ...s0, tavern: { ...s0.tavern, guests: [one] } } as unknown as GameState;
    const r = inviteWishGroup(taken, world(taken), seededRng(1), 0);
    if ('refused' in r) throw new Error(r.refused);
    expect(r.waiting).toBe(true);
    expect(wishGroupView(r.state)).toMatchObject({ coming: true, here: false });
    const held = play(r.state, () => false, false, 60_000).s;
    expect(held.tavern.guests.length).toBe(1);
    const came = play({ ...held, tavern: { ...held.tavern, guests: [] } }, (x) => wishGroupHere(x.player.seen) !== null, false, 5_000).s;
    expect(came.tavern.guests.filter((g) => g.wishGroup).length).toBe(3);
    expect(Object.keys(came.player.seen).some((k) => k.startsWith('wishgroup:wait'))).toBe(false);
    // Something missing meanwhile: the evening goes on, ordinary guests keep coming.
    const missing = { ...r.state, tavern: { ...r.state.tavern, guests: [], taps: r.state.tavern.taps.map((t) => ({ ...t, mugs: 2 })) } };
    expect(play(missing, (x) => x.tavern.guests.length > 0, false, 3 * 60_000).s.tavern.guests.length).toBeGreaterThan(0);
    // Another time also takes a waiting group away.
    expect(wishGroupView(sendWishGroupOff(r.state, world(r.state), 1)!)).toBeNull();
  });
  it('no way to the seats is said at once, never a wait that keeps guests out', () => {
    const s = furnished(later());
    const w = world(s);
    expect(inviteWishGroup(s, { ...w, grid: { ...w.grid, blocked: w.grid.blocked.map(() => true) } as typeof w.grid }, seededRng(1), 0)).toEqual({ refused: 'blocked' });
  });
  it('another time while they are inside: they walk out, nothing is lost, no unhappy guest', () => {
    const waiting = play(invite(furnished(later())), (x) => openOrders(x.tavern).length === 3, false).s;
    const off = sendWishGroupOff(waiting, world(waiting), waiting.tavern.updatedAt)!;
    expect(off.tavern.guests.every((g) => g.phase === 'leave')).toBe(true);
    const { s, events } = play(off, (x) => x.tavern.guests.length === 0);
    expect(s.tavern.guests.length).toBe(0);
    expect(events.some((e) => e.t === 'unhappy' || e.t === 'wish_group')).toBe(false);
    expect(s.tavern.taps).toEqual(waiting.tavern.taps);
    expect(wishGroupNow(s)).toBeNull();
  });
  it('the game closes while they walk in: after the break the same note hangs there again; a closed game with open orders goes on', () => {
    const walking = invite(furnished(later()));
    const w = world(walking);
    let s = catchUpTavern(walking, w, walking.tavern.updatedAt + 1000, seededRng(1)).state;
    s = stepTavern(s, world(s), SHOP_TICK_MS, seededRng(1), s.tavern.updatedAt + SHOP_TICK_MS).state;
    expect(wishGroupHere(s.player.seen)).toBeNull();
    expect(wishGroupView(s)).toMatchObject({ id: 'mill_hands', here: false });

    const waiting = play(walking, (x) => openOrders(x.tavern).length === 3, false).s;
    const read = readSave(toSaveText(waiting, 5));
    if (!read.ok) throw new Error('save');
    const loaded = read.state;
    expect(loaded.player.seen[wishHereKey('mill_hands')]).toBeDefined();
    const back = catchUpTavern(loaded, world(loaded), loaded.tavern.updatedAt + 1000, seededRng(1)).state;
    const end = play(back, (x) => wishGroupHere(x.player.seen) === null);
    expect(end.events.filter((e) => e.t === 'wish_group').length).toBe(1);
  });
  it('the other two groups order from the food counter', () => {
    for (const turn of [1, 2]) {
      const base = later(40, { [WISH_TURN_KEY]: turn });
      const dish = wishGroupNow(base)!.wish.icon as MaterialId;
      const hatch = stashPieces(base.items, base.tavern.roomId)[0];
      const s = furnished({ ...base, tavern: { ...base.tavern, stash: [{ pieceUid: hatch?.uid ?? 1, slot: 0, dish, plates: 3 }] } });
      const { events } = play(invite(s), (x) => wishGroupHere(x.player.seen) === null);
      expect(events.filter((e) => e.t === 'order').map((e) => e.item)).toEqual([dish, dish, dish]);
      expect(events.filter((e) => e.t === 'wish_group').length).toBe(1);
    }
  });
});

describe('wish group: balance', () => {
  it('the bonus is at most a tenth of the renown the orders between two notes give', () => {
    expect(WISH_GROUP_RENOWN).toBeLessThanOrEqual(0.1 * RENOWN_BASE * (WISH_GROUP_GAP_SERVED + WISH_GROUP_SIZE));
  });
});
