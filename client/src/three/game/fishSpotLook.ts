// F1 + F2 LOOK (owner 14 Dec: the player must SEE it on a phone without text walls). Pure numbers for fishSpots3d.ts and the word pops;
// the rules are shared/src/fishSpots.ts. No three.js here.

/** A hot spot's ripple rings: how many, how long one ring lives (ms), the smallest and biggest size (x the spot radius). */
export const SPOT_RINGS = 3;
export const SPOT_RING_MS = 2400;
export const SPOT_RING_MIN = 0.25;
export const SPOT_RING_MAX = 1;
/** The fish shadows circling in a spot, their circle (x the spot radius) and lap time (ms). */
export const SPOT_FISH = 2;
export const SPOT_FISH_ORBIT = 0.45;
export const SPOT_FISH_LAP_MS = 5200;
/** Rising bubbles per spot and how long one lives (ms). */
export const SPOT_BUBBLES = 4;
export const SPOT_BUBBLE_MS = 1300;

/** Ring `i` of a spot at time `ms`: its size (x the radius) and brightness 0..1 (fades as it grows). Reduced motion: one still ring. */
export function spotRing(i: number, ms: number, reduced: boolean): { scale: number; alpha: number } {
  if (reduced) return i === 0 ? { scale: (SPOT_RING_MIN + SPOT_RING_MAX) / 2, alpha: 0.5 } : { scale: 0, alpha: 0 };
  const k = (((ms / SPOT_RING_MS + i / SPOT_RINGS) % 1) + 1) % 1;
  const fadeIn = Math.min(1, k / 0.15);
  return { scale: SPOT_RING_MIN + (SPOT_RING_MAX - SPOT_RING_MIN) * k, alpha: fadeIn * (1 - k) };
}

/** Bubble `i` at time `ms`: 0..1 of its life (it rises a little and pops). */
export function spotBubble(i: number, ms: number): number {
  const k = ms / SPOT_BUBBLE_MS + i * 0.37;
  return k - Math.floor(k);
}

/** The short words over the bobber (no text walls): what each shows and its colour (Endesga hex). */
export type FishWord = 'perfect' | 'hot' | 'quick' | 'streak';
export const FISH_WORDS: Record<FishWord, { text: string; color: string }> = {
  perfect: { text: 'Perfect!', color: '#feae34' },
  hot: { text: 'Hot spot', color: '#f77622' },
  quick: { text: 'Quick bite', color: '#2ce8f5' },
  streak: { text: 'Streak!', color: '#63c74d' },
};

/** The word a line start shows (the cast landed): a quick bite beats a hot spot; null = none. */
export function castWord(s: { hot?: boolean; quick?: boolean }): FishWord | null {
  return s.quick ? 'quick' : s.hot ? 'hot' : null;
}

/** The word a finished line shows: 'streak' when this catch filled the streak (the next bite is quick); null = none. */
export function endWord(streak: number | undefined, streakN: number): FishWord | null {
  return streak !== undefined && streak === streakN ? 'streak' : null;
}
