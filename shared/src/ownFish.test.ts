// YOUR OWN FISH IN THE TANK (30 Dec 2026, SAVE 91): the player picks which fish swim; nothing is ever made or lost.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { AQUARIUM_ROOM_CHOSEN, AQUARIUM_ROOM_FISH, FISH_SIZES } from './config.ts';
import { fishStock, noteCaughtSize } from './fishMarket.ts';
import { pickUpItem } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { furnitureStage } from './staging.ts';
import { getCatchType } from './fish.ts';
import { chosenFish, returnOrphanShown, roomSwimmers, setShown, showcaseAppeal, showcaseView, showSlotsOf } from './showcase.ts';

const big = getCatchType('mudfin').maxCm!;
const low = getCatchType('mudfin').minCm!;
function setup(...tanks: string[]): { s: GameState; uids: number[] } {
  let s = applyChange(createNewPlayer(), { reason: 'debug', addFurniture: tanks }, 1)!;
  for (const cm of [low, low, big]) {
    const next = applyChange(s, { reason: 'debug', materials: { mudfin: 1 } }, 2)!;
    s = { ...next, player: noteCaughtSize(next.player, s.player, 'mudfin', cm) };
  }
  const uids = tanks.map((t, k) => s.items.filter((i) => i.typeId === t)[tanks.slice(0, k).filter((x) => x === t).length]!.uid);
  return { s: { ...s, items: s.items.map((i) => (uids.includes(i.uid) ? { ...i, roomId: s.tavern.roomId } : i)) }, uids };
}
const stock = (s: GameState) => fishStock(s.player, 'mudfin');

describe('your own fish', () => {
  it('the asked size goes in and the very same fish comes back', () => {
    const { s, uids: [uid] } = setup('fish_tank');
    expect(stock(s)).toEqual({ small: 2, medium: 0, large: 0, huge: 1 });
    const inTank = setShown(s, uid!, 0, 'mudfin', 5, 'huge')!;
    expect(stock(inTank)).toEqual({ small: 2, medium: 0, large: 0, huge: 0 });
    expect(chosenFish(inTank.items.find((i) => i.uid === uid)!)).toMatchObject([{ id: 'mudfin', slot: 0, sizeName: 'huge' }]);
    expect(stock(setShown(inTank, uid!, 0, null, 6)!)).toEqual(stock(s));
  });

  it('refuses a size you do not have, a full spot, a thing and a slot too many; two of a kind may swim together', () => {
    const { s, uids: [uid, bowl] } = setup('fish_tank', 'fish_bowl');
    expect(setShown(s, uid!, 0, 'mudfin', 5, 'large')).toBeNull();
    expect(setShown(s, uid!, 0, 'mudfin', 5)).toBeNull(); // no medium one
    expect(setShown(s, uid!, 0, 'wood', 5, 'small')).toBeNull();
    expect(setShown(s, bowl!, 1, 'mudfin', 5, 'small')).toBeNull();
    const one = setShown(s, uid!, 0, 'mudfin', 5, 'small')!;
    expect(setShown(one, uid!, 0, 'mudfin', 6, 'huge')).toBeNull();
    expect(setShown(one, uid!, 2, 'mudfin', 6, 'small')).not.toBeNull();
  });

  it('a tank that is picked up gives its fish back, each at its size', () => {
    const { s, uids: [uid] } = setup('fish_tank');
    const full = setShown(setShown(s, uid!, 0, 'mudfin', 5, 'huge')!, uid!, 1, 'mudfin', 6, 'small')!;
    const back = returnOrphanShown({ ...full, items: pickUpItem(full.items, uid!) }, 7);
    expect(stock(back)).toEqual(stock(s));
    expect(back.items.find((i) => i.uid === uid)!.shown).toBeUndefined();
  });

  it('property: any order of moves keeps the number of each size', () => {
    fc.assert(fc.property(fc.array(fc.record({ t: fc.nat(1), slot: fc.nat(5), size: fc.constantFrom(...FISH_SIZES, null) }), { maxLength: 30 }), (moves) => {
      const { s, uids } = setup('fish_tank', 'long_tank');
      let now = s;
      for (const m of moves) now = setShown(now, uids[m.t]!, m.slot, m.size && 'mudfin', 9, m.size ?? undefined) ?? now;
      const total = stock(now);
      for (const i of now.items) for (const f of chosenFish(i)) total[f.sizeName]++;
      expect(total).toEqual(stock(s));
    }));
  });
});

