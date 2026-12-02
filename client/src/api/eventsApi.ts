// LocalGameAPI helpers: ST3-1 seasons and EV3-1 MIDWINTER LIGHTS (shared/src/seasons.ts, shared/src/events/midwinter.ts). One area per file.
// The season / event override (?season=midwinter, LocalGameAPI.seasonForce) opens the event before its dates for a look; the kill switch
// MIDWINTER_ENABLED always wins (shared).
import {
  claimMidwinter,
  feetCell,
  lightMidwinterLantern,
  midwinterBoughs,
  midwinterOpen,
  midwinterView,
  MIDWINTER,
  noteMidwinterServe,
  recipeOpen,
  seasonLookAt,
  type GameState,
  type LanternProblem,
  type MaterialId,
  type MidwinterView,
  type SeasonLook,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmApi } from './realmApi.ts';

const forced = (h: LocalGameAPI): boolean => h.seasonForce === 'midwinter';

export const eventsApi = {
  /** True while the Midwinter event runs (window, or forced). */
  midwinterOn(h: LocalGameAPI): boolean {
    return midwinterOpen(h.now(), forced(h));
  },

  /** May `drink` be brewed now (event recipes only while their event runs)? */
  recipeOpen(h: LocalGameAPI, drink: string): boolean {
    return recipeOpen(drink, h.now(), forced(h));
  },

  /** A guest was handed `item`: the serve task counts it (pure, no-op outside the event). */
  served(h: LocalGameAPI, s: GameState, item: MaterialId): GameState {
    return noteMidwinterServe(s, item, h.now(), forced(h));
  },

  /** A realm tree was felled: the pine boughs of the event (pure, no-op outside it). */
  felled(h: LocalGameAPI, s: GameState): GameState {
    return midwinterBoughs(s, h.now(), forced(h)).state;
  },

  async getSeason(h: LocalGameAPI): Promise<SeasonLook | null> {
    const look = seasonLookAt(h.now(), h.seasonForce);
    return look ? structuredClone(look) : null;
  },

  async getMidwinter(h: LocalGameAPI): Promise<MidwinterView> {
    return structuredClone(midwinterView(h.state, h.now(), forced(h)));
  },

  async lightMidwinterLantern(h: LocalGameAPI, index: number): Promise<{ ok: true; lit: number } | { ok: false; problem: LanternProblem | 'outside' }> {
    if (!h.inRealm) return { ok: false, problem: 'outside' };
    const r = lightMidwinterLantern(h.state, index, h.now(), forced(h), feetCell(realmApi.body(h)));
    if (!r.ok) return r;
    h.commit(r.state);
    return { ok: true, lit: r.lit };
  },

  async claimMidwinter(h: LocalGameAPI): Promise<{ furniture: string[]; materials: Record<string, number> } | null> {
    const next = claimMidwinter(h.state, h.now());
    if (!next) return null;
    h.commit(next);
    return { furniture: [...MIDWINTER.rewards.furniture], materials: { ...MIDWINTER.rewards.materials } };
  },
};
