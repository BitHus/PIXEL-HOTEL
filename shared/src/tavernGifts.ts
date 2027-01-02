// SWITCHED OFF (owner 27 Dec 2026: no pouches or chests in the tavern; config SURPRISE_SOURCE_ENABLED). Off = nothing is counted, given or shown.
// V8 THE THANKS POUCH AND THE EVENING CHEST (vault 03 Ontwerp/Buidel en avondkist.md; surprise ladder, surprise.ts). Pure: rng comes in.
//   POUCH: happy guests in a row (a guest who pays); the first after 5, then every 12. An angry leave starts the row again. It lies on the guest's table.
//   CHEST: at the end of a tavern night, its tier fixed by the guests who paid (3 / 6 / 10). Under 3 = no chest, and nothing is said about it.
// A gift waits in TavernState.gifts until the player opens it: no clock, no cap, never thrown away. Where it lies: tavernGiftSpots.ts.
// Optional fields, no SAVE bump (like `cheer`): missing = 0 and none. The row is never shown as a counter.

import type { SurpriseTier } from './config/surprise.ts';
import { firstTavernPouch, nightCrate, surpriseOn, tavernPouch, type Surprise } from './surprise.ts';
import { firstSurprisePending } from './surpriseGrant.ts';
import type { Rng, SeenMap } from './types.ts';

export type TavernGiftSource = 'tavern_pouch' | 'night_crate';

export interface TavernGift {
  /** Unique (from TavernState.nextMessId). */
  id: number;
  source: TavernGiftSource;
  tier: SurpriseTier;
  /** Pouch: the seat of the guest who left it (a bar guest: the bar piece and barSpotIndex). */
  seat?: { uid: number; index: number };
}

/** The part of TavernState these rules touch. */
interface GiftState {
  nextMessId: number;
  happyStreak?: number;
  gifts?: TavernGift[];
}

export const giftsOf = (t: Pick<GiftState, 'gifts'>): readonly TavernGift[] => (Array.isArray(t.gifts) ? t.gifts : []);

/** The gifts that show and can be opened: the oldest pouch and the oldest chest; the next one shows after that. */
export function openableGifts(t: Pick<GiftState, 'gifts'>): TavernGift[] {
  const list = giftsOf(t).filter((g) => surpriseOn(g.source));
  return list.filter((g) => list.find((x) => x.source === g.source) === g);
}

function addGift<T extends GiftState>(t: T, s: Surprise, seat?: TavernGift['seat']): T {
  const gift: TavernGift = { id: t.nextMessId, source: s.source as TavernGiftSource, tier: s.tier, ...(seat ? { seat } : {}) };
  return { ...t, gifts: [...giftsOf(t), gift], nextMessId: t.nextMessId + 1 };
}

/** A guest paid: one more in the row, and a pouch at their seat when it is full. The rng is only drawn for a pouch's tier. */
export function noteHappyGuest<T extends GiftState>(t: T, seen: SeenMap, seat: { uid: number; index: number }, rng: Rng, master?: boolean): T {
  if (!surpriseOn('tavern_pouch', master)) return t;
  const streak = (t.happyStreak ?? 0) + 1;
  const first = firstSurprisePending({ seen }, 'tavern') && !giftsOf(t).some((g) => g.source === 'tavern_pouch');
  const pouch = first ? firstTavernPouch(streak, master) : tavernPouch(streak, rng, master);
  return pouch ? { ...addGift(t, pouch, seat), happyStreak: 0 } : { ...t, happyStreak: streak };
}

/** A guest left angry: the row starts again. */
export const breakHappyRow = <T extends GiftState>(t: T): T => (t.happyStreak ? { ...t, happyStreak: 0 } : t);

/** A tavern night is over: the chest its guests earned (null = none). */
export function giveNightCrate<T extends GiftState>(t: T, served: number, master?: boolean): { tavern: T; tier: SurpriseTier | null } {
  const crate = nightCrate(served, master);
  return crate ? { tavern: addGift(t, crate), tier: crate.tier } : { tavern: t, tier: null };
}
