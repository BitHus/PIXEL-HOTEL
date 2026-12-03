// LocalGameAPI helpers: F4 CELLAR RATS (rules in shared/src/cellarRats.ts). One area per file.
import { finishRats, getDrinkType, type DrinkId, ratsLine, ratsRefusal, ratsSeed, rollRats, type RatsRound } from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';

export const ratsApi = {
  /** The round to play now, or null (no night, not in time, already played tonight, no cellar). Pure read. */
  async getCellarRatsRound(h: LocalGameAPI): Promise<RatsRound | null> {
    return ratsRefusal(h.state) === null ? rollRats(ratsSeed(h.state)) : null;
  },

  /** Ends the round and saves; the result line for a toast, or null when refused. */
  async finishCellarRats(h: LocalGameAPI, round: RatsRound, elapsedMs: number): Promise<string | null> {
    const r = finishRats(h.state, round, elapsedMs, h.now());
    if (!r) return null;
    h.commit(r.state);
    return ratsLine(r, r.lost ? getDrinkType(r.lost.drink as DrinkId).name : '');
  },
};
