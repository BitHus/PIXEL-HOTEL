// L2e S3 THE BIG CATCH, the client's pure part (bigCatch3d.ts draws it): which meter counts (the server's when signed in and the server
// has PB_BIGCATCH on, else the save's solo meter), the card's words, the pull batcher (hold = BIG_CATCH_PULLS_PER_S pulls a second, sent
// once a second), when to report the day's fish total and when to take the keepsake claim. No DOM, no time of its own.
import { BIG_CATCH_PULLS_PER_S, type BigCatchView } from '@pixel-hotel/shared';

export type BigCatchSource = 'online' | 'solo';

/** Online only when signed in AND the server answered on; anything else (off, no answer) plays the solo meter. */
export const bigCatchSource = (signedIn: boolean, serverOn: boolean | null): BigCatchSource => (signedIn && serverOn === true ? 'online' : 'solo');

/** How often the card asks again (ms): faster while the Old One is up. */
export const bigCatchPollMs = (phase: BigCatchView['phase'] | null, source: BigCatchSource): number =>
  phase === 'rising' ? (source === 'online' ? 1500 : 500) : source === 'online' ? 15_000 : 5000;

/** How often a held Reel sends its batch (ms). */
export const BIG_CATCH_FLUSH_MS = 1000;

const mmss = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export interface BigCatchCard {
  title: string;
  text: string;
  /** Show the shared reel bar and the Reel button. */
  reel: boolean;
  /** 0..1 for the bar (the meter while filling, the reel bar while rising). */
  fill: number;
}

/** The card's words for a view at `now` (`claimed` = today's keepsake claim was taken). */
export function bigCatchCard(v: BigCatchView, now: number, claimed: boolean): BigCatchCard {
  switch (v.phase) {
    case 'filling':
      return { title: 'The lake stirs', text: `${v.have} of ${v.goal} fish landed today. When it is full, the Old One rises.`, reel: false, fill: v.goal > 0 ? v.have / v.goal : 0 };
    case 'rising': {
      const left = v.endsAt === null ? '' : ` ${mmss(v.endsAt - now)} left.`;
      const part = v.myPulls >= v.minPulls ? ' You are helping!' : '';
      return { title: 'The Old One is up!', text: `Hold Reel with everyone at the water.${left}${part}`, reel: true, fill: v.full > 0 ? v.bar / v.full : 0 };
    }
    case 'landed':
      return { title: 'Landed together!', text: v.myPulls >= v.minPulls ? (claimed ? 'Your keepsake is in your bag.' : 'Everyone who helped gets a keepsake.') : 'The Old One was landed today. It rises again tomorrow.', reel: false, fill: 1 };
    case 'gone':
      return { title: 'It slipped away', text: 'The Old One sank back. The lake stirs again tomorrow.', reel: false, fill: 0 };
  }
}

/** The line for the square's Today board (TodayExtras.bigCatch), or null while it is off. */
export const bigCatchExtras = (v: BigCatchView | null): { have: number; goal: number } | null => (v ? { have: v.have, goal: v.goal } : null);

/** Report the save's day total to the server when it grew since the last accepted report of the same day. */
export const bigCatchReportDue = (fishToday: number, reported: { day: number; total: number } | null, day: number): boolean =>
  fishToday > 0 && (reported === null || reported.day !== day || fishToday > reported.total);

/** Take the keepsake claim: landed, took part, not taken in this save yet. */
export const bigCatchClaimDue = (v: BigCatchView | null, claimedInSave: boolean): boolean =>
  v !== null && v.phase === 'landed' && v.myPulls >= v.minPulls && !claimedInSave;

/**
 * Collects pulls while Reel is held (BIG_CATCH_PULLS_PER_S a second, a tap = 1) and hands them out once per BIG_CATCH_FLUSH_MS.
 * Pure state in, state out: the caller passes the clock.
 */
export interface PullBatch {
  held: boolean;
  heldSince: number;
  pending: number;
  lastFlush: number;
  /** Whole pulls already counted for the current hold. */
  counted: number;
}

export const newPullBatch = (now: number): PullBatch => ({ held: false, heldSince: now, pending: 0, lastFlush: now, counted: 0 });

export function pullPress(b: PullBatch, now: number): PullBatch {
  return { ...b, held: true, heldSince: now, pending: b.pending + 1, counted: 1 };
}

export function pullRelease(b: PullBatch, now: number): PullBatch {
  return { ...pullTick(b, now), held: false };
}

/** Adds the pulls a held button earned by `now` (the first one came at the press). */
export function pullTick(b: PullBatch, now: number): PullBatch {
  if (!b.held) return b;
  const total = 1 + Math.floor(((now - b.heldSince) * BIG_CATCH_PULLS_PER_S) / 1000);
  return total > b.counted ? { ...b, pending: b.pending + (total - b.counted), counted: total } : b;
}

/** The batch to send now (0 = nothing yet) and the state after it. */
export function pullFlush(b0: PullBatch, now: number): { batch: number; state: PullBatch } {
  const b = pullTick(b0, now);
  if (b.pending === 0 || now - b.lastFlush < BIG_CATCH_FLUSH_MS) return { batch: 0, state: b };
  const batch = Math.min(b.pending, BIG_CATCH_PULLS_PER_S * 2);
  return { batch, state: { ...b, pending: 0, lastFlush: now } };
}
