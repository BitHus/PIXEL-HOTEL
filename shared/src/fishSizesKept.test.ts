// A FISH KEEPS ITS SIZE wherever it goes and comes back from (review 821, 29 Dec): laid on a floor or the land, on a shelf, in a pond, sent as a
// gift that was refused, in a pan whose stove is gone, in a wild world that is given up. Else a small one came back dearer and a huge one cheaper.
import { describe, expect, it } from 'vitest';
import { returnOrphanCooks, startCook } from './cooking.ts';
import { DROP_LIFE_MS } from './config.ts';
import { fishPrice, fishRows, fishStock, type FishSize } from './fishMarket.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType } from './materials.ts';
import { giftableItems, parseGiftItem, receiveGift, refundGift, takeGift } from './net/gift.ts';
import { createNewPlayer } from './newPlayer.ts';
import { newRealm } from './realm/state.ts';
import { dropRealmItem } from './realm/drops.ts';
import { stockFish, unstockFish } from './realm/pondStock.ts';
import type { WaterBody } from './realm/water.ts';
import { bankExpiredDrops, dropItem } from './roomDrops.ts';
import { readSave, toSaveText } from './save.ts';
import { clearShown, setShown } from './showcase.ts';
import { offerSeeds, seekWorld } from './worlds.ts';

const T = 10_000;
type Counts = Partial<Record<FishSize, number>>;
const withFish = (id: string, c: Counts): GameState => {
  const n = Object.values(c).reduce((a, b) => a + b, 0);
  const s = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', materials: { [id]: n, wood: 5 } }, 1_100)!;
  return { ...s, player: { ...s.player, fishSizes: { [id]: { small: c.small ?? 0, large: c.large ?? 0, huge: c.huge ?? 0 } } } };
};
const worth = (s: GameState): number => fishRows(s.player).reduce((n, r) => n + r.qty * r.price, 0);
const stockOf = (s: GameState, id: string): Record<FishSize, number> => fishStock(s.player, id);
const hotel = (s: GameState): GameState => ({ ...s, currentRoomId: s.rooms.find((r) => r.kind === 'hotel')!.id });
const reload = (s: GameState): GameState => {
  const r = readSave(toSaveText(s, T));
  if (!r.ok) throw new Error('save');
  return r.state;
};

