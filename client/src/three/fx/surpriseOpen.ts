// PURE (surpriseOpen.test.ts): THE SURPRISE LADDER V2 opening clock (vault 03 Ontwerp/Verrassingsladder.md section 1 'De
// openingscomponent'). One look per tier for every carrier: phase 1 LIE (idle glint / glow / star), phase 2 WIGGLE, phase 3 OPEN,
// phase 4 the loot FLIES to the avatar, phase 5 the CARD. Phases 2 + 3 last at most OPEN_MAX_MS (0.9 s) and a tap skips them.
// Reduced motion: no wiggle, no sparks, no flight: the container opens and the card is there. The outcome is decided BEFORE phase 2
// (the rules roll, this only draws). The QUEUE: one opening at a time, at most SURPRISE_QUEUE_MAX waiting; more fold straight into
// the card of the last waiting one ("closed into the card"). Nothing starts while the game is busy (a fight, a pour).
import type { SurpriseTier } from '@pixel-hotel/shared';

export interface TierLook {
  /** Phase 1: a glint every n ms (0 = still). */
  glintEveryMs: number;
  /** Phase 1: a soft glow under the container. */
  glow: boolean;
  /** Phase 1: a slowly turning star on top. */
  star: boolean;
  /** Phase 2: wiggles and their total time. */
  wiggles: number;
  wiggleMs: number;
  /** Phase 2: a little hop (gold) / a slit of light (diamond). */
  hop: boolean;
  lightSlit: boolean;
  /** Phase 3: the lid / cord opens over this time; sparks (0 = a plain plop). */
  openMs: number;
  sparks: number;
  /** Size against bronze (each tier 12% bigger). */
  scale: number;
}

/** Phases 2 + 3 together never last longer than this (spec: "Niet wachten"). */
export const OPEN_MAX_MS = 900;
/** Phase 4: the loot's flight to the avatar. */
export const FLY_MS = 500;
/** Waiting containers beyond the one opening. */
export const SURPRISE_QUEUE_MAX = 3;

export const TIER_LOOK: Record<SurpriseTier, TierLook> = {
  bronze: { glintEveryMs: 0, glow: false, star: false, wiggles: 1, wiggleMs: 200, hop: false, lightSlit: false, openMs: 250, sparks: 0, scale: 1 },
  silver: { glintEveryMs: 3000, glow: false, star: false, wiggles: 2, wiggleMs: 300, hop: false, lightSlit: false, openMs: 300, sparks: 6, scale: 1.12 },
  gold: { glintEveryMs: 3000, glow: true, star: false, wiggles: 2, wiggleMs: 450, hop: true, lightSlit: false, openMs: 350, sparks: 12, scale: 1.12 * 1.12 },
  diamond: { glintEveryMs: 3000, glow: true, star: true, wiggles: 3, wiggleMs: 700, hop: false, lightSlit: true, openMs: 200, sparks: 18, scale: 1.12 * 1.12 * 1.12 },
};

export type OpenPhase = 'wiggle' | 'open' | 'fly' | 'card';

/** The phase at `ms` after the tap and how far into it (0..1). Reduced motion jumps straight to the card. */
export function phaseAt(tier: SurpriseTier, ms: number, reduced: boolean): { phase: OpenPhase; k: number } {
  if (reduced) return { phase: 'card', k: 1 };
  const L = TIER_LOOK[tier];
  const t = Math.max(0, ms);
  if (t < L.wiggleMs) return { phase: 'wiggle', k: t / L.wiggleMs };
  if (t < L.wiggleMs + L.openMs) return { phase: 'open', k: (t - L.wiggleMs) / L.openMs };
  const flyStart = L.wiggleMs + L.openMs;
  if (t < flyStart + FLY_MS) return { phase: 'fly', k: (t - flyStart) / FLY_MS };
  return { phase: 'card', k: 1 };
}

/** The container's tilt (radians) during the wiggle: `wiggles` full swings that fade out, 0 outside the wiggle. */
export function wiggleAngle(tier: SurpriseTier, ms: number): number {
  const L = TIER_LOOK[tier];
  if (ms <= 0 || ms >= L.wiggleMs) return 0;
  const k = ms / L.wiggleMs;
  return 0.22 * Math.sin(k * Math.PI * 2 * L.wiggles) * (1 - k * 0.5);
}

/** The hop height (world units) during the gold wiggle; 0 for the others. */
export function hopHeight(tier: SurpriseTier, ms: number): number {
  const L = TIER_LOOK[tier];
  if (!L.hop || ms <= 0 || ms >= L.wiggleMs) return 0;
  return 0.18 * Math.sin((ms / L.wiggleMs) * Math.PI);
}

/** Phase 1: the glint's strength (0..1) at `ms` since the container appeared; a short 300 ms flash every glintEveryMs. */
export function glintAt(tier: SurpriseTier, ms: number): number {
  const every = TIER_LOOK[tier].glintEveryMs;
  if (every <= 0) return 0;
  const p = ((ms % every) + every) % every;
  return p < 300 ? Math.sin((p / 300) * Math.PI) : 0;
}

/** Phase 4: when item `i` of `n` leaves (ms into the flight) so they trickle out; the LAST one is the top piece (diamond). */
export function flyDelay(i: number, n: number): number {
  return n <= 1 ? 0 : (i / (n - 1)) * (FLY_MS * 0.4);
}

// ---------- the queue ----------

export interface OpenQueue<T> {
  /** Waiting to open, oldest first (at most SURPRISE_QUEUE_MAX). */
  waiting: T[];
  /** Arrived while the queue was full: they skip the show and go closed into the card of the last waiting one. */
  folded: T[];
}

export function emptyQueue<T>(): OpenQueue<T> {
  return { waiting: [], folded: [] };
}

/** Adds a container: into the queue, or folded once SURPRISE_QUEUE_MAX wait. */
export function enqueue<T>(q: OpenQueue<T>, item: T): OpenQueue<T> {
  if (q.waiting.length < SURPRISE_QUEUE_MAX) return { waiting: [...q.waiting, item], folded: q.folded };
  return { waiting: q.waiting, folded: [...q.folded, item] };
}

/**
 * The next container to open, or null while busy (a fight, a pour) or while an opening or a card is showing. The LAST waiting
 * one takes every folded container along (`extra`): they are shown on its card without their own show.
 */
export function nextUp<T>(q: OpenQueue<T>, busy: boolean, showing: boolean): { item: T | null; extra: T[]; q: OpenQueue<T> } {
  if (busy || showing || q.waiting.length === 0) return { item: null, extra: [], q };
  const [item, ...rest] = q.waiting;
  if (rest.length === 0) return { item: item!, extra: q.folded, q: { waiting: [], folded: [] } };
  return { item: item!, extra: [], q: { waiting: rest, folded: q.folded } };
}

// ---------- calm: never during a fight ----------

/** World px: an enemy this near counts as a fight (the crypt's chase range). */
export const FIGHT_NEAR_PX = 192;

/** True while a living enemy stands within `reach` of the player: the opening and the card wait. */
export function foeNear(run: { player: { x: number; y: number }; enemies: readonly { x: number; y: number; hp: number; kind?: string }[] } | null, reach = FIGHT_NEAR_PX): boolean {
  return run?.enemies.some((e) => e.hp > 0 && e.kind !== 'pebble_mite' && e.kind !== 'glint_beetle' && Math.hypot(e.x - run.player.x, e.y - run.player.y) <= reach) ?? false;
}
