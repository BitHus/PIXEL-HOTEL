// LocalGameAPI helpers: ST3-1 seasons and EV3-1 MIDWINTER LIGHTS (shared/src/seasons.ts, shared/src/events/midwinter.ts). One area per file.
// The season / event override (?season=midwinter, LocalGameAPI.seasonForce) opens the event before its dates for a look; the kill switch
// MIDWINTER_ENABLED always wins (shared).
import {
  buyMidwinterStall,
  claimMidwinter,
  earnMidwinterTickets,
  feetCell,
  lightMidwinterLantern,
  midwinterBoughs,
  midwinterLandWaits,
  midwinterOf,
  midwinterOpen,
  MIDWINTER_SERVE_GOAL,
  midwinterStallView,
  midwinterView,
  noteMidwinterServe,
  openMidwinterChest,
  recipeOpen,
  seasonLookAt,
  type GameState,
  type GrantedSurprise, type OpenedFind,
  openFinds,
  type LanternProblem,
  type MaterialId,
  type MidwinterStallView,
  type MidwinterView,
  type SeasonLook,
  type MidwinterStallProblem,
} from '@pixel-hotel/shared';
import { NOT_OPENED_NOTICE } from './safeLoad.ts';
import type { LocalGameAPI } from './localGameAPI.ts';
import type { LocalServeNote } from './midwinterServe.ts';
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

  /** A guest was handed `item`: the serve task counts it and the order pays its event tickets (EV3; pure, no-op outside the event). */
  served(h: LocalGameAPI, s: GameState, item: MaterialId): { state: GameState; note?: LocalServeNote } {
    const counted = noteMidwinterServe(s, item, h.now(), forced(h));
    const paid = earnMidwinterTickets(counted, item, h.now(), forced(h));
    // MW2: what the serve did, for the serve toast (absent when it did nothing for the event).
    const before = midwinterOf(s, h.now()).served;
    const after = midwinterOf(counted, h.now()).served;
    const warm = after > before ? after : null;
    // MW3: a new staged save before its land opens sees no Midwinter card yet, so the serve says nothing about it (tickets still pay).
    if ((paid.tickets === 0 && warm === null) || midwinterLandWaits(paid.state) !== null) return { state: paid.state };
    return { state: paid.state, note: { tickets: paid.tickets, warm, need: MIDWINTER_SERVE_GOAL, streakCount: paid.streak } };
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
    if (!h.inRealm || h.worldId !== 0) return { ok: false, problem: 'outside' }; // the lanterns hang on the home land
    const r = lightMidwinterLantern(h.state, index, h.now(), forced(h), feetCell(realmApi.body(h)));
    if (!r.ok) return r;
    h.commit(r.state);
    return { ok: true, lit: r.lit };
  },

  async getMidwinterStall(h: LocalGameAPI): Promise<MidwinterStallView> {
    return structuredClone(midwinterStallView(h.state, h.now(), forced(h)));
  },

  async buyMidwinterStall(h: LocalGameAPI, id: string): Promise<{ ok: true } | { ok: false; problem: MidwinterStallProblem }> {
    const r = buyMidwinterStall(h.state, id, h.now(), forced(h));
    if (!r.ok) return r;
    if (!h.commitPaid(r.state)) return { ok: false, problem: 'closed' }; // not written; the player is told why (NOT_BOUGHT_NOTICE)
    return { ok: true };
  },

  async openMidwinterChest(h: LocalGameAPI): Promise<GrantedSurprise | null> {
    const r = openMidwinterChest(h.state, h.rng, h.now());
    if (!r) return null;
    h.commit(r.state);
    return structuredClone(r.opened);
  },

  /** SAVE 95: closed pouches and chests out of the bag, one write for all of them. Not written = nothing opened. */
  async openFinds(h: LocalGameAPI, ids: number[]): Promise<OpenedFind[]> {
    const r = openFinds(h.state, ids, h.now());
    if (r.opened.length === 0 || !h.commitPaid(r.state, NOT_OPENED_NOTICE)) return [];
    return structuredClone(r.opened);
  },

  async claimMidwinter(h: LocalGameAPI): Promise<{ furniture: string[]; materials: Record<string, number> } | null> {
    const { rewards } = midwinterView(h.state, h.now());
    const next = claimMidwinter(h.state, h.now());
    if (!next) return null;
    h.commit(next);
    return rewards;
  },
};
