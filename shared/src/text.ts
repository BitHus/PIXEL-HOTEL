// Reading pace for texts on screen (fix after step 7b): a text stays at least TEXT_MIN_MS plus
// TEXT_MS_PER_WORD for every word, so longer messages stay longer. Pure.

import { TEXT_MIN_MS, TEXT_MS_PER_WORD, TOAST_MAX_MS, TOAST_MIN_MS } from './config.ts';

/** The words in a text (runs of non-space characters). */
export function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => w.length > 0).length;
}

/** How long a text stays on screen before it starts to fade, ms (at least `min`). */
export function readingMs(text: string, min = TEXT_MIN_MS): number {
  return Math.max(min, TEXT_MIN_MS + TEXT_MS_PER_WORD * wordCount(text));
}

/** TEXT TRIM 15 DEC: how long a short UI text (a toast, a card without a decision) stays: TOAST_MIN_MS plus TEXT_MS_PER_WORD per word,
 *  capped at `max` (TOAST_MAX_MS). Never for NPC lines (they keep readingMs). */
export function shortTextMs(text: string, max = TOAST_MAX_MS): number {
  return Math.min(max, TOAST_MIN_MS + TEXT_MS_PER_WORD * wordCount(text));
}
