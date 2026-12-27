import { describe, expect, it } from 'vitest';
import {
  MATERIAL_TYPES, SAVE_VERSION, TIDY_FRESH_LIFE_MS, addSeen, bagSlotsOf, applyChange, clothingCount, createNewPlayer, OPENING_BEFORE_22DEC, deliverOrder, deliverPitcher,
  guestLook, handOver, isFresh, lastTableProgress, leaveCrumbs, pitcherMugs, readSave, recordServed, seatKey, takeFresh, tavernSeats,
  toSaveText, wipeCrumbs, type GameState, type Guest, type MaterialId,
} from './index.ts';

const CAP = 'last_table_cap';
const FOOD = 'roasted_turnip';
const ALE = 'root_ale';
const AT = 1_000_000;
const rng = () => 0.4;
const count = (s: GameState) => clothingCount(s.player, CAP);
const grants = (s: GameState) => s.ledger.filter(e => e.reason === 'deed' && e.clothing?.[CAP] === 1);
const fresh = () => createNewPlayer(OPENING_BEFORE_22DEC, AT - 1000);

function order(s: GameState, item: MaterialId, n = 1): GameState {
  const guests = tavernSeats(s.items, s.tavern.roomId).slice(0, n).map((seat, i): Guest => ({
    id: 21 + i, groupId: 21, kind: 'chatty', look: guestLook(i + 1), kind2: 'table', x: seat.x, y: seat.y,
    facing: seat.facing, path: [], speed: 72, phase: 'order', seat: { uid: seat.uid, index: seat.index }, seated: true,
    tolerance: 1, waitMs: 0, order: { item, price: 9, coins: 9 }, patienceMs: 50000, warned: false,
    talkInMs: 99999, sipInMs: 0, reaction: null,
  }));
  return { ...s, tavern: { ...s.tavern, guests, tray: n === 1 ? [{ item }] : pitcherMugs(item, n, 21) } };
}

function wiped(s: GameState, at = AT, i = 0): GameState {
  const seat = tavernSeats(s.items, s.tavern.roomId)[i]!;
  const key = seatKey(seat);
  const tidy = wipeCrumbs(leaveCrumbs(s.tavern.tidy, key, seat.x, seat.y, at - 1), key, at)!;
  return { ...s, tavern: { ...s.tavern, tidy } };
}
const serve = (s: GameState, item: MaterialId, at = AT + 1) => deliverOrder(order(s, item), rng, 21, at)!.state;
function reload(s: GameState, at: number): GameState {
  const read = readSave(toSaveText(s, at));
  if (!read.ok) throw Error(read.problem);
  expect(read.dropped).toBe(0);
  return read.state;
}

