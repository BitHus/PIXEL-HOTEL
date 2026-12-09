// L2e S3 THE BIG CATCH (owner L20 "fishing together for a big catch at the town park pond; everyone who took part gets the same keepsake";
// PLAN-NEXT-8DEC job 7, docs/PLAN-TOWN-PARK.md S3). One shared METER per UTC day: every fish landed today (players) plus the NPC anglers
// (one fish every BIG_CATCH_NPC_EVERY_MS, so a quiet day still fills) up to BIG_CATCH_GOAL. When full, the Old One RISES in the park pond
// for BIG_CATCH_EVENT_MS: everyone at the water pulls into ONE shared reel bar (the Old One drains it, the NPC anglers help a little);
// when the bar is full the Old One is LANDED and everyone who pulled at least BIG_CATCH_MIN_PULLS gets the same keepsake (the first landing
// a player took part in gives the item once, through the ledger; later ones count on the player card). No gems, no gold, nothing lost by
// missing it: one event a day, the meter starts again at 0 the next UTC day.
//
// The SAME state and functions run on the server (one state for everyone signed in, server/src/bigCatch.ts) and in the save (the solo
// meter of a player who is not signed in: own fish + NPC anglers, reeler 'me'). Pure: time is passed in; the NPC anglers' minute of the
// day comes from a hash of the day (deterministic, no rng needed, the same on every device).
import {
  BIG_CATCH_BAR_FULL, BIG_CATCH_BAR_START, BIG_CATCH_CLAIMED_KEEP, BIG_CATCH_DRAIN_PER_S, BIG_CATCH_EVENT_MS, BIG_CATCH_GOAL,
  BIG_CATCH_KEEPSAKE, BIG_CATCH_MIN_PULLS, BIG_CATCH_NPC_EVERY_MS, BIG_CATCH_NPC_REEL_PER_S, BIG_CATCH_PULL, BIG_CATCH_PULLS_PER_S,
} from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import type { MaterialId, PlayerBigCatch } from './types.ts';

export const BIG_CATCH_DAY_MS = 86_400_000;

/** The reeler id of the solo meter (the save's own player). */
export const SOLO_REELER = 'me';

export type BigCatchDay = NonNullable<PlayerBigCatch['solo']>;

/** Why the server refused a big catch request (server/src/bigCatch.ts). */
export type BigCatchError = 'off' | 'bad_request' | 'not_landed' | 'not_part' | 'gone';

/** filling = the meter is not full yet; rising = the Old One is up (reel now); landed = landed today; gone = it slipped away today. */
export type BigCatchPhase = 'filling' | 'rising' | 'landed' | 'gone';

/** Is the big catch on for this page: `?bigcatch=1` / `?bigcatch=0` win over the kill switch. */
export function bigCatchOnOf(query: string | null, flag: boolean): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag;
}

export const bigCatchDayOf = (now: number): number => Math.floor(now / BIG_CATCH_DAY_MS);

export function freshBigCatchDay(day: number): BigCatchDay {
  return { day, fish: 0, lastFishAt: 0, start: null, bar: BIG_CATCH_BAR_START, barAt: 0, landedAt: null, reelers: {} };
}

/** The NPC anglers' offset into the day (ms, below one interval): a small integer hash of the day, the same everywhere. */
export function npcOffsetMs(day: number): number {
  let h = (day | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) % BIG_CATCH_NPC_EVERY_MS;
}

/** The moment the k-th NPC fish of the day lands (k >= 1). */
export function npcFishTime(day: number, k: number): number {
  return day * BIG_CATCH_DAY_MS + npcOffsetMs(day) + (k - 1) * BIG_CATCH_NPC_EVERY_MS;
}

/** NPC fish landed on `day` by `now` (0 .. BIG_CATCH_GOAL). */
export function npcFishAt(day: number, now: number): number {
  const first = npcFishTime(day, 1);
  if (now < first) return 0;
  return Math.min(BIG_CATCH_GOAL, Math.floor((now - first) / BIG_CATCH_NPC_EVERY_MS) + 1);
}

/** The meter (0 .. goal): player fish + NPC fish; full once the Old One rose. */
export function bigCatchMeter(s: BigCatchDay, now: number): number {
  if (s.start !== null) return BIG_CATCH_GOAL;
  return Math.min(BIG_CATCH_GOAL, s.fish + npcFishAt(s.day, Math.min(now, (s.day + 1) * BIG_CATCH_DAY_MS - 1)));
}

/**
 * Brings a state to `now`: a new UTC day starts fresh; a meter that filled by NPC fish freezes its start at the exact moment it filled
 * (never before the last player fish). Every other function settles first.
 */
