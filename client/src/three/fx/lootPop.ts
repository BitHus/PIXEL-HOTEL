// DIG + FIGHT FEEL 17 Dec: the LOOT POP of a ground drop in the mine and the crypt (draw only, pure: no THREE, no clock). The rule's
// pop (shared popHeight, 140 ms, a third of a unit) is barely seen; on top of it a new drop view hops OUT of what made it (the rock's
// top, the enemy's chest) in a high arc, swells past full size and settles with one small bounce. Rarer loot hops higher. A HOLD lets
// the mine keep a rock's ore hidden until the pickaxe lands (the rule breaks the rock at the tap, the strike lands later), so the ore
// pops out of the burst, never beside a rock still standing. Reduced motion: no hop, no swell (the drop just appears at rest).
import type { Rank } from '@pixel-hotel/shared';

/** How long the hop lasts (s). */
export const LOOT_POP_S = 0.42;
/** Arc height over the start (world units) per rank. */
export const LOOT_POP_H: Record<Rank, number> = { common: 0.45, rare: 0.6, ultra_rare: 0.75, legendary: 0.9 };
/** Share of the hop spent in the air; the rest is one small bounce. */
const AIR = 0.78;
/** The small bounce's height (share of the arc). */
const BOUNCE = 0.12;

export interface LootPopLook {
  /** Height added over the resting spot (world units). */
  lift: number;
  /** Uniform scale (1 = rest). */
  scale: number;
}

const REST: LootPopLook = { lift: 0, scale: 1 };

/** The hop at `age` s after the drop showed, from `fromH` units over the ground (the source's height). */
export function lootPop(age: number, rank: Rank, fromH: number, reduced: boolean): LootPopLook {
  if (reduced || age >= LOOT_POP_S) return REST;
  if (age <= 0) return { lift: Math.max(0, fromH), scale: 0.35 };
  const k = age / LOOT_POP_S;
  const h = LOOT_POP_H[rank];
  let lift: number;
  if (k < AIR) {
    const a = k / AIR;
    // From the source height down to the ground, with the arc on top.
    lift = Math.max(0, fromH) * (1 - a) + 4 * h * a * (1 - a);
  } else {
    const b = (k - AIR) / (1 - AIR);
    lift = 4 * h * BOUNCE * b * (1 - b);
  }
  // Swells from a pip to past full size at the top of the arc, back to 1 at the landing.
  const scale = k < 0.4 ? 0.35 + (1.18 - 0.35) * (k / 0.4) : 1.18 - 0.18 * Math.min(1, (k - 0.4) / 0.4);
  return { lift, scale };
}

/** A place (world units) where new drops stay hidden until `until` (s): the mine's rock that has not burst yet. */
export interface PopHold {
  x: number;
  z: number;
  until: number;
  /** The source's height: the drop hops out from there. */
  fromH: number;
}

/** How close (world units) a new drop must be to a hold to wait for it (the rule spawns ore at the cell's middle). */
export const HOLD_RADIUS = 0.9;

/** The hold a new drop at (x, z) waits for at time t (the latest one in reach), or null. */
export function holdFor(holds: readonly PopHold[], x: number, z: number, t: number): PopHold | null {
  let best: PopHold | null = null;
  for (const h of holds) {
    if (h.until <= t || Math.hypot(h.x - x, h.z - z) > HOLD_RADIUS) continue;
    if (!best || h.until > best.until) best = h;
  }
  return best;
}

/** Drops the holds that are over. */
export function pruneHolds(holds: PopHold[], t: number): void {
  for (let i = holds.length - 1; i >= 0; i--) if (holds[i]!.until <= t) holds.splice(i, 1);
}
