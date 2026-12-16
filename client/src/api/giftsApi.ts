// L20 GIFTS, the save side of LocalGameAPI (shared/src/net/gift.ts): take one out of the bag for a gift, settle it when the server
// answered, put an opened gift into the bag once per server id. Every change goes through the ledger (inside the shared rules) and is
// written at once (commit = save): the client acknowledges a received gift only after the save holds it ('added' / 'had').
import { giftableItems, giftDelivered, receiveGift, refundGift, takeGift, type GiftItem, type GiftOut } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

// Remove after the gift service knows these material IDs (client-only waterside, orchard and coast releases).
const serverKnowsGift = (item: GiftItem) =>
  item.kind !== 'material' || !['dock_planks', 'pale_gravel', 'landing_stairs', 'limewash', 'grape_trellis', 'terracotta_edge', 'shell_tile', 'rope_post', 'sea_brick', 'granite', 'granite_seed'].includes(item.id);

export const giftsApi = {
  async giftable(h: LocalGameAPI): Promise<GiftItem[]> {
    return giftableItems(h.state).filter(serverKnowsGift);
  },
  async giftTake(h: LocalGameAPI, item: GiftItem, to: string, key: string): Promise<boolean> {
    if (!serverKnowsGift(item)) return false;
    const next = takeGift(h.state, item, to, key, h.now());
    if (!next) return false;
    h.commit(next);
    return true;
  },
  async giftsOut(h: LocalGameAPI): Promise<GiftOut[]> {
    return [...(h.state.player.gifts?.out ?? [])];
  },
  async giftSettle(h: LocalGameAPI, key: string, delivered: boolean): Promise<void> {
    const next = delivered ? giftDelivered(h.state, key) : refundGift(h.state, key, h.now());
    if (next !== h.state) h.commit(next);
  },
  async giftReceive(h: LocalGameAPI, id: number, item: GiftItem): Promise<'added' | 'had' | 'no_room' | 'not_saved'> {
    const r = receiveGift(h.state, id, item, h.now());
    if (!r) return 'no_room';
    if (!r.added) return 'had';
    h.commit(r.state);
    return h.save() ? 'added' : 'not_saved';
  },
};