export function settleBigCatch(s: BigCatchDay | undefined, now: number): BigCatchDay {
  const day = bigCatchDayOf(now);
  const cur = !s || s.day !== day ? freshBigCatchDay(day) : s;
  if (cur.start !== null || bigCatchMeter(cur, now) < BIG_CATCH_GOAL) return cur;
  const need = BIG_CATCH_GOAL - cur.fish;
  const start = need <= 0 ? cur.lastFishAt : Math.max(cur.lastFishAt, npcFishTime(day, need));
  return { ...cur, start, bar: BIG_CATCH_BAR_START, barAt: start };
}

export function bigCatchPhase(s: BigCatchDay, now: number): BigCatchPhase {
  if (s.start === null) return 'filling';
  if (s.landedAt !== null) return 'landed';
  return now < s.start + BIG_CATCH_EVENT_MS ? 'rising' : 'gone';
}

/** The shared bar now (0 .. BIG_CATCH_BAR_FULL): it drifts by the NPC help minus the drain only while the Old One is up. */
export function bigCatchBar(s: BigCatchDay, now: number): number {
  if (s.start === null) return 0;
  if (s.landedAt !== null) return BIG_CATCH_BAR_FULL;
  const until = Math.min(now, s.start + BIG_CATCH_EVENT_MS);
  const drift = ((BIG_CATCH_NPC_REEL_PER_S - BIG_CATCH_DRAIN_PER_S) * Math.max(0, until - s.barAt)) / 1000;
  return Math.max(0, Math.min(BIG_CATCH_BAR_FULL, s.bar + drift));
}

/**
 * Counts `n` landed fish (whole, >= 0); the fish that fills the meter makes the Old One rise at `now`. Fish after it rose still count in
 * `fish` (the day's total; the meter stays full and the start never moves).
 */
export function addBigCatchFish(s0: BigCatchDay | undefined, n: number, now: number): BigCatchDay {
  const s = settleBigCatch(s0, now);
  const k = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  if (k === 0) return s;
  if (s.start !== null) return { ...s, fish: s.fish + k };
  const next: BigCatchDay = { ...s, fish: s.fish + k, lastFishAt: now };
  return bigCatchMeter(next, now) >= BIG_CATCH_GOAL ? { ...next, start: now, bar: BIG_CATCH_BAR_START, barAt: now } : next;
}

/** Pulls `who` may still add now: BIG_CATCH_PULLS_PER_S per second since the last accepted batch, at most two seconds' worth. */
export function pullAllowance(s: BigCatchDay, who: string, now: number): number {
  const r = s.reelers[who];
  if (!r) return BIG_CATCH_PULLS_PER_S;
  return Math.max(0, Math.min(BIG_CATCH_PULLS_PER_S * 2, Math.round(((now - r.at) * BIG_CATCH_PULLS_PER_S) / 1000)));
}

/**
 * `who` pulls `pulls` times (one batch). Only while the Old One is up; past the allowance the rest is dropped. `took` = pulls counted;
 * `landed` = this batch landed it.
 */
export function reelBigCatch(s0: BigCatchDay | undefined, who: string, pulls: number, now: number): { state: BigCatchDay; took: number; landed: boolean } {
  const s = settleBigCatch(s0, now);
  const want = Number.isFinite(pulls) ? Math.max(0, Math.floor(pulls)) : 0;
  if (bigCatchPhase(s, now) !== 'rising' || want === 0 || who.length === 0) return { state: s, took: 0, landed: false };
  const took = Math.min(want, pullAllowance(s, who, now));
  if (took === 0) return { state: s, took: 0, landed: false };
  const bar = Math.min(BIG_CATCH_BAR_FULL, bigCatchBar(s, now) + took * BIG_CATCH_PULL);
  const prev = s.reelers[who]?.pulls ?? 0;
  const landed = bar >= BIG_CATCH_BAR_FULL;
  const state: BigCatchDay = { ...s, bar, barAt: now, landedAt: landed ? now : null, reelers: { ...s.reelers, [who]: { pulls: prev + took, at: now } } };
  return { state, took, landed };
}

export const tookPartInBigCatch = (s: BigCatchDay, who: string): boolean => (s.reelers[who]?.pulls ?? 0) >= BIG_CATCH_MIN_PULLS;

/** True when `who` may take today's keepsake claim: landed today and took part. */
export function bigCatchClaimable(s0: BigCatchDay | undefined, who: string, now: number): boolean {
  const s = settleBigCatch(s0, now);
  return bigCatchPhase(s, now) === 'landed' && tookPartInBigCatch(s, who);
}

/** What the client shows (the same shape from the server and from the solo meter). */
export interface BigCatchView {
  day: number;
  /** Fish on the meter (players + NPC anglers). */
  have: number;
  goal: number;
  phase: BigCatchPhase;
  /** When the Old One goes again (rising only), else null. */
  endsAt: number | null;
  /** The shared bar (0 .. full). */
  bar: number;
  full: number;
  /** The viewer's pulls in this event. */
  myPulls: number;
  /** Pulls that count as taking part. */
  minPulls: number;
  /** People who pulled at least once. */
  reelers: number;
}