describe('what swims', () => {
  const withBest = (s: GameState): GameState => ({ ...s, player: { ...s.player, fishRecords: { mudfin: { cm: big, g: 1, at: 1 }, stripe_pike: { cm: 40, g: 1, at: 1 }, reed_minnow: { cm: 7, g: 1, at: 1 } } } });
  it('empty = your best catches by themselves; one of your own = only that one; the other tank keeps its own', () => {
    const { s, uids: [a, b] } = setup('fish_tank', 'fish_tank');
    const own = withBest(s);
    expect(showcaseView(own, a!)?.swim).toHaveLength(3);
    const next = setShown(own, a!, 0, 'mudfin', 5, 'small')!;
    expect(showcaseView(next, a!)?.swim?.map((f) => f.id)).toEqual(['mudfin']);
    expect(showcaseView(next, a!)?.swim?.[0]!.cm).toBeLessThan(big);
    expect(showcaseView(next, b!)?.swim).toHaveLength(3);
    expect(showcaseView(next, a!)?.slots.map((x) => x?.size ?? null)).toEqual(['small', null, null]);
  });
  it('nothing caught: two perch; many tanks: never more than a room may draw, and your own fish always show', () => {
    const { s, uids } = setup('fish_tank', ...Array<string>(6).fill('long_tank'));
    expect(showcaseView(s, uids[0]!)?.swim?.map((f) => f.id)).toEqual(['pebble_perch', 'pebble_perch']);
    const items = s.items.filter((i) => uids.includes(i.uid));
    const count = (m: Map<number, unknown[]>) => [...m.values()].reduce((n, f) => n + f.length, 0);
    expect(count(roomSwimmers(withBest(s).player, items))).toBeLessThanOrEqual(AQUARIUM_ROOM_FISH);
    const full = items.map((i) => ({ ...i, shown: { ids: Array<string>(showSlotsOf(i.typeId)).fill('mudfin') } }));
    expect(count(roomSwimmers(s.player, full))).toBe(AQUARIUM_ROOM_CHOSEN);
  });
  it('a room takes no more of your fish than it shows; one out makes place again, and nothing is lost', () => {
    const { s, uids } = setup(...Array<string>(6).fill('long_tank'));
    let now: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, mudfin: 40 } } };
    let inside = 0;
    for (const uid of uids) for (let slot = 0; slot < showSlotsOf('long_tank'); slot++) {
      const next = setShown(now, uid, slot, 'mudfin', 5);
      expect(next !== null).toBe(inside < AQUARIUM_ROOM_CHOSEN);
      if (next) [now, inside] = [next, inside + 1];
    }
    expect(inside).toBe(AQUARIUM_ROOM_CHOSEN);
    expect(uids.reduce((n, uid) => n + showcaseView(now, uid)!.swim!.length, 0)).toBe(inside); // every one is seen
    expect(now.player.materials.mudfin).toBe(40 - inside);
    expect(showcaseView(now, uids[5]!)?.roomFull).toBe(true);
    const out = setShown(now, uids[0]!, 0, null, 6)!;
    expect(showcaseView(out, uids[5]!)?.roomFull).toBeUndefined();
    expect(setShown(out, uids[5]!, 4, 'mudfin', 7)?.player.materials.mudfin).toBe(40 - inside);
  });
  it('fish in a tank add no appeal, and an aquarium stays in the stalls from the start', () => {
    const { s, uids: [a] } = setup('fish_tank');
    expect(showcaseAppeal(setShown(s, a!, 0, 'mudfin', 5, 'huge')!.items)).toBe(showcaseAppeal(s.items));
    expect(furnitureStage('fish_tank')).toBeNull();
  });
});
