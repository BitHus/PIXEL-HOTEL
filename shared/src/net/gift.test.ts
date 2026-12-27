// L20 GIFTS: what may be a gift, and the exactly-once save side of send, refund and receive (every change through the ledger).
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyChange } from '../ledger.ts';
import { DEFAULT_NEW_PLAYER, createNewPlayer } from '../newPlayer.ts';
import {
  GIFT_CLAIMED_KEEP, giftBlocked, giftDelivered, giftableItems, isGiftKey, newGiftKey, parseGiftItem, receiveGift, refundGift, takeGift,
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
