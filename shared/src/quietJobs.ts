// QUIET JOBS (23 Dec): between two guests there is at most ONE small job to see: a used table to wipe, or a log for the low hall fire. Never while an
// order waits, never a penalty: an ignored job just stays (crumbs fade, the fire stays low but never goes out). The fire is looks only. Pure.
import { HEARTH_ASK, HEARTH_BURN_MS, HEARTH_EMBER, HEARTH_EMBER_AFTER_MS, HEARTH_EMBER_WAKE_MS, HEARTH_LOW, HEARTH_START } from './config/pace.ts';

/** How high the fire burns (HEARTH_LOW..1), `sinceFedMs` after the last log. */
export function fireLevel(sinceFedMs: number): number {
  const k = Math.min(1, Math.max(0, sinceFedMs / HEARTH_BURN_MS));
  return 1 - (1 - HEARTH_LOW) * k;
}

/** At a session's start: how long ago the last log went on, so the fire stands at HEARTH_START. */
export const fireStartAgoMs = (): number => ((1 - HEARTH_START) / (1 - HEARTH_LOW)) * HEARTH_BURN_MS;

/** Coming home: did the fire sink to embers since the last log? Never known (null) = no. */
export const emberOnReturn = (lastFedAt: number | null, now: number): boolean => lastFedAt !== null && now - lastFedAt >= HEARTH_EMBER_AFTER_MS;

/** How high the embers burn, `sinceMs` after you came home: they wake by themselves to the low fire, so nobody has to do it. */
export const emberLevel = (sinceMs: number): number => HEARTH_EMBER + (HEARTH_LOW - HEARTH_EMBER) * Math.min(1, Math.max(0, sinceMs / HEARTH_EMBER_WAKE_MS));

export type QuietJob = { kind: 'wipe'; key: string } | { kind: 'log' };

export interface QuietFacts {
  /** Used seats, oldest first. */
  crumbs: readonly { key: string; at: number }[];
  /** fireLevel now; null = no hall fire here (or it is not lit yet). */
  fire: number | null;
  /** The fire is only embers: it goes first. */
  embers?: boolean;
  /** Something waits for the player (an order, a mug on the tray, a pour). */
  busy: boolean;
}

/** The one job to show now, or null. The oldest table first, then the fire. */
export function quietJob(f: QuietFacts): QuietJob | null {
  if (f.busy) return null;
  if (f.embers && f.fire !== null) return { kind: 'log' };
  const oldest = f.crumbs.reduce<{ key: string; at: number } | null>((a, c) => (!a || c.at < a.at ? c : a), null);
  if (oldest) return { kind: 'wipe', key: oldest.key };
  return f.fire !== null && f.fire < HEARTH_ASK ? { kind: 'log' } : null;
}
