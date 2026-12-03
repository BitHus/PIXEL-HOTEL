// D-TR15 PACKED HOUSE MARKS + FGT3 FULL-HOUSE PARTY (docs/ROADMAP.md WAVE D; docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR15,
// docs/RESEARCH-MEDIA-GROWTOPIA.md 3). Pure; time passed in.
// MARKS: achievements of the whole room, earned once each, positive only: N guests seated at once, the first full-house party, a full cheer
// gauge, a night with nobody leaving unhappy. Each gives the quest/achievement xp (xp.json claim) and NOTHING else.
// PARTY: every table seat (at least PARTY_MIN_SEATS) taken by a seated guest for PARTY_HOLD_MS while the player is in the tavern = confetti and
// the room cheers (client); then it rests PARTY_REST_MS. NO gems, gold or items (balanceFaucets.ts cheerAndPartyGems = 0).
// Saved as the optional TavernState.packed (missing = nothing earned; no SAVE bump).

import { CHEER_MAX, CLEAN_NIGHT_MIN_SERVED, PARTY_HOLD_MS, PARTY_MIN_SEATS, PARTY_REST_MS } from './config.ts';
import type { GameState } from './gameState.ts';
import { cheerOf } from './houseCheer.ts';
import { grantXp, xpFor } from './xp.ts';

export type PackedMarkId = 'packed_4' | 'packed_8' | 'full_house' | 'cheer_full' | 'clean_night';

export interface PackedMark {
  id: PackedMarkId;
  name: string;
  text: string;
}

/** The marks in the order the panel lists them. */
export const PACKED_MARKS: readonly PackedMark[] = [
  { id: 'packed_4', name: 'Busy Tables', text: '4 guests seated at once.' },
  { id: 'packed_8', name: 'Packed House', text: '8 guests seated at once.' },
  { id: 'full_house', name: 'Full House', text: 'Every seat taken long enough for a party.' },
  { id: 'cheer_full', name: 'Roaring Room', text: 'The house cheer reached the top.' },
  { id: 'clean_night', name: 'Not a Frown', text: `A whole tavern night, ${CLEAN_NIGHT_MIN_SERVED}+ served, nobody left unhappy.` },
];

export interface PackedState {
  /** Marks earned (once each, in the order earned). */
  marks: PackedMarkId[];
  /** The most guests ever seated at tables at once. */
  best: number;
  /** ms the house has been full right now (resets when a seat frees or the player leaves). */
  fullMs: number;
  /** When the last party started (ms). Missing = never. */
  partyAt?: number;
}

export type PackedEvent =
  | { t: 'packed_mark'; id: PackedMarkId; name: string; xp: number }
  /** A full-house party starts: confetti + the room cheers (client). */
  | { t: 'party'; seated: number };

const EMPTY: PackedState = { marks: [], best: 0, fullMs: 0 };

export function packedOf(t: { packed?: PackedState }): PackedState {
  return t.packed ?? EMPTY;
}

const key = (s: { uid: number; index: number }): string => `${s.uid}:${s.index}`;

/** Guests sitting on one of these table seats right now. */
export function seatedAtTables(guests: readonly { seat: { uid: number; index: number } | null; seated: boolean }[], seats: readonly { uid: number; index: number }[]): number {
  const keys = new Set(seats.map(key));
  return guests.filter((g) => g.seat !== null && g.seated && keys.has(key(g.seat))).length;
}

/** True when the house counts as full: enough seats and every one taken by a seated guest. */
export function houseFull(seated: number, seatCount: number): boolean {
  return seatCount >= PARTY_MIN_SEATS && seated >= seatCount;
}

export interface PackedStep {
  /** The tavern's table seats (tavernSeats). */
  seats: readonly { uid: number; index: number }[];
  dtMs: number;
  at: number;
  playerHere: boolean;
  /** A night that just ran to its end ('done'): its served count and unhappy leaves. */
  nightDone?: { served: number; unhappy: number };
}

/**
 * One step: notes the best seated count, runs the full-house clock (a party when it holds PARTY_HOLD_MS and the last party rested PARTY_REST_MS),
 * and earns new marks (xp claim each). Returns the same state when nothing changed.
 */
export function stepPacked(state: GameState, p: PackedStep): { state: GameState; events: PackedEvent[] } {
  const t = state.tavern;
  const before = packedOf(t);
  const seated = seatedAtTables(t.guests, p.seats);
  const events: PackedEvent[] = [];
  let fullMs = p.playerHere && houseFull(seated, p.seats.length) ? before.fullMs + p.dtMs : 0;
  let partyAt = before.partyAt;
  let party = false;
  if (fullMs >= PARTY_HOLD_MS && (partyAt === undefined || p.at - partyAt >= PARTY_REST_MS)) {
    party = true;
    partyAt = p.at;
    fullMs = 0;
    events.push({ t: 'party', seated });
  }
  const earned: PackedMarkId[] = [];
  const earn = (id: PackedMarkId, ok: boolean): void => {
    if (ok && !before.marks.includes(id) && !earned.includes(id)) earned.push(id);
  };
  earn('packed_4', seated >= 4);
  earn('packed_8', seated >= 8);
  earn('full_house', party);
  earn('cheer_full', cheerOf(t.cheer) >= CHEER_MAX);
  earn('clean_night', p.nightDone !== undefined && p.nightDone.served >= CLEAN_NIGHT_MIN_SERVED && p.nightDone.unhappy === 0);
  const best = Math.max(before.best, seated);
  if (earned.length === 0 && best === before.best && fullMs === before.fullMs && partyAt === before.partyAt) return { state, events };
  const packed: PackedState = { marks: [...before.marks, ...earned], best, fullMs, ...(partyAt !== undefined ? { partyAt } : {}) };
  let s: GameState = { ...state, tavern: { ...t, packed } };
  for (const id of earned) {
    s = grantXp(s, { t: 'claim' }, p.at);
    events.push({ t: 'packed_mark', id, name: PACKED_MARKS.find((m) => m.id === id)!.name, xp: xpFor({ t: 'claim' }) });
  }
  return { state: s, events };
}

/** The marks for the panel: every mark, earned or not. */
export function packedMarksView(t: { packed?: PackedState }): { id: PackedMarkId; name: string; text: string; earned: boolean }[] {
  const got = new Set(packedOf(t).marks);
  return PACKED_MARKS.map((m) => ({ ...m, earned: got.has(m.id) }));
}
