// LocalGameAPI helpers: GP3-13 the errand at the square gate. One area per file (R1 split).
import { errandView, farmBoxView, getFurnitureType, getMaterialType, handInErrand, handInFarmBox, unlocked, type ErrandView, type FarmBoxView, type MaterialId } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { stagingOn } from './stageFlag.ts';

/** TK2: today's asker for the places this save has open (staged discovery), so nothing locked is ever asked for. */
const offerOf = (h: LocalGameAPI): ErrandView | null => errandView(h.state, h.now(), unlocked(h.state, stagingOn()));

/** FV13: the crop box opens with the commission board's staged step (same renown; its New card names the box). */
const cropBoxStaged = (h: LocalGameAPI): boolean => unlocked(h.state, stagingOn()).includes('commissions');

export const errandsApi = {
  async getErrand(h: LocalGameAPI): Promise<ErrandView | null> {
    return offerOf(h);
  },

  async handInErrand(h: LocalGameAPI, id: string): Promise<{ thanks: string; gift: string; giftName: string; tickets?: number } | null> {
    const offer = offerOf(h);
    if (!offer || offer.id !== id) return null;
    // L14b: with the carnival on for this page, the errand also adds its carnival tickets (same ledger entry as the gift).
    const r = handInErrand(h.state, id, h.now(), h.carnivalOn);
    if (!r) return null;
    h.commit(r.state);
    return { thanks: r.thanks, gift: r.gift, giftName: getFurnitureType(r.gift).name, ...(r.tickets > 0 ? { tickets: r.tickets } : {}) };
  },

  /** FV13 THE CROP BOX at The Seed Barrow. */
  async getCropBox(h: LocalGameAPI): Promise<FarmBoxView | null> {
    return cropBoxStaged(h) ? farmBoxView(h.state, h.now()) : null;
  },

  async handInCropBox(h: LocalGameAPI): Promise<{ seedName: string; seeds: number; renown: number; giftName: string | null } | null> {
    if (!cropBoxStaged(h)) return null;
    const r = handInFarmBox(h.state, h.now());
    if ('refused' in r) return null;
    h.commit(r.state);
    return { seedName: getMaterialType(r.seed as MaterialId).name, seeds: r.seeds, renown: r.renown, giftName: r.gift ? getFurnitureType(r.gift).name : null };
  },
};
