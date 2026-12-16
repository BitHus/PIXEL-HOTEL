// D14 FISH TO SHOW (ROADMAP D14): pure, look-only helpers. The aquarium picks which of YOUR caught species swim in a tank (from
// Player.fishRecords, display only) and where each one is at a time t (passed in); the catch card gets size stars and the near-record
// line. No state change, no rng, no clock: everything comes in as arguments.
import { AQUARIUM_FISH_MAX, HOLD_UP_MS, NEAR_RECORD_SHARE, SIZE_STAR_STEPS } from './config/fishShow.ts';
import { CATCH_TYPES, type CatchType } from './fish.ts';
import type { FishRecord, Rank } from './types.ts';

const RANK_ORDER: Readonly<Record<Rank, number>> = { common: 0, rare: 1, ultra_rare: 2, legendary: 3 };

/** One fish in the aquarium: the species, your best length, its rank and how big it is for its kind (0..1). */
export interface TankFish {
  id: string;
  cm: number;
  rank: Rank;
  size: number;
}

/** 0..1: where `cm` sits in the species' size range (things and unknown ranges: 0.5). */
export function sizeShare(type: Pick<CatchType, 'minCm' | 'maxCm'>, cm: number): number {
  if (type.minCm === undefined || type.maxCm === undefined || type.maxCm <= type.minCm) return 0.5;
  return Math.max(0, Math.min(1, (cm - type.minCm) / (type.maxCm - type.minCm)));
}

/** The fish that swim in a tank: your caught FISH species (things like a boot never swim), rarest first, then the biggest for
 *  their kind, then by id (stable). Reserve one spot for a featured species only if caught. */
export function tankFish(records: Readonly<Record<string, FishRecord>> | undefined, max = AQUARIUM_FISH_MAX, featured?: string): TankFish[] {
  if (!records || max <= 0) return [];
  const out: TankFish[] = [];
  for (const [id, r] of Object.entries(records)) {
    const type = CATCH_TYPES.find((c) => c.id === id);
    if (!type || type.kind !== 'fish' || !(r.cm > 0)) continue;
    out.push({ id, cm: r.cm, rank: type.rank, size: sizeShare(type, r.cm) });
  }
  out.sort((a, b) => RANK_ORDER[b.rank] - RANK_ORDER[a.rank] || b.size - a.size || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const index = out.findIndex(f => f.id === featured);
  if (index > 0) out.unshift(...out.splice(index, 1));
  return out.slice(0, max);
}

/** Where fish `i` of `n` is at time `tS` (seconds) inside a box of half sizes hx, hy, hz around (0, cy, 0), and which way it faces.
 *  A slow Lissajous loop per fish (its own speed and phase), so it glides and turns smoothly and never leaves the box. `yaw` turns a
 *  model whose head points to -x so it heads along its motion. */
export function swimAt(i: number, n: number, tS: number, box: { hx: number; hy: number; hz: number; cy: number }): { x: number; y: number; z: number; yaw: number } {
  const ph = (i / Math.max(1, n)) * Math.PI * 2 + i * 0.7;
  const w = 0.32 + (i % 3) * 0.07; // each fish its own pace
  const ax = Math.sin(tS * w + ph);
  const az = Math.sin(tS * w * 1.7 + ph * 1.3);
  const ay = Math.sin(tS * w * 0.6 + ph * 2.1);
  const dx = Math.cos(tS * w + ph) * w * box.hx;
  const dz = Math.cos(tS * w * 1.7 + ph * 1.3) * w * 1.7 * box.hz;
  return { x: ax * box.hx, y: box.cy + ay * box.hy, z: az * box.hz, yaw: Math.atan2(dz, -dx) };
}

/** The near-record moment (K5): 'record' = above your old best (or the first of its kind), 'close' = within NEAR_RECORD_SHARE of it
 *  but not above, else null. `best` = your best BEFORE this catch (0 or null = none). Things (cm null) are never close. */
export type NearRecord = { kind: 'record' } | { kind: 'close'; shortCm: number; bestCm: number } | null;
export function nearRecord(best: number | null | undefined, cm: number | null, share = NEAR_RECORD_SHARE): NearRecord {
  if (cm === null) return null;
  const b = best ?? 0;
  if (b <= 0 || cm > b) return { kind: 'record' };
  if (cm >= b * share) return { kind: 'close', shortCm: b - cm, bestCm: b };
  return null;
}

/** The card line of a near record (null for anything else). */
export function nearRecordLine(n: NearRecord): string | null {
  if (!n || n.kind !== 'close') return null;
  return n.shortCm === 0 ? `So close: just as big as your best (${n.bestCm} cm)!` : `So close! ${n.shortCm} cm short of your best (${n.bestCm} cm)`;
}

/** Size stars for the catch card only (1..3 by the share of the species' size range; 0 = no stars: a thing or no length). */
export function sizeStars(type: Pick<CatchType, 'kind' | 'minCm' | 'maxCm'>, cm: number | null): 0 | 1 | 2 | 3 {
  if (cm === null || type.kind !== 'fish') return 0;
  const s = sizeShare(type, cm);
  return s >= SIZE_STAR_STEPS[1] ? 3 : s >= SIZE_STAR_STEPS[0] ? 2 : 1;
}

/** How long the avatar holds the fish up (K7), by rank. */
export function holdUpMs(rank: Rank): number {
  return HOLD_UP_MS[rank];
}
