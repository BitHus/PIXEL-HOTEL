// STATION TIMER (owner 3 Dec, Travellers Rest pattern; look redone 4 Dec): a small round mark over a crafting station that runs in real
// time (brewing barrel, stove): it fills clockwise while the batch works, becomes the gold tick when it is ready, and is gone while the
// station is idle. NO digits anywhere. Pure (no THREE, no DOM): the fill fraction from the batch's ready time and its full length, and
// the list of rings now. The LOOK is the world mark family's (core/worldMarks.ts stationMark, drawn by core/worldMarks3d.ts).
import { brewLengthMs, cookMs, getFoodType, type Bonuses, stationRecipe, workMs, type Brew, type Cook, type Work } from '@pixel-hotel/shared';

/** What a ring shows: working (fills), ready (the tick), needs input (no rule uses it yet: no mark). */
export type StationRingState = 'working' | 'ready' | 'needs';

export interface StationRing {
  uid: number;
  state: StationRingState;
  vessel?: 'pot' | 'mug';
  /** 0..1, clockwise from the top. */
  fill: number;
}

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
export function stationRing(uid: number, batch: { readyAt: number; totalMs: number } | null, now: number, vessel?: StationRing['vessel']): StationRing | null {
  if (!batch) return null;
  const fill = stationFill(batch.readyAt, batch.totalMs, now);
  if (now < batch.readyAt) return { uid, state: 'working', fill };
  return { uid, state: 'ready', fill, vessel };
}

/** The full length of a brew or a stove batch with the player's skills now (the save keeps only readyAt; a skill change mid-batch only shifts the ring a little). */
export function brewTotalMs(brew: Brew, skills?: Bonuses): number {
  return brewLengthMs(brew, skills);
}
export function cookTotalMs(cook: Cook, skills?: Bonuses): number {
  return cookMs(getFoodType(cook.food), skills);
}

/** Every station ring to draw now: one per running or ready brew and stove batch, idle stations are left out. */
export function stationRings(view: { brews: readonly Brew[]; cooks: readonly Cook[]; works?: readonly Work[] }, now: number, skills?: Bonuses): StationRing[] {
  const out: StationRing[] = [];
  for (const b of view.brews) out.push(stationRing(b.barrelUid, { readyAt: b.readyAt, totalMs: brewTotalMs(b, skills) }, now, 'mug')!);
  for (const c of view.cooks) out.push(stationRing(c.stoveUid, { readyAt: c.readyAt, totalMs: cookTotalMs(c, skills) }, now, 'pot')!);
  for (const w of view.works ?? []) {
    const r = stationRecipe(w.recipe);
    if (r) out.push(stationRing(w.uid, { readyAt: w.readyAt, totalMs: workMs(r, skills) }, now)!);
  }
  return out;
}