describe('D24 Last Table cap', () => {
  for (const [first, last] of [[FOOD, ALE], [ALE, FOOD], ['root_ale_aged', FOOD]] as const) {
    it('counts the fresh delivery itself after ' + first, () => {
      const firstDone = serve(fresh(), first, AT - 200);
      const control = serve(firstDone, last);
      const reward = serve(wiped(firstDone), last);
      expect(lastTableProgress(control.player)).toEqual({ dish: true, drink: true });
      expect(count(control)).toBe(0);
      expect(count(reward)).toBe(1);
      expect(grants(reward)).toHaveLength(1);
      expect(grants(reward)[0]!.at).toBe(AT + 1);
      expect(reward.player.seen[CAP]?.count).toBe(1);
      expect(reward.look).toEqual(control.look);
      expect(reward.player.wallet).toEqual(control.player.wallet);
      expect(reward.player.xp).toBe(control.player.xp);
      expect(reward.player.level).toBe(control.player.level);
      expect(Object.keys(reward.player).sort()).toEqual(Object.keys(control.player).sort());
      expect(Object.keys(reward.tavern).sort()).toEqual(Object.keys(wiped(control).tavern).sort());
      expect(SAVE_VERSION).toBeGreaterThanOrEqual(79); // 81 = the Hearthkeeper set (clothing ids); 80 = the great hearth (new id); 79 = the dog (Player.dog); 78 = the loose cellar cask (new id); 77 = the big cellar (Room.plan); 76 = silver, gold and cobalt; 75 = the kitchen chain; 74 = learning recipes; 57 + 58 + 59 + 60 + 61 + 62 + 63 (+ 64 splice S4) + 65 (+ 66 splice S5) (+ 67 jewels) (+ 68 jewel plinth) (+ 69 sevenfold) (+ 70 woodland state) (+ 71 food counter) (+ 72 Player.equipped) (+ 73 own worlds) = old-client guards (no shape change); the cap itself needs no bump
    });
  }

  it('requires both positive service counts and a completed handover, not ownership or a zero-count sighting', () => {
    for (const [only, missing] of [[FOOD, ALE], [ALE, FOOD]] as const) {
      const s = wiped(fresh());
      s.player.seen = addSeen(addSeen(s.player.seen, missing, 5, AT), 'served:' + missing, 0, AT);
      const once = serve(s, only);
      expect(count(once)).toBe(0);
      expect(count(serve(once, missing, AT + 2))).toBe(0); // previous freshness was consumed
    }
    const waiting = order(wiped(serve(fresh(), FOOD, AT - 50)), ALE);
    waiting.tavern.tray = [];
    expect(deliverOrder(waiting, rng, 21, AT + 1)).toBeNull();
    expect(grants(waiting)).toHaveLength(0);
    expect(isFresh(waiting.tavern.tidy, seatKey(waiting.tavern.guests[0]!.seat!), AT + 1)).toBe(true);
  });

  it('uses the exact seat and strict freshness deadline', () => {
    const s = serve(fresh(), FOOD, AT - 10);
    expect(count(serve(wiped(s, AT, 1), ALE))).toBe(0);
    expect(count(serve(wiped(s), ALE, AT + TIDY_FRESH_LIFE_MS))).toBe(0);
    expect(count(serve(wiped(s), ALE, AT + TIDY_FRESH_LIFE_MS - 1))).toBe(1);
  });

  it('counts a second wipe during the renown cooldown', () => {
    const s = wiped(serve(wiped(fresh(), AT - 100), ALE, AT - 50));
    const key = seatKey(tavernSeats(s.items, s.tavern.roomId)[0]!);
    expect(takeFresh(s.tavern.tidy, key, AT + 1).renown).toBe(0);
    expect(count(serve(s, FOOD))).toBe(1);
  });

  it('credits a returning keeper once and keeps the deed after reload and trading away', () => {
    const s = fresh();
    s.player.seen = recordServed(recordServed(s.player.seen, ALE, AT - 80), FOOD, AT - 50);
    const old = reload(s, AT - 20);
    expect(count(old)).toBe(0);
    const awarded = reload(serve(wiped(old), ALE), AT + 10);
    expect(count(awarded)).toBe(1);
    const again = serve(wiped(awarded, AT + 200), FOOD, AT + 201);
    expect(count(again)).toBe(1);
    const traded = applyChange(again, { reason: 'trade', removeClothing: { [CAP]: 1 } }, AT + 250)!;
    const final = serve(wiped(reload(traded, AT + 280), AT + 300), ALE, AT + 301);
    expect(count(final)).toBe(0);
    expect(grants(final)).toHaveLength(1);
  });

  it('a present copy received via trade suppresses the award even without Book discovery', () => {
    const s = applyChange(fresh(), { reason: 'trade', addClothing: [CAP] }, AT - 100)!;
    expect(s.player.seen[CAP]).toBeUndefined();
    const served = serve(wiped(serve(s, ALE, AT - 50)), FOOD);
    expect(count(served)).toBe(1);
    expect(grants(served)).toHaveLength(0);
  });

  it('grants to the wardrobe even when material slots are full', () => {
    const s = fresh();
    const materials = Object.fromEntries(MATERIAL_TYPES.slice(0, bagSlotsOf()).map(m => [m.id, 1]));
    const full = applyChange(s, { reason: 'debug', materials }, AT - 100)!;
    const awarded = serve(wiped(serve(full, ALE, AT - 20)), FOOD);
    expect(count(awarded)).toBe(1);
    expect(awarded.player.materials).toEqual(full.player.materials);
  });

  it('counts the second member of a pitcher group when that member has the fresh seat', () => {
    const s = order(wiped(serve(fresh(), FOOD, AT - 20), AT, 1), ALE, 3);
    const d = deliverPitcher(s, rng, 21, AT + 1)!;
    expect(d.served.map(x => count(x.state))).toEqual([0, 1, 1]);
    expect(grants(d.state)).toHaveLength(1);
  });

  it('a bar handover has no recorded table drink', () => {
    const s = order(fresh(), ALE);
    Object.assign(s.tavern.guests[0]!, { kind2: 'bar', seat: null, seated: false });
    const bar = handOver(s, rng, 21)!.state;
    expect(bar.player.seen['served:' + ALE]).toBeUndefined();
    expect(count(serve(wiped(bar), FOOD))).toBe(0);
  });
});
