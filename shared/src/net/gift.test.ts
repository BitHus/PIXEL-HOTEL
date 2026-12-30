// L20 GIFTS: what may be a gift, and the exactly-once save side of send, refund and receive (every change through the ledger).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyChange } from '../ledger.ts';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from '../newPlayer.ts';
import {
  GIFT_CLAIMED_KEEP, giftBlocked, giftDelivered, giftableItems, isGiftKey, newGiftKey, parseGiftItem, pendingGift, receiveGift, refundGift, takeGift,
} from './gift.ts';
import type { GameState } from '../gameState.ts';

const KEY = 'abcdefgh12345678';
const fresh = (): GameState => {
  const s = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
  return applyChange(s, { reason: 'debug', materials: { turnip: 3, crystal: 1, carnival_ticket: 2 }, addFurniture: ['chair', 'slime_jar'] }, 1)!;
};
const count = (s: GameState, id: 'turnip') => s.player.materials[id] ?? 0;

describe('what may be a gift', () => {
  it('common things only; never rare, tickets or tokens, unknown ids', () => {
    expect(giftBlocked({ kind: 'material', id: 'turnip' })).toBeNull();
    expect(giftBlocked({ kind: 'furniture', typeId: 'chair' })).toBeNull();
    expect(giftBlocked({ kind: 'material', id: 'crystal' })).toBe('rank');
    expect(giftBlocked({ kind: 'furniture', typeId: 'slime_jar' })).toBe('rank');
    expect(giftBlocked({ kind: 'material', id: 'carnival_ticket' })).toBe('currency');
    expect(giftBlocked({ kind: 'material', id: 'midwinter_ticket' })).toBe('bound');
    expect(parseGiftItem({ kind: 'material', id: 'gems' })).toBeNull();
    expect(parseGiftItem({ kind: 'furniture', typeId: 'no_such_thing' })).toBeNull();
    expect(parseGiftItem({ kind: 'gold', qty: 5 })).toBeNull();
    expect(parseGiftItem({ kind: 'material', id: 'turnip', qty: 99 })).toEqual({ kind: 'material', id: 'turnip' });
  });
  it('the bag list holds only giftable things, unplaced furniture once per type', () => {
    const list = giftableItems(fresh());
    expect(list).toContainEqual({ kind: 'material', id: 'turnip' });
    expect(list).toContainEqual({ kind: 'furniture', typeId: 'chair' });
    expect(list.some((i) => i.kind === 'material' && i.id === 'crystal')).toBe(false);
    expect(list.some((i) => i.kind === 'furniture' && i.typeId === 'slime_jar')).toBe(false);
    for (const i of list) expect(giftBlocked(i)).toBeNull();
  });
  it('send keys', () => {
    let n = 0;
    const k = newGiftKey(() => (n++ % 36) / 36);
    expect(isGiftKey(k)).toBe(true);
    expect(isGiftKey('short')).toBe(false);
    expect(isGiftKey('ABCDEFGHIJKL')).toBe(false);
  });
});

describe('send: out of the bag first, then delivered or refunded', () => {
  it('previews the smallest fish and never substitutes a bigger one after confirmation', () => {
    const s = fresh();
    s.player.materials.mudfin = 2;
    s.player.fishSizes = { mudfin: { small: 0, large: 0, huge: 1 } };
    const medium = { kind: 'material', id: 'mudfin' } as const;
    expect(giftableItems(s)).toContainEqual(medium);
    s.player.materials.mudfin = 1;
    expect(takeGift(s, medium, 'Anna', KEY, 10)).toBeNull();
    expect(giftableItems(s)).toContainEqual({ ...medium, fishSize: 'huge' });
  });
  it('takes exactly one, remembers the key, ledger reason gift', () => {
    const s = fresh();
    const t = takeGift(s, { kind: 'material', id: 'turnip' }, 'Anna Inn', KEY, 10)!;
    expect(count(t, 'turnip')).toBe(count(s, 'turnip') - 1);
    expect(t.player.gifts?.out).toEqual([{ key: KEY, to: 'Anna Inn', item: { kind: 'material', id: 'turnip' }, at: 10 }]);
    expect(t.ledger.at(-1)?.reason).toBe('gift');
    // The same key again, or a second gift while one is pending: refused.
    expect(takeGift(t, { kind: 'material', id: 'turnip' }, 'Anna Inn', KEY, 11)).toBeNull();
    expect(takeGift(t, { kind: 'material', id: 'turnip' }, 'Bob', 'zzzzzzzz12345678', 11)).toBeNull();
    // Delivered: the record goes, the bag stays one short; delivered twice = no change.
    const d = giftDelivered(t, KEY);
    expect(d.player.gifts?.out).toEqual([]);
    expect(count(d, 'turnip')).toBe(count(s, 'turnip') - 1);
    expect(giftDelivered(d, KEY)).toBe(d);
  });
  it.each(['small', 'large', 'huge'] as const)('both SAVE 89 formats keep a %s fish on retry and refund', (fishSize) => {
    const item = { kind: 'material', id: 'mudfin' } as const;
    const fishSizes = { small: 0, large: 0, huge: 0, [fishSize]: 1 };
    const sized = { ...item, fishSize };
    for (const gift of [{ item, fishSizes }, { item: sized }]) {
      const rec = { key: KEY, to: 'Anna Inn', at: 10, ...gift };
      const s = fresh();
      s.player.gifts = { claimed: [], out: [rec] };
      expect(pendingGift(rec).item).toEqual(sized);
      const back = refundGift(s, KEY, 20);
      expect(back.player.fishSizes?.mudfin).toEqual(fishSizes);
      expect(refundGift(back, KEY, 21)).toBe(back);
    }
  });
  it('refused: back into the bag exactly once', () => {
    const s = fresh();
    const t = takeGift(s, { kind: 'furniture', typeId: 'chair' }, 'Anna Inn', KEY, 10)!;
    expect(t.items.filter((i) => i.typeId === 'chair' && i.roomId === null).length).toBe(s.items.filter((i) => i.typeId === 'chair' && i.roomId === null).length - 1);
    const r = refundGift(t, KEY, 20);
    expect(r.items.filter((i) => i.typeId === 'chair' && i.roomId === null).length).toBe(s.items.filter((i) => i.typeId === 'chair' && i.roomId === null).length);
    expect(refundGift(r, KEY, 21)).toBe(r);
  });
  it('blocked things and things not in the bag are never taken', () => {
    const s = fresh();
    expect(takeGift(s, { kind: 'material', id: 'crystal' }, 'Anna', KEY, 1)).toBeNull();
    expect(takeGift(s, { kind: 'material', id: 'potato' }, 'Anna', KEY, 1)).toBeNull();
    expect(takeGift(s, { kind: 'material', id: 'turnip' }, 'Anna', 'bad key', 1)).toBeNull();
  });
});

