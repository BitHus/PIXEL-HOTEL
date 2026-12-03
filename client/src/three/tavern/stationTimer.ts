// STATION TIMER (owner 3 Dec, Travellers Rest pattern): a small round ring over a crafting station that runs in real time (brewing barrel,
// stove): it fills clockwise while the batch works, turns green when it is ready, and is gone while the station is idle. NO digits anywhere.
// Pure (no THREE, no DOM): the fill fraction from the batch's ready time and its full length, and the list of rings to draw now.
import { brewMs, cookMs, getFoodType, type Bonuses, type Brew, type Cook } from '@pixel-hotel/shared';

/** What a ring shows: working (candle, fills), ready (green, full, pops then bobs), needs input (grey dashed; no rule uses it yet). */
export type StationRingState = 'working' | 'ready' | 'needs';

export interface StationRing {
  uid: number;
  state: StationRingState;
  /** 0..1, clockwise from the top. */
  fill: number;
}

/** The ring floats this far over the top of the station (world units). */
export const STATION_RING_LIFT = 0.5;
/** The ring's outer diameter (world units): 0.75 = about 27 css px at the settled phone tavern zoom (412 px wide; 0.5 was 18 px). */
export const STATION_RING_SIZE = 0.75;

/**
 * How full the ring is at `now`: the batch started at readyAt - totalMs. 0 before the start, 1 from readyAt on, linear between.
 * A bad length (0, negative, NaN) counts as done when readyAt has passed, else as just started.
 */
export function stationFill(readyAt: number, totalMs: number, now: number): number {
  if (now >= readyAt) return 1;
  if (!(totalMs > 0)) return 0;
  const f = 1 - (readyAt - now) / totalMs;
  return f <= 0 ? 0 : f >= 1 ? 1 : f;
}

/** The ring of one batch now (null = idle: no batch). */
export function stationRing(uid: number, batch: { readyAt: number; totalMs: number } | null, now: number): StationRing | null {
  if (!batch) return null;
  const fill = stationFill(batch.readyAt, batch.totalMs, now);
  return { uid, state: now >= batch.readyAt ? 'ready' : 'working', fill };
}

/** The full length of a brew or a stove batch with the player's skills now (the save keeps only readyAt; a skill change mid-batch only shifts the ring a little). */
export function brewTotalMs(brew: Brew, skills?: Bonuses): number {
  return brewMs(brew.drink, skills);
}
export function cookTotalMs(cook: Cook, skills?: Bonuses): number {
  return cookMs(getFoodType(cook.food), skills);
}

/** Every station ring to draw now: one per running or ready brew and stove batch, idle stations are left out. */
export function stationRings(view: { brews: readonly Brew[]; cooks: readonly Cook[] }, now: number, skills?: Bonuses): StationRing[] {
  const out: StationRing[] = [];
  for (const b of view.brews) out.push(stationRing(b.barrelUid, { readyAt: b.readyAt, totalMs: brewTotalMs(b, skills) }, now)!);
  for (const c of view.cooks) out.push(stationRing(c.stoveUid, { readyAt: c.readyAt, totalMs: cookTotalMs(c, skills) }, now)!);
  return out;
}

/** The ready pop: scale over the first 0.35 s after the ring turned green (1 -> 1.25 -> 1), then 1. Reduced motion: always 1. */
export function readyPopScale(sinceReadyS: number, reduced: boolean): number {
  if (reduced || sinceReadyS < 0 || sinceReadyS >= 0.35) return 1;
  return 1 + 0.25 * Math.sin((sinceReadyS / 0.35) * Math.PI);
}

/** The ready bob (world units up), none under reduced motion. */
export function readyBob(t: number, reduced: boolean): number {
  return reduced ? 0 : Math.sin(t * 3) * 0.04;
}
