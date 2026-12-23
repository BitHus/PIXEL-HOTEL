// EVENT PENNANT (ST3-13): the pure queue and timing. An event notice (tavern night, craving week, season start) unfurls from the top bar,
// holds PENNANT_HOLD_MS, then folds into a small flag chip in the Menu popup (the chip list). No countdown numbers, no clock of its own
// (time is passed in), no DOM. Reduced motion: no unfurl or fold (the pennant just shows for the hold time, then is gone).
export type PennantKind = 'night' | 'cravings' | 'season';

export interface PennantEvent {
  kind: PennantKind;
  /** Dedupe key: the same kind + key is announced once (the week number, the season id, the night's start time). */
  key: string;
  text: string;
  /** Called when it unfurls (a waiting pennant was not seen yet). */
  onShown?(): void;
}

export type PennantPhase = 'unfurl' | 'hold' | 'fold';

export interface PennantView {
  event: PennantEvent;
  phase: PennantPhase;
  /** 0..1 inside the phase (unfurl: 0 closed to 1 open; fold: 0 open to 1 closed; hold: 1). */
  t: number;
}

export const PENNANT_UNFURL_MS = 450;
export const PENNANT_HOLD_MS = 3000;
export const PENNANT_FOLD_MS = 350;
export const PENNANT_QUEUE_MAX = 4;
export const PENNANT_CHIPS_MAX = 3;

export interface PennantQueue {
  /** Adds an event; false when it was announced before (or the queue is full). */
  push(e: PennantEvent): boolean;
  /** The pennant to draw now, or null. Moves on to the next event and files finished ones as chips. `hold` (FIRST MINUTES 20 DEC: the
   *  guide is teaching a hands-on step): a waiting event does not start yet (one already out finishes). */
  view(nowMs: number, reduced: boolean, hold?: boolean): PennantView | null;
  /** Events waiting their turn (not yet shown). */
  waiting(): number;
  /** The flag chips (newest first, at most PENNANT_CHIPS_MAX). */
  chips(): readonly PennantEvent[];
  /** The player looked at the Menu: the chips go away. */
  clearChips(): void;
}

const idOf = (e: PennantEvent): string => `${e.kind}:${e.key}`;

export function createPennantQueue(): PennantQueue {
  const seen = new Set<string>();
  const waiting: PennantEvent[] = [];
  let cur: PennantEvent | null = null;
  let startedAt = 0;
  let chips: PennantEvent[] = [];

  const durations = (reduced: boolean): [number, number, number] => (reduced ? [0, PENNANT_HOLD_MS, 0] : [PENNANT_UNFURL_MS, PENNANT_HOLD_MS, PENNANT_FOLD_MS]);

  return {
    push(e) {
      const id = idOf(e);
      if (seen.has(id) || waiting.length >= PENNANT_QUEUE_MAX) return false;
      seen.add(id);
      waiting.push(e);
      return true;
    },
    view(nowMs, reduced, hold = false) {
      for (let guard = 0; guard < PENNANT_QUEUE_MAX + 2; guard++) {
        if (!cur) {
          if (hold) return null;
          const next = waiting.shift();
          if (!next) return null;
          cur = next;
          startedAt = nowMs;
          cur.onShown?.();
        }
        const [u, h, f] = durations(reduced);
        const age = Math.max(0, nowMs - startedAt);
        if (age < u) return { event: cur, phase: 'unfurl', t: age / u };
        if (age < u + h) return { event: cur, phase: 'hold', t: 1 };
        if (age < u + h + f) return { event: cur, phase: 'fold', t: (age - u - h) / f };
        chips = [cur, ...chips].slice(0, PENNANT_CHIPS_MAX);
        cur = null;
      }
      return null;
    },
    waiting: () => waiting.length,
    chips: () => chips,
    clearChips() {
      chips = [];
    },
  };
}