describe('receive: exactly once per save', () => {
  it('adds once, a second hand-out of the same id adds nothing', () => {
    const s = fresh();
    const a = receiveGift(s, 7, { kind: 'material', id: 'turnip' }, 5)!;
    expect(a.added).toBe(true);
    expect(count(a.state, 'turnip')).toBe(count(s, 'turnip') + 1);
    const b = receiveGift(a.state, 7, { kind: 'material', id: 'turnip' }, 6)!;
    expect(b.added).toBe(false);
    expect(b.state).toBe(a.state);
  });
  it('a blocked item is never added even if a server sent it', () => {
    const r = receiveGift(fresh(), 8, { kind: 'material', id: 'crystal' }, 5)!;
    expect(r).toMatchObject({ added: false, unknown: true }); // so it is not acknowledged either
  });
  it('property: any order of repeated hand-outs adds each id once', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 1, max: 12 }), { maxLength: 40 }), (ids) => {
        let s = fresh();
        const before = count(s, 'turnip');
        for (const id of ids) s = receiveGift(s, id, { kind: 'material', id: 'turnip' }, 9)?.state ?? s;
        return count(s, 'turnip') === before + new Set(ids).size;
      }),
    );
  });
  it('the claimed list is capped', () => {
    let s = fresh();
    for (let id = 1; id <= GIFT_CLAIMED_KEEP + 5; id++) s = receiveGift(s, id, { kind: 'furniture', typeId: 'chair' }, 9)!.state;
    expect(s.player.gifts?.claimed.length).toBe(GIFT_CLAIMED_KEEP);
  });
});

describe('AUDIT 27 DEC: a machine that holds something never goes as a gift', () => {
  const rack = { kind: 'furniture', typeId: 'keg_rack' } as const;
  /** Two racks in the bag; the FIRST one holds an ageing cask. */
  const racks = (n: number): { s: GameState; uids: number[] } => {
    const s = applyChange(fresh(), { reason: 'debug', addFurniture: Array.from({ length: n }, () => 'keg_rack') }, 1)!;
    const uids = s.items.filter((i) => i.typeId === 'keg_rack' && i.roomId === null).map((i) => i.uid);
    return { s: { ...s, tavern: { ...s.tavern, casks: [{ rackUid: uids[0]!, slot: 0, drink: 'root_ale', mugs: 6, startedAt: 1 }] } }, uids };
  };
  it('the empty rack goes, the full one stays with its cask', () => {
    const { s, uids } = racks(2);
    const next = takeGift(s, rack, 'Bo', KEY, 5)!;
    expect(next.items.some((i) => i.uid === uids[0])).toBe(true);
    expect(next.items.some((i) => i.uid === uids[1])).toBe(false);
    expect(next.tavern.casks).toEqual(s.tavern.casks);
  });
  it('only a full one: not in the list and refused', () => {
    const { s } = racks(1);
    expect(giftableItems(s)).not.toContainEqual(rack);
    expect(giftableItems(racks(2).s)).toContainEqual(rack);
    expect(takeGift(s, rack, 'Bo', KEY, 5)).toBeNull();
  });
  it.each(['brews', 'cooks', 'works'] as const)('the same for %s', (kind) => {
    const { s, uids } = racks(1);
    const uid = uids[0]!;
    const held = {
      brews: { brews: [{ barrelUid: uid, drink: 'root_ale', readyAt: 9 }] },
      cooks: { cooks: [{ stoveUid: uid, food: 'turnip_soup', qty: 1, readyAt: 9 }] },
      works: { works: [{ uid, recipe: 'flour', qty: 1, readyAt: 9 }] },
    }[kind];
    const full = { ...s, tavern: { ...s.tavern, casks: [], ...held } } as GameState;
    expect(takeGift(full, rack, 'Bo', KEY, 5)).toBeNull();
  });
});
