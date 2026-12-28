// LocalGameAPI helpers: packs. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import {
  buyHat,
  buyClothes,
  openPack,
  PACK_HINT,
  type PackOpenResult,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

export const packsApi = {
  async openPack(h: LocalGameAPI, packId: string): Promise<PackOpenResult | null> {
    const res = openPack(h.state, packId, h.rng, h.now());
    if (!res) return null;
    const told = h.pendingGains;
    if (!h.commitPaid(h.hintDone(res.state, PACK_HINT))) {
      h.pendingGains = told; // the quest was not finished either
      return null;
    }
    return { packId, finds: res.finds, gains: res.gains };
  },

  async buyHat(h: LocalGameAPI, hatId: string): Promise<boolean> {
    const next = buyHat(h.state, hatId, h.now());
    return next !== null && h.commitPaid(next);
  },

  async buyClothes(h: LocalGameAPI, id: string): Promise<boolean> {
    const next = buyClothes(h.state, id, h.now());
    return next !== null && h.commitPaid(next);
  },
};