export function bigCatchView(s0: BigCatchDay | undefined, who: string | null, now: number): BigCatchView {
  const s = settleBigCatch(s0, now);
  const phase = bigCatchPhase(s, now);
  return {
    day: s.day,
    have: bigCatchMeter(s, now),
    goal: BIG_CATCH_GOAL,
    phase,
    endsAt: phase === 'rising' && s.start !== null ? s.start + BIG_CATCH_EVENT_MS : null,
    bar: Math.round(bigCatchBar(s, now) * 10) / 10,
    full: BIG_CATCH_BAR_FULL,
    myPulls: who ? (s.reelers[who]?.pulls ?? 0) : 0,
    minPulls: BIG_CATCH_MIN_PULLS,
    reelers: Object.keys(s.reelers).length,
  };
}

/** A view from untrusted JSON (the client reads the server's answer through this), or null. */
export function parseBigCatchView(v: unknown): BigCatchView | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0;
  const phases: readonly string[] = ['filling', 'rising', 'landed', 'gone'];
  if (!num(o.day) || !num(o.have) || !num(o.goal) || typeof o.phase !== 'string' || !phases.includes(o.phase)) return null;
  if (!(o.endsAt === null || num(o.endsAt)) || !num(o.bar) || !num(o.full) || !num(o.myPulls) || !num(o.minPulls) || !num(o.reelers)) return null;
  return {
    day: o.day, have: Math.min(o.have, o.goal), goal: o.goal, phase: o.phase as BigCatchPhase, endsAt: o.endsAt as number | null,
    bar: Math.min(o.bar, o.full), full: o.full, myPulls: o.myPulls, minPulls: o.minPulls, reelers: o.reelers,
  };
}

// ---------- the save side ----------

const bigOf = (state: GameState): PlayerBigCatch => state.player.bigCatch ?? { claimed: [], landed: 0 };
const withBig = (state: GameState, b: PlayerBigCatch): GameState => ({ ...state, player: { ...state.player, bigCatch: b } });

/** Landings this player took part in (the card line). */
export const bigCatchLanded = (state: GameState): number => {
  const n = state.player.bigCatch?.landed ?? 0;
  return Number.isInteger(n) && n > 0 ? n : 0;
};

/**
 * Takes the keepsake claim of event `day` (once per day per save). The FIRST landing ever gives the keepsake item (ledger 'big_catch');
 * every landing adds 1 to `landed`. Null when this day was claimed already (or the ledger refused). The caller decides who may claim:
 * the solo path checks its own meter (soloBigCatchClaim), the online path claims only after the server said yes.
 */
export function claimBigCatchKeepsake(state: GameState, day: number, at: number): { state: GameState; keepsake: boolean } | null {
  if (!Number.isInteger(day) || day < 0) return null;
  const b = bigOf(state);
  if (b.claimed.includes(day)) return null;
  const keepsake = (b.landed ?? 0) === 0;
  let next = state;
  if (keepsake) {
    const paid = applyChange(state, { reason: 'big_catch', materials: { [BIG_CATCH_KEEPSAKE as MaterialId]: 1 }, note: `old one landed day ${day}` }, at);
    if (!paid) return null;
    next = paid;
  }
  const claimed = [...b.claimed, day].slice(-BIG_CATCH_CLAIMED_KEEP);
  return { state: withBig(next, { ...bigOf(next), claimed, landed: (b.landed ?? 0) + 1 }), keepsake };
}

/** The solo meter of this save, settled to now. */
export const soloBigCatch = (state: GameState, now: number): BigCatchDay => settleBigCatch(state.player.bigCatch?.solo, now);

/** One own fish landed (solo meter). */
export function soloBigCatchFish(state: GameState, now: number): GameState {
  const b = bigOf(state);
  return withBig(state, { ...b, solo: addBigCatchFish(b.solo, 1, now) });
}

/** Own pulls into the solo bar; the state is unchanged when nothing was taken. */
export function soloBigCatchReel(state: GameState, pulls: number, now: number): { state: GameState; took: number; landed: boolean } {
  const b = bigOf(state);
  const r = reelBigCatch(b.solo, SOLO_REELER, pulls, now);
  if (r.took === 0) return { state, took: 0, landed: false };
  return { state: withBig(state, { ...b, solo: r.state }), took: r.took, landed: r.landed };
}

/** The solo claim: today landed and the player took part, then claimBigCatchKeepsake. */
export function soloBigCatchClaim(state: GameState, now: number): { state: GameState; keepsake: boolean } | null {
  const s = soloBigCatch(state, now);
  if (!bigCatchClaimable(s, SOLO_REELER, now)) return null;
  return claimBigCatchKeepsake(state, s.day, now);
}
