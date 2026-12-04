// N5 THE LANTERN WALK, the pure part (no three.js, the clock is passed in). Five lamp posts stand along the tavern's front edge. While
// the sign says OPEN they burn. When the tavern closes they go dark one by one; walking past a dark lamp lights it again with a chime,
// each one a note higher. All five lit = fireflies for a minute. No reward, no streak, no reminder: opening the tavern just resets it.

export const LANTERN_COUNT = 5;
/** The avatar lights a lamp within this distance (world px, under 2 cells). */
export const LANTERN_REACH_PX = 58;
/** The lamps go dark this far apart (ms), the first one this long after the sign flips. */
export const LANTERN_DARK_STEP_MS = 420;
export const LANTERN_DARK_FIRST_MS = 500;
/** A lamp can be lit again only this long after it went dark (so one beside you does not blink straight back on). */
export const LANTERN_ARM_MS = 1400;
/** How long the fireflies stay (ms). */
export const FIREFLY_MS = 60_000;
/** The chime of the n-th lamp lit (1..5): a rising pentatonic scale (Hz). */
export const LANTERN_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0];

interface Rect { x: number; y: number; w: number; h: number }
interface Pt { x: number; y: number }

/**
 * Where the five posts stand (world px): evenly along the floor's front (bottom) edge, a little outside it, never in front of the
 * door opening (a post that would stand there steps to the nearer side of the door).
 */
export function lanternSpots(floor: Rect, door: Rect | null, out = 12, count = LANTERN_COUNT): Pt[] {
  const y = floor.y + floor.h + out;
  const pad = 24;
  const spots: Pt[] = [];
  for (let i = 0; i < count; i++) {
    let x = floor.x + pad + ((floor.w - pad * 2) * i) / Math.max(1, count - 1);
    if (door && x > door.x - 14 && x < door.x + door.w + 14) x = x - door.x < door.x + door.w - x ? door.x - 14 : door.x + door.w + 14;
    spots.push({ x: Math.round(x), y: Math.round(y) });
  }
  return spots;
}

export interface LanternState {
  /** 'open' = the tavern is open, all lamps burn; 'walk' = closed, lamps dark until lit; 'done' = closed, all five lit. */
  phase: 'open' | 'walk' | 'done';
  /** When the sign flipped to closed (ms); -Infinity = it was closed when we first looked (the lamps are simply dark). */
  closedAt: number;
  /** Per lamp: burning now. */
  lit: boolean[];
  /** Per lamp: lit by the player in this walk (it never goes dark again until the next closing). */
  relit: boolean[];
  /** The fireflies stay until this time (ms); 0 = none. */
  firefliesUntil: number;
}

export type LanternEvent = { t: 'dark'; i: number } | { t: 'lit'; i: number; n: number } | { t: 'all' } | { t: 'reopen' };

export function newLanterns(open: boolean, count = LANTERN_COUNT): LanternState {
  return { phase: open ? 'open' : 'walk', closedAt: -Infinity, lit: Array<boolean>(count).fill(open), relit: Array<boolean>(count).fill(false), firefliesUntil: 0 };
}

/** One step: `open` = the sign, `avatar` = the feet (world px) or null when the player is not in the tavern. Returns the new state and what happened. */
export function stepLanterns(s: LanternState, spots: readonly Pt[], open: boolean, avatar: Pt | null, nowMs: number): { state: LanternState; events: LanternEvent[] } {
  const events: LanternEvent[] = [];
  const n = s.lit.length;
  if (open) {
    if (s.phase === 'open') return { state: s, events };
    events.push({ t: 'reopen' });
    return { state: { phase: 'open', closedAt: -Infinity, lit: Array<boolean>(n).fill(true), relit: Array<boolean>(n).fill(false), firefliesUntil: 0 }, events };
  }
  let st = s;
  if (s.phase === 'open') st = { ...s, phase: 'walk', closedAt: nowMs, relit: Array<boolean>(n).fill(false), firefliesUntil: 0 };
  if (st.phase === 'done') return { state: st.firefliesUntil > 0 && nowMs >= st.firefliesUntil ? { ...st, firefliesUntil: 0 } : st, events };
  const lit = [...st.lit];
  const relit = [...st.relit];
  for (let i = 0; i < n; i++) {
    const darkAt = st.closedAt + LANTERN_DARK_FIRST_MS + i * LANTERN_DARK_STEP_MS;
    if (lit[i] && !relit[i] && nowMs >= darkAt) {
      lit[i] = false;
      events.push({ t: 'dark', i });
    }
    const spot = spots[i];
    if (!lit[i] && !relit[i] && avatar && spot && nowMs >= darkAt + LANTERN_ARM_MS && Math.hypot(spot.x - avatar.x, spot.y - avatar.y) <= LANTERN_REACH_PX) {
      lit[i] = true;
      relit[i] = true;
      events.push({ t: 'lit', i, n: relit.filter(Boolean).length });
    }
  }
  if (relit.every(Boolean)) {
    events.push({ t: 'all' });
    return { state: { ...st, phase: 'done', lit, relit, firefliesUntil: nowMs + FIREFLY_MS }, events };
  }
  return { state: { ...st, lit, relit }, events };
}

/** Are the fireflies out now? */
export function firefliesOut(s: LanternState, nowMs: number): boolean {
  return s.phase === 'done' && s.firefliesUntil > nowMs;
}

/** The chime of the n-th lamp (1-based) as [Hz, ms] notes; the fifth adds a small rising tail. */
export function lanternChime(n: number): [number, number][] {
  const i = Math.max(1, Math.min(LANTERN_NOTES.length, Math.floor(n))) - 1;
  const hz = LANTERN_NOTES[i]!;
  if (i < LANTERN_NOTES.length - 1) return [[hz, 180], [hz * 2, 260]];
  return [[hz, 160], [LANTERN_NOTES[2]! * 2, 160], [LANTERN_NOTES[3]! * 2, 160], [LANTERN_NOTES[0]! * 4, 420]];
}

/** Where firefly `i` of `count` is at time t (seconds), around a centre (world units): slow lissajous drift; `still` = no drift. */
export function fireflyAt(i: number, count: number, t: number, still: boolean, spanX: number, spanZ: number): { x: number; y: number; z: number; glow: number } {
  const a = (i / count) * Math.PI * 2;
  const k = still ? 0 : t;
  const s1 = 0.23 + (i % 5) * 0.045;
  const s2 = 0.17 + (i % 3) * 0.06;
  return {
    x: Math.cos(a * 1.7 + 0.4) * spanX * (0.35 + 0.6 * ((i * 37) % 10) / 10) + Math.sin(k * s1 + i) * 0.45,
    y: 0.7 + ((i * 53) % 10) / 10 * 1.1 + Math.sin(k * s2 * 2 + i * 2.1) * 0.22,
    z: Math.sin(a * 1.3 + 1.1) * spanZ * (0.35 + 0.6 * ((i * 61) % 10) / 10) + Math.cos(k * s2 + i * 1.3) * 0.45,
    glow: still ? 0.8 : 0.55 + 0.45 * Math.sin(k * (1.1 + (i % 4) * 0.35) + i * 1.9),
  };
}
