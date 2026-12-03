// D-TR4 + CL-1 WIPE-DOWN (docs/ROADMAP.md WAVE D; docs/RESEARCH-DEEP-TRAVELLERS-REST.md D-TR4). Pure. POSITIVE ONLY:
// when a table guest leaves, a few crumbs stay at their seat spot (ONE mark per seat, never a pile). A tap or hold there, or walking past with a
// loaded tray, wipes them and the seat is FRESH: the next guest served there brings TIDY_FRESH_RENOWN renown (at most once per seat per
// TIDY_BONUS_GAP_MS). Skipped crumbs cost nothing and fade after TIDY_CRUMB_LIFE_MS; a seat with crumbs works exactly as before (never blocks
// service). Renown only: NO gems, gold or items (balanceFaucets.ts tidyAndSignatureGems gate). Saved as the optional TavernState.tidy (no SAVE bump).

import {
  TIDY_BONUS_GAP_MS,
  TIDY_CRUMB_LIFE_MS,
  TIDY_ENABLED,
  TIDY_FRESH_LIFE_MS,
  TIDY_FRESH_RENOWN,
  TIDY_MAX_MARKS,
  TIDY_REACH_PX,
  TIDY_TAP_PX,
} from './config.ts';

/** Crumbs at one seat spot (world px, the guest's table spot). */
export interface Crumb {
  /** The seat key 'uid:index' (tavern.ts seatKey). */
  key: string;
  x: number;
  y: number;
  /** When the guest left (ms). */
  at: number;
}

export interface FreshSeat {
  key: string;
  /** When it was wiped (ms). */
  at: number;
}

export interface TidyState {
  crumbs: Crumb[];
  fresh: FreshSeat[];
  /** When each seat last paid its fresh bonus (ms). */
  paid?: Record<string, number>;
}

const empty = (): TidyState => ({ crumbs: [], fresh: [] });

/** The crumbs still showing at `at` (faded ones dropped). */
export function liveCrumbs(t: TidyState | undefined, at: number): Crumb[] {
  return (t?.crumbs ?? []).filter((c) => at - c.at < TIDY_CRUMB_LIFE_MS && at >= c.at - TIDY_CRUMB_LIFE_MS);
}

const liveFresh = (t: TidyState | undefined, at: number): FreshSeat[] => (t?.fresh ?? []).filter((f) => at - f.at < TIDY_FRESH_LIFE_MS && at >= f.at - TIDY_FRESH_LIFE_MS);

/** A table guest left seat `key` at (x, y): one crumb mark there (an old mark at that seat is replaced, never stacked). Off = unchanged. */
export function leaveCrumbs(t: TidyState | undefined, key: string, x: number, y: number, at: number): TidyState | undefined {
  if (!TIDY_ENABLED) return t;
  const base = t ?? empty();
  const crumbs = [...liveCrumbs(base, at).filter((c) => c.key !== key), { key, x, y, at }].slice(-TIDY_MAX_MARKS);
  // A seat that gets new crumbs is no longer fresh (its fresh mark was for the guest who just left).
  return { ...base, crumbs, fresh: liveFresh(base, at).filter((f) => f.key !== key) };
}

/** Wipes the crumbs at seat `key`: the seat is fresh. Null when there are no live crumbs there. */
export function wipeCrumbs(t: TidyState | undefined, key: string, at: number): TidyState | null {
  const live = liveCrumbs(t, at);
  if (!live.some((c) => c.key === key)) return null;
  const base = t ?? empty();
  const fresh = [...liveFresh(base, at).filter((f) => f.key !== key), { key, at }].slice(-TIDY_MAX_MARKS);
  return { ...base, crumbs: live.filter((c) => c.key !== key), fresh };
}

/** The crumbs a tap at p means: the nearest live mark within TIDY_TAP_PX (null = none). */
export function crumbAt(t: TidyState | undefined, p: { x: number; y: number }, at: number, radius = TIDY_TAP_PX): Crumb | null {
  let best: Crumb | null = null;
  let bestD = radius;
  for (const c of liveCrumbs(t, at)) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d <= bestD) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

/** The crumbs the avatar at p can wipe without walking (within TIDY_REACH_PX): the tray pass and the arrive-and-wipe. */
export function crumbsInReach(t: TidyState | undefined, p: { x: number; y: number }, at: number): Crumb[] {
  return liveCrumbs(t, at).filter((c) => Math.hypot(c.x - p.x, c.y - p.y) <= TIDY_REACH_PX);
}

/** Whether seat `key` is fresh (wiped, not used yet) at `at`. */
export function isFresh(t: TidyState | undefined, key: string, at: number): boolean {
  return liveFresh(t, at).some((f) => f.key === key);
}

/**
 * A guest at seat `key` was served: a fresh seat pays TIDY_FRESH_RENOWN renown (once per TIDY_BONUS_GAP_MS per seat) and stops being fresh.
 * Returns the new tidy state and the renown (0 = not fresh or too soon; the state is unchanged then).
 */
export function takeFresh(t: TidyState | undefined, key: string, at: number): { tidy: TidyState | undefined; renown: number } {
  if (!TIDY_ENABLED || !isFresh(t, key, at)) return { tidy: t, renown: 0 };
  const base = t ?? empty();
  const last = base.paid?.[key];
  const fresh = liveFresh(base, at).filter((f) => f.key !== key);
  if (last !== undefined && at - last < TIDY_BONUS_GAP_MS && at >= last) return { tidy: { ...base, fresh }, renown: 0 };
  // Only seats that still matter keep a paid time (fresh or crumbed ones), so the map never grows past the marks.
  const keep = new Set([...fresh.map((f) => f.key), ...base.crumbs.map((c) => c.key), key]);
  const paid = Object.fromEntries(Object.entries({ ...(base.paid ?? {}), [key]: at }).filter(([k]) => keep.has(k)));
  return { tidy: { ...base, fresh, paid }, renown: TIDY_FRESH_RENOWN };
}

/** The toast after a wipe. */
export function wipeText(): string {
  return `Table wiped. The next guest served here brings +${TIDY_FRESH_RENOWN} renown.`;
}
