// LocalGameAPI helpers: GP3-13 the errand at the square gate. One area per file (R1 split).
import { errandView, getFurnitureType, handInErrand, type ErrandView } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

export const errandsApi = {
  async getErrand(h: LocalGameAPI): Promise<ErrandView | null> {
    return errandView(h.state, h.now());
  },

  async handInErrand(h: LocalGameAPI, id: string): Promise<{ thanks: string; gift: string; giftName: string; tickets?: number } | null> {
    const offer = errandView(h.state, h.now());
    if (!offer || offer.id !== id) return null;
    // L14b: with the carnival on for this page, the errand also adds its carnival tickets (same ledger entry as the gift).
    const r = handInErrand(h.state, id, h.now(), h.carnivalOn);
    if (!r) return null;
    h.commit(r.state);
    return { thanks: r.thanks, gift: r.gift, giftName: getFurnitureType(r.gift).name, ...(r.tickets > 0 ? { tickets: r.tickets } : {}) };
  },
};
