// L2e S3 THE BIG CATCH, the save side of LocalGameAPI (shared/src/bigCatch.ts). Solo (not signed in): the meter of this save = own fish
// + NPC anglers, the own pulls land it, the claim checks the save's own meter. Online: the server owns the meter and the event
// (server/src/bigCatch.ts, cloudApi bigCatch*); the client reports the save's day total of fish (fishToday) and, after the server's claim
// said yes, takes the keepsake here (online = true). Either way the keepsake goes through the ledger once per day (claimBigCatchKeepsake).
import {
  BIG_CATCH_ENABLED, bigCatchOnOf, bigCatchView, claimBigCatchKeepsake, soloBigCatch, soloBigCatchClaim, soloBigCatchFish,
  soloBigCatchReel, SOLO_REELER, type BigCatchView,
} from '@pixel-hotel/shared';
import type { LocalGameAPI } from './localGameAPI.ts';
import { pageSearch } from './pageQuery.ts';

let cached: boolean | null = null;

/** True when the big catch is on for this page: BIG_CATCH_ENABLED, or ?bigcatch=1 / 0 (read once). */
export function bigCatchOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('bigcatch');
    } catch {
      q = null;
    }
    cached = bigCatchOnOf(q, BIG_CATCH_ENABLED);
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setBigCatchOnForTest(on: boolean | null): void {
  cached = on;
}

/** The solo view plus what the client needs for either path. */
export interface BigCatchLocal {
  on: boolean;
  /** The solo meter and event of this save. */
  view: BigCatchView;
  /** Own fish landed today (the total the online path reports). */
  fishToday: number;
  /** The keepsake claim of today was taken in this save. */
  claimed: boolean;
  /** Landings of the Old One this player took part in. */
  landed: number;
}

export const bigCatchApi = {
  /** Called by the lakeside API for every fish landed out of the park pond (not the realm). */
  onFish(h: LocalGameAPI): void {
    if (!bigCatchOn()) return;
    h.commit(soloBigCatchFish(h.state, h.now()));
  },
  async getBigCatch(h: LocalGameAPI): Promise<BigCatchLocal> {
    const now = h.now();
    const s = soloBigCatch(h.state, now);
    const b = h.state.player.bigCatch;
    return { on: bigCatchOn(), view: bigCatchView(s, SOLO_REELER, now), fishToday: s.fish, claimed: b?.claimed.includes(s.day) ?? false, landed: b?.landed ?? 0 };
  },
  /** Own pulls into the SOLO bar (the online bar is the server's: cloudApi bigCatchReel). Null = off or nothing taken. */
  async bigCatchReel(h: LocalGameAPI, pulls: number): Promise<{ took: number; landed: boolean; view: BigCatchView } | null> {
    if (!bigCatchOn()) return null;
    const now = h.now();
    const r = soloBigCatchReel(h.state, pulls, now);
    if (r.took === 0) return null;
    h.commit(r.state);
    return { took: r.took, landed: r.landed, view: bigCatchView(soloBigCatch(r.state, now), SOLO_REELER, now) };
  },
  /**
   * The keepsake claim of event `day`. Solo (online false): only when this save's own meter landed today with the player taking part.
   * Online (true): the caller claims only after the server answered yes for that day. Null = refused or already claimed.
   */
  async claimBigCatch(h: LocalGameAPI, day: number, online: boolean): Promise<{ keepsake: boolean; landed: number } | null> {
    if (!bigCatchOn()) return null;
    const now = h.now();
    const r = online ? claimBigCatchKeepsake(h.state, day, now) : soloBigCatch(h.state, now).day === day ? soloBigCatchClaim(h.state, now) : null;
    if (!r) return null;
    h.commit(r.state);
    return { keepsake: r.keepsake, landed: r.state.player.bigCatch?.landed ?? 0 };
  },
};
