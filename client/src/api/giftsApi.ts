// L20 GIFTS, the save side of LocalGameAPI (shared/src/net/gift.ts): take one out of the bag for a gift, settle it when the server
// answered, put an opened gift into the bag once per server id. Every change goes through the ledger (inside the shared rules) and is
// written at once (commit = save): the client acknowledges a received gift only after the save holds it ('added' / 'had').
import { giftableItems, giftDelivered, pendingGift, receiveGift, refundGift, takeGift, type GiftItem, type GiftOut } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

export const giftsApi = {
  async giftable(h: LocalGameAPI): Promise<GiftItem[]> {
    return giftableItems(h.state);
  },
  async giftTake(h: LocalGameAPI, item: GiftItem, to: string, key: string): Promise<boolean> {
    const next = takeGift(h.state, item, to, key, h.now());
    if (!next) return false;
    // Only a gift the save really let go of may be sent (a full storage, or a second tab: else it is given AND kept).
    // ONE write: a second one could fail after the first, and the refused gift would go out after a reload.
    return h.commitStored(next);
  },
  async giftsOut(h: LocalGameAPI): Promise<GiftOut[]> {
    return (h.state.player.gifts?.out ?? []).map(pendingGift);
  },
  async giftSettle(h: LocalGameAPI, key: string, delivered: boolean): Promise<void> {
    const next = delivered ? giftDelivered(h.state, key) : refundGift(h.state, key, h.now());
    if (next !== h.state) h.commit(next);
  },
  async giftReceive(h: LocalGameAPI, id: number, item: GiftItem): Promise<'added' | 'had' | 'not_saved' | 'unknown'> {
    const r = receiveGift(h.state, id, item, h.now());
    if (!r) return 'not_saved';
    if (r.unknown) return 'unknown';
    if (r.added) return h.commit(r.state) ? 'added' : 'not_saved';
    // 'had' may be in memory only (the write failed the first time): the server hears of it only when the save holds it.
    return h.save() ? 'had' : 'not_saved';
  },
};