describe('a fish keeps its size', () => {
  it('on the floor of a room and back: the review case (a small Old King Barbel went from 28 to 46 gems)', () => {
    expect([fishPrice('old_king_barbel', 'small'), fishPrice('old_king_barbel', 'medium'), fishPrice('old_king_barbel', 'huge')]).toEqual([28, 46, 138]);
    for (const c of [{ small: 1 }, { huge: 1 }, { medium: 1 }, { small: 1, medium: 1, large: 1, huge: 2 }] as Counts[]) {
      const s = hotel(withFish('old_king_barbel', c));
      const n = Object.values(c).reduce((a, b) => a + b, 0);
      for (const qty of [1, n]) {
        const down = dropItem(s, 'old_king_barbel', qty, { x: 100, y: 100 }, T);
        if (!down.ok) throw new Error(down.problem);
        const up = bankExpiredDrops(reload(down.state), T + DROP_LIFE_MS).state;
        expect(stockOf(up, 'old_king_barbel'), JSON.stringify([c, qty])).toEqual(stockOf(s, 'old_king_barbel'));
        expect(worth(up)).toBe(worth(s));
      }
    }
  });

  it('merged into a pile on a full floor, small and huge both come back as they were', () => {
    let s = hotel(withFish('mudfin', { small: 1, huge: 1 }));
    const wood = dropItem(s, 'wood', 1, { x: 100, y: 100 }, T);
    if (!wood.ok) throw new Error(wood.problem);
    // fill the floor up with other things, one place left for the first fish
    const room = wood.state.rooms.find((r) => r.id === s.currentRoomId)!;
    const filler = Array.from({ length: 200 }, (_, i) => ({ ...room.drops![0]!, id: 90_000 + i }));
    for (let left = 0; left < 200; left++) {
      s = { ...wood.state, rooms: wood.state.rooms.map((r) => (r.id === room.id ? { ...r, drops: filler.slice(left) } : r)) };
      const a = dropItem(s, 'mudfin', 1, { x: 100, y: 100 }, T);
      if (!a.ok) continue;
      const b = dropItem(a.state, 'mudfin', 1, { x: 100, y: 100 }, T);
      if (!b.ok) throw new Error(b.problem);
      expect(b.state.rooms.find((r) => r.id === room.id)!.drops!.filter((d) => d.item === 'mudfin')).toHaveLength(1);
      expect(stockOf(bankExpiredDrops(b.state, T + DROP_LIFE_MS).state, 'mudfin')).toEqual({ small: 1, medium: 0, large: 0, huge: 1 });
      return;
    }
    throw new Error('never full');
  });

  it('on the land and back', () => {
    const s = withFish('mudfin', { huge: 1 });
    const grid = { size: 8, h: 8, get: () => 0 } as never;
    let down;
    try {
      down = dropRealmItem(s, grid, 'mudfin', 1, { x: 2, y: 1, z: 2 } as never, { x: 1, y: 0 }, T);
    } catch {
      throw new Error('the fake grid no longer fits');
    }
    if (!down.ok) throw new Error(down.problem);
    expect(stockOf(bankExpiredDrops(down.state, T + DROP_LIFE_MS).state, 'mudfin').huge).toBe(1);
  });

  it('on a shelf and back, one at a time, swapped or all at once', () => {
    let s = applyChange(withFish('mudfin', { small: 1, huge: 1 }), { reason: 'debug', addFurniture: ['curio_shelf'] }, T)!;
    const uid = s.items.find((i) => i.typeId === 'curio_shelf')!.uid;
    s = { ...s, items: s.items.map((i) => (i.uid === uid ? { ...i, roomId: s.currentRoomId } : i)) };
    const all = stockOf(s, 'mudfin');
    const one = setShown(s, uid, 0, 'mudfin', T)!;
    expect(stockOf(one, 'mudfin')).toEqual({ small: 0, medium: 0, large: 0, huge: 1 });
    expect(stockOf(setShown(reload(one), uid, 0, null, T)!, 'mudfin')).toEqual(all);
    expect(stockOf(setShown(one, uid, 0, 'wood', T)!, 'mudfin')).toEqual(all);
    const two = setShown(one, uid, 1, 'mudfin', T)!;
    expect(two.player.materials.mudfin).toBeUndefined();
    expect(stockOf(clearShown(two, uid, T)!, 'mudfin')).toEqual(all);
    expect(stockOf(setShown(setShown(two, uid, 0, null, T)!, uid, 1, null, T)!, 'mudfin')).toEqual(all);
  });

  it('in a pond and back', () => {
    const s = withFish('mudfin', { huge: 1 });
    const cells = Array.from({ length: 60 }, (_, i) => ({ x: i % 10, y: 1, z: Math.floor(i / 10) }));
    const body = { surface: cells, cells: new Set(cells.map((c) => `${c.x},${c.y},${c.z}`)), volume: 200, depth: 3, deep: 3 } as unknown as WaterBody;
    const put = stockFish(s, body, 'mudfin', T);
    if (!put.ok) throw new Error(put.problem);
    const back = unstockFish(reload(put.state), body, 'mudfin', T);
    if (!back.ok) throw new Error(back.problem);
    expect(stockOf(back.state, 'mudfin')).toEqual(stockOf(s, 'mudfin'));
    // and with the wild world it swims in
    const wild = { id: 7, realm: { ...put.state.realm, chunks: {}, plants: {}, trees: {}, drops: [] }, foundAt: 1 };
    const w = { ...put.state, worlds: { ...put.state.worlds, wild } };
    const gone = seekWorld(w, offerSeeds(w)[0]!.id, true, T, true);
    if (!gone.ok) throw new Error(gone.problem);
    expect(stockOf(gone.state, 'mudfin')).toEqual(stockOf(s, 'mudfin'));
  });

  it('left lying in a wild world that is given up', () => {
    const s = hotel(withFish('mudfin', { small: 1, huge: 1 }));
    const down = dropItem(s, 'mudfin', 2, { x: 100, y: 100 }, T);
    if (!down.ok) throw new Error(down.problem);
    const lying = down.state.rooms.flatMap((r) => r.drops ?? []).map((d) => ({ ...d, lvl: 1 }));
    const w = { ...down.state, worlds: { ...down.state.worlds, wild: { id: 7, realm: { ...newRealm(5), drops: lying }, foundAt: 1 } } };
    const gone = seekWorld(w, offerSeeds(w)[0]!.id, true, T, true);
    if (!gone.ok) throw new Error(gone.problem);
    expect(stockOf(gone.state, 'mudfin')).toEqual({ small: 1, medium: 0, large: 0, huge: 1 });
  });

  it('in a pan whose stove is gone', () => {
    let s = applyChange(withFish('mudfin', { huge: 1 }), { reason: 'debug', materials: { potato: 1 } }, T)!;
    const stove = s.items.find((i) => i.typeId === 'stove')!.uid;
    s = { ...s, player: { ...s.player, recipes: [...(s.player.recipes ?? []), 'mudfin_fritters'] } };
    const on = startCook(s, stove, 'mudfin_fritters', 1, T);
    if (!on) throw new Error('did not cook');
    const gone = returnOrphanCooks({ ...reload(on), items: on.items.filter((i) => i.uid !== stove) }, T + 1);
    expect(stockOf(gone, 'mudfin').huge).toBe(1);
  });

  it('a refused gift', () => {
    expect(getMaterialType('mudfin').rank).toBe('common');
    const s = withFish('mudfin', { huge: 1 });
    const key = 'a'.repeat(16);
    const sent = takeGift(s, { kind: 'material', id: 'mudfin', fishSize: 'huge' }, 'Robin', key, T)!;
    expect(stockOf(refundGift(reload(sent), key, T), 'mudfin').huge).toBe(1);
  });

  it('an accepted gift: the size travels with it, small, medium, large and huge', () => {
    for (const size of ['small', 'medium', 'large', 'huge'] as const) {
      const bag = withFish('mudfin', { [size]: 1 });
      const choice = giftableItems(bag).find(i => i.kind === 'material' && i.id === 'mudfin')!;
      expect(choice).toEqual({ kind: 'material', id: 'mudfin', ...(size === 'medium' ? {} : { fishSize: size }) });
      const sent = takeGift(bag, choice, 'Robin', 'a'.repeat(16), T)!;
      const wire = parseGiftItem(JSON.parse(JSON.stringify(reload(sent).player.gifts!.out[0]!.item)))!;
      const got = receiveGift(withFish('mudfin', { small: 1 }), 7, wire, T)!.state;
      expect(stockOf(got, 'mudfin')[size], size).toBe(size === 'small' ? 2 : 1);
      expect(stockOf(got, 'mudfin').small).toBe(size === 'small' ? 2 : 1);
    }
    expect(parseGiftItem({ kind: 'material', id: 'mudfin' })).toEqual({ kind: 'material', id: 'mudfin' });
    expect(parseGiftItem({ kind: 'material', id: 'mudfin', fishSize: 'giant' })).toBeNull();
    expect(parseGiftItem({ kind: 'material', id: 'mudfin', fishSize: { huge: 99 } })).toBeNull();
    expect(parseGiftItem({ kind: 'material', id: 'turnip', fishSize: 'huge' })).toBeNull();
  });

  it('a fish that was already out before this version still comes back, as medium', () => {
    const s = hotel(withFish('mudfin', { small: 1 }));
    const down = dropItem(s, 'mudfin', 1, { x: 100, y: 100 }, T);
    if (!down.ok) throw new Error(down.problem);
    const old = { ...down.state, rooms: down.state.rooms.map((r) => ({ ...r, drops: (r.drops ?? []).map(({ fishSizes: _f, ...d }: { fishSizes?: unknown } & (typeof r.drops & object)[number]) => d) })) } as GameState;
    expect(stockOf(bankExpiredDrops(old, T + DROP_LIFE_MS).state, 'mudfin')).toEqual({ small: 0, medium: 1, large: 0, huge: 0 });
  });
});
